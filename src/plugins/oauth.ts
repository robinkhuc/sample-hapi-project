import Boom from '@hapi/boom';
import type { Plugin } from '@hapi/hapi';
import type { UserStore, User } from '../services/user-store.js';
import './store.js'; // loads the `server.users` type augmentation

/** Where Google redirects back to; it must match the URI in Google Cloud Console. */
export const GOOGLE_CALLBACK_PATH = '/auth/oauth/google/callback';

interface GoogleProfile {
  id: string;
  displayName?: string;
  email?: string;
  raw: { email_verified?: boolean };
}

/**
 * Finds the account for a Google profile, or creates it.
 *
 * Accounts are matched by Google's id, never by email alone: somebody could have
 * registered a password account with another person's email, and linking to it
 * would share that account. Such a clash is rejected with 409.
 */
export function findOrCreateGoogleUser(users: UserStore, profile: GoogleProfile): User {
  const known = users.findByGoogleId(profile.id);
  if (known) return known;
  if (!profile.email || profile.raw.email_verified !== true) {
    throw Boom.forbidden('Google did not confirm the email address');
  }
  return users.create({
    email: profile.email,
    name: profile.displayName ?? profile.email,
    role: 'user',
    googleId: profile.id,
  });
}

/** Google sign-in. Registered only when the `google` strategy exists. */
export const oauthPlugin: Plugin<undefined> = {
  name: 'oauth',
  version: '1.0.0',
  dependencies: ['app-store', 'auth'],
  register(server) {
    server.route({
      method: 'GET',
      path: '/auth/oauth/google',
      options: { auth: false, tags: ['api', 'auth'], description: 'Start Google sign-in' },
      handler: (_request, h) => h.redirect(GOOGLE_CALLBACK_PATH),
    });

    // bell redirects to Google when there is no `code`, and handles the return trip.
    server.route({
      method: 'GET',
      path: GOOGLE_CALLBACK_PATH,
      options: {
        auth: { strategy: 'google', mode: 'try' },
        tags: ['api', 'auth'],
        description: 'Google sign-in callback',
      },
      handler: async (request, h) => {
        if (!request.auth.isAuthenticated) {
          throw Boom.unauthorized('Google sign-in failed');
        }
        const { profile } = request.auth.credentials as unknown as { profile: GoogleProfile };
        const user = findOrCreateGoogleUser(server.users, profile);
        request.cookieAuth.set({ sessionId: await server.sessions.create(user.id) });
        return h.redirect('/api/auth/me');
      },
    });
  },
};
