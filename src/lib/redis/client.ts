import { Redis } from "@upstash/redis";
import { logger } from "../utils/logger";

declare global {
    var __redisInstance: RedisClientWithCircuitBreaker | undefined;
    var __redisLoggedInit: boolean | undefined;
    var __redisWarnedMissing: boolean | undefined;
}

export type CircuitBreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

class RedisClientWithCircuitBreaker {
    private client: Redis | null = null;
    private breakerState: CircuitBreakerState = "CLOSED";
    private openUntil = 0;
    private halfOpenProbeInFlight = false;
    private readonly BREAKER_COOLDOWN_MS = 60 * 1000; // 60 seconds
    private consecutiveErrors = 0;
    private readonly ERROR_THRESHOLD = 3;

    constructor() {
        this.initClient();
    }

    private initClient() {
        if (this.client) return;

        const url = process.env.UPSTASH_REDIS_REST_URL || process.env.REDIS_URL;
        const token = process.env.UPSTASH_REDIS_REST_TOKEN || "";

        if (!url) {
            if (!globalThis.__redisWarnedMissing) {
                globalThis.__redisWarnedMissing = true;
                console.warn("UPSTASH_REDIS_REST_URL not configured. Redis protection gateway will be DISABLED.");
            }
            return;
        }

        try {
            const options = token ? { url, token } : { url, token: "placeholder" };
            this.client = new Redis(options);

            if (!globalThis.__redisLoggedInit) {
                globalThis.__redisLoggedInit = true;
                if (
                    process.env.NODE_ENV === "production" &&
                    process.env.NEXT_PHASE !== "phase-production-build"
                ) {
                    logger.info("redis_client", "Initialized Upstash Redis client.");
                }
            }
        } catch (error) {
            logger.error("redis_client", "Failed to initialize Redis client.", { error: error instanceof Error ? error.message : String(error) });
            this.openBreaker();
        }
    }

    private openBreaker() {
        this.breakerState = "OPEN";
        this.openUntil = Date.now() + this.BREAKER_COOLDOWN_MS;
        this.halfOpenProbeInFlight = false;
        logger.error("redis_client", "Redis circuit breaker OPENED. Falling back to Firebase only.");
    }

    public getBreakerState(): CircuitBreakerState {
        if (this.breakerState === "OPEN" && Date.now() >= this.openUntil) {
            return "HALF_OPEN";
        }
        return this.breakerState;
    }

    public reportError(err: Error | { message: string }) {
        this.consecutiveErrors++;
        logger.error("redis_client", `Redis request failed (${this.consecutiveErrors}/${this.ERROR_THRESHOLD}): ${err.message}`);

        if (this.breakerState === "HALF_OPEN" || this.consecutiveErrors >= this.ERROR_THRESHOLD) {
            this.openBreaker();
        }
    }

    public reportSuccess() {
        if (this.breakerState !== "CLOSED") {
            logger.info("redis_client", "Redis circuit breaker CLOSED after successful probe.");
        }
        this.breakerState = "CLOSED";
        this.openUntil = 0;
        this.halfOpenProbeInFlight = false;
        this.consecutiveErrors = 0;
    }

    public getClient(): Redis | null {
        if (!this.client) {
            this.initClient();
        }
        if (!this.client) {
            return null;
        }

        if (this.breakerState === "OPEN") {
            if (Date.now() >= this.openUntil) {
                logger.info("redis_client", "Redis circuit breaker entering HALF_OPEN state for single probe...");
                this.breakerState = "HALF_OPEN";
                this.halfOpenProbeInFlight = false;
            } else {
                return null;
            }
        }

        if (this.breakerState === "HALF_OPEN") {
            if (this.halfOpenProbeInFlight) {
                return null;
            }
            this.halfOpenProbeInFlight = true;
        }

        return this.client;
    }
}

// Preserve the singleton on globalThis to prevent repeated instantiation during Next.js HMR/route re-evaluations
export const redisInstance: RedisClientWithCircuitBreaker =
    globalThis.__redisInstance ?? (globalThis.__redisInstance = new RedisClientWithCircuitBreaker());

export function getRedisClient(): Redis | null {
    return redisInstance.getClient();
}

/**
 * Utility to execute a Redis command safely through the circuit breaker.
 */
export async function safeRedis<T>(
    operation: (client: Redis) => Promise<T>,
    timeoutMs: number = 2000
): Promise<T | null> {
    const client = redisInstance.getClient();
    if (!client) return null;

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        // Enforce timeout on Redis operations using Promise.race and always clear timer
        const timeoutPromise = new Promise<never>((_, reject) => {
            timer = setTimeout(
                () => reject(new Error(`Redis operation timed out (${timeoutMs}ms)`)),
                timeoutMs
            );
        });

        const result = await Promise.race([operation(client), timeoutPromise]);

        redisInstance.reportSuccess();
        return result;
    } catch (error: unknown) {
        redisInstance.reportError(error instanceof Error ? error : new Error(String(error)));
        return null;
    } finally {
        if (timer !== undefined) {
            clearTimeout(timer);
        }
    }
}
