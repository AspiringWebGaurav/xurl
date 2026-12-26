import { createRequire } from "node:module";
import { getApps, initializeApp, cert, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getAuth, type Auth } from "firebase-admin/auth";

const FIRESTORE_SCOPES = [
    "https://www.googleapis.com/auth/cloud-platform",
    "https://www.googleapis.com/auth/datastore",
];

function getNormalizedCredentials() {
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    let privateKey = process.env.FIREBASE_PRIVATE_KEY;

    if (!projectId || !clientEmail || !privateKey) {
        return null;
    }

    // Strip accidental enclosing quotes from Vercel / .env files
    if (
        (privateKey.startsWith('"') && privateKey.endsWith('"')) ||
        (privateKey.startsWith("'") && privateKey.endsWith("'"))
    ) {
        privateKey = privateKey.slice(1, -1);
    }

    // Normalize escaped newlines and CRLF
    privateKey = privateKey.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");

    return { projectId, clientEmail, privateKey };
}

function initializeFirebaseAdmin(): App | null {
    const existing = getApps();
    if (existing.length) {
        return existing[0]!;
    }

    const creds = getNormalizedCredentials();
    if (!creds) {
        console.warn("⚠️ Firebase Admin credentials missing or incomplete. Server-side Firebase operations will be disabled.");
        return null;
    }

    try {
        return initializeApp({
            credential: cert({
                projectId: creds.projectId,
                clientEmail: creds.clientEmail,
                privateKey: creds.privateKey,
            }),
        });
    } catch (error) {
        console.error("Firebase admin initialization error:", error);
        return null;
    }
}

// Initialize on module load if credentials are valid
const defaultApp = initializeFirebaseAdmin();

let firestoreInstance: Firestore | null = null;

function createFirestoreWithAuth(creds: { projectId: string; clientEmail: string; privateKey: string }): Firestore | null {
    try {
        const require = createRequire(import.meta.url);
        const { Firestore: GoogleCloudFirestore } = require("@google-cloud/firestore") as {
            Firestore: new (settings: Record<string, unknown>) => Firestore;
        };
        const { GoogleAuth, JWT } = require("google-auth-library") as {
            GoogleAuth: new (opts: Record<string, unknown>) => unknown;
            JWT: new (opts: Record<string, unknown>) => unknown;
        };

        // firebase-admin@14.7.0 passes deprecated `{ credentials }` into @google-cloud/firestore,
        // triggering google-auth-library@11's deprecation warning. Use `auth` + `JWT` directly.
        const authClient = new JWT({
            email: creds.clientEmail,
            key: creds.privateKey,
            scopes: FIRESTORE_SCOPES,
        });
        const auth = new GoogleAuth({ authClient });

        return new GoogleCloudFirestore({
            projectId: creds.projectId,
            auth,
            ignoreUndefinedProperties: true,
        });
    } catch {
        return null;
    }
}

function getFirestoreDb(): Firestore {
    if (firestoreInstance) return firestoreInstance;
    const app = defaultApp || initializeFirebaseAdmin();
    if (!app) {
        throw new Error(
            "Firebase Admin Firestore is not initialized. Please ensure NEXT_PUBLIC_FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY are set."
        );
    }

    const creds = getNormalizedCredentials();
    const directDb = creds ? createFirestoreWithAuth(creds) : null;
    if (directDb) {
        firestoreInstance = directDb;
        return directDb;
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
        const app = defaultApp || initializeFirebaseAdmin();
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
