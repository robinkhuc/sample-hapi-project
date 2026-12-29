import Basic from '@hapi/basic';
import Bell from '@hapi/bell';
import Cookie from '@hapi/cookie';
import type { Plugin, Server } from '@hapi/hapi';
import Jwt from '@hapi/jwt';
import { hashPassword } from '../lib/password.js';
import { checkPassword, toCredentials } from '../services/auth-service.js';
import { createSessionStore, type SessionStore } from '../services/session-store.js';
import './store.js'; // loads the `server.users` type augmentation

declare module '@hapi/hapi' {
  interface Server {
    sessions: SessionStore;
  }
}

export const JWT_AUDIENCE = 'sample-hapi-project';
export const JWT_ISSUER = 'sample-hapi-project';

/** Signs an access token whose `sub` claim is the user id. */
export function signToken(server: Server, userId: string) {
  const { jwtSecret, jwtTtlSeconds } = server.app.config.auth;
  const token = Jwt.token.generate(
    { aud: JWT_AUDIENCE, iss: JWT_ISSUER, sub: userId },
    { key: jwtSecret, algorithm: 'HS256' },
    { ttlSec: jwtTtlSeconds },
  );
  return { token, expiresIn: jwtTtlSeconds };
}

/**
 * Registers the auth schemes and defines the strategies:
 * - `jwt` (default): `Authorization: Bearer <token>`
 * - `simple`: HTTP basic auth, used by the admin routes
 * - `session`: signed and encrypted cookie
 * - `google`: OAuth sign-in (only when Google credentials are configured)
 *
 * Sessions are kept in `server.cache` (memory by default) and exposed as
 * `server.sessions`.
 *
 * Every strategy re-reads the user from the store, so a removed user or a changed
 * role takes effect at once.
 */
export const authPlugin: Plugin<undefined> = {
  name: 'auth',
  version: '1.0.0',
  dependencies: ['app-store'],
  async register(server) {
    const { nodeEnv, auth } = server.app.config;
    const isSecure = nodeEnv === 'production'; // plain http on localhost

    // One call each: their option types differ.
    await server.register(Basic);
    await server.register(Cookie);
    await server.register(Jwt);
    await server.register(Bell);

    const sessions = createSessionStore(
      server.cache<string>({ segment: 'sessions', expiresIn: auth.jwtTtlSeconds * 1000 }),
    );
    server.decorate('server', 'sessions', sessions);

    server.auth.strategy('jwt', 'jwt', {
      keys: { key: auth.jwtSecret, algorithms: ['HS256'] },
      verify: { aud: JWT_AUDIENCE, iss: JWT_ISSUER, sub: false, exp: true },
      validate: (artifacts) => {
        const { sub, exp } = artifacts.decoded.payload;
        // `verify.exp` only checks a claim that is present, so require it: no endless tokens.
        const user = typeof exp === 'number' ? server.users.findById(String(sub)) : undefined;
        return user
          ? { isValid: true, credentials: toCredentials(user) }
          : { isValid: false };
      },
    });

    server.auth.strategy('simple', 'basic', {
      validate: async (_request: unknown, username: string, password: string) => {
        const user = await checkPassword(server.users, username, password);
        return user ? { isValid: true, credentials: toCredentials(user) } : { isValid: false };
      },
    });

    server.auth.strategy('session', 'cookie', {
      cookie: {
        name: 'sid',
        password: auth.cookiePassword,
        isSecure,
        // `Lax`: the cookie must survive the redirect back from Google.
        isSameSite: 'Lax',
        path: '/',
        ttl: auth.jwtTtlSeconds * 1000,
      },
      validate: async (_request, session) => {
        const { sessionId } = session as { sessionId?: string };
        const userId = sessionId ? await sessions.findUserId(sessionId) : null;
        const user = userId ? server.users.findById(userId) : undefined;
        return user
          ? { isValid: true, credentials: toCredentials(user) }
          : { isValid: false };
      },
    });

    if (auth.google) {
      server.auth.strategy('google', 'bell', {
        provider: 'google',
        password: auth.cookiePassword,
        clientId: auth.google.clientId,
        clientSecret: auth.google.clientSecret,
        isSecure,
        isSameSite: 'Lax',
      });
    }

    // Every route needs a JWT unless it says otherwise (`auth: false` or another strategy).
    server.auth.default('jwt');

    if (auth.admin) {
      server.users.create({
        email: auth.admin.email,
        name: 'Administrator',
        role: 'admin',
        passwordHash: await hashPassword(auth.admin.password),
      });
    }
  },
};
