import { randomUUID } from 'node:crypto';

/** The part of a hapi cache policy (`server.cache()`) that sessions need. */
export interface SessionCache {
  get(key: string): Promise<unknown>;
  set(key: string, value: string): Promise<unknown>;
  drop(key: string): Promise<unknown>;
}

/**
 * Server-side sessions. The cookie holds only the session id, so signing out or
 * expiry takes effect even if somebody kept a copy of the cookie.
 */
export interface SessionStore {
  create(userId: string): Promise<string>;
  findUserId(sessionId: string): Promise<string | null>;
  destroy(sessionId: string): Promise<void>;
}

export function createSessionStore(cache: SessionCache): SessionStore {
  return {
    async create(userId) {
      const sessionId = randomUUID();
      await cache.set(sessionId, userId);
      return sessionId;
    },
    async findUserId(sessionId) {
      const userId = await cache.get(sessionId);
      return typeof userId === 'string' ? userId : null;
    },
    async destroy(sessionId) {
      await cache.drop(sessionId);
    },
  };
}
