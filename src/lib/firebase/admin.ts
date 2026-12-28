import { getApps, initializeApp, cert, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getAuth, type Auth } from "firebase-admin/auth";

function stripWrappingQuotes(value: string): string {
    const trimmed = value.trim();
    if (
        trimmed.length >= 2 &&
        ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
            (trimmed.startsWith("'") && trimmed.endsWith("'")))
    ) {
        return trimmed.slice(1, -1).trim();
    }
    return trimmed;
}

function getNormalizedCredentials() {
    const rawProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
    const rawClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

    if (!rawProjectId || !rawClientEmail || !rawPrivateKey) {
        return null;
    }

    const projectId = stripWrappingQuotes(rawProjectId);
    const clientEmail = stripWrappingQuotes(rawClientEmail);
    let privateKey = stripWrappingQuotes(rawPrivateKey);

    // Normalize escaped newlines and CRLF
    privateKey = privateKey.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");

    return { projectId, clientEmail, privateKey };
}

let cachedApp: App | null = null;
let firestoreInstance: Firestore | null = null;

function getFirebaseAdminApp(): App | null {
    if (cachedApp) return cachedApp;

    const existing = getApps();
    if (existing.length) {
        cachedApp = existing[0]!;
        return cachedApp;
    }

    const creds = getNormalizedCredentials();
    if (!creds) {
        console.warn("⚠️ Firebase Admin credentials missing or incomplete. Server-side Firebase operations will be disabled.");
        return null;
    }

    try {
        cachedApp = initializeApp({
            credential: cert({
                projectId: creds.projectId,
                clientEmail: creds.clientEmail,
                privateKey: creds.privateKey,
            }),
        });
        return cachedApp;
    } catch (error) {
        console.error("Firebase admin initialization error:", error);
        return null;
    }
}

function getFirestoreDb(): Firestore {
    if (firestoreInstance) return firestoreInstance;
    const app = getFirebaseAdminApp();
    if (!app) {
        throw new Error(
            "Firebase Admin Firestore is not initialized. Please ensure NEXT_PUBLIC_FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY are set."
        );
    }

    const db = getFirestore(app);
    try {
        db.settings({ ignoreUndefinedProperties: true });
    } catch {
        // settings already applied
    }
    firestoreInstance = db;
    return db;
}

// Proxied DB accessor that handles lazy initialization or clear error reporting
export const adminDb: Firestore = new Proxy({} as Firestore, {
    get(_target, prop) {
        const db = getFirestoreDb();
        const value = (db as unknown as Record<string | symbol, unknown>)[prop];
        return typeof value === "function" ? value.bind(db) : value;
    },
});

// Proxied Auth accessor
export const adminAuth: Auth = new Proxy({} as Auth, {
    get(_target, prop) {
        const app = getFirebaseAdminApp();
        if (!app) {
            throw new Error(
                "Firebase Admin Auth is not initialized. Please ensure NEXT_PUBLIC_FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY are set."
            );
        }
        const auth = getAuth(app);
        const value = (auth as unknown as Record<string | symbol, unknown>)[prop];
        return typeof value === "function" ? value.bind(auth) : value;
    },
});
