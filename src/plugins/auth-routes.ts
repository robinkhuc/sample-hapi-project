import Boom from '@hapi/boom';
import type { Plugin } from '@hapi/hapi';
import { currentUser } from '../lib/current-user.js';
import { hashPassword } from '../lib/password.js';
import { checkPassword, toPublicUser } from '../services/auth-service.js';
import { loginPayload, registerPayload, tokenResponse, userResponse } from '../validation/auth.js';
import { signToken } from './auth.js';

type Login = { Payload: { email: string; password: string } };

/** Registration, login and "who am I". */
export const authRoutesPlugin: Plugin<undefined> = {
  name: 'auth-routes',
  version: '1.0.0',
  dependencies: ['app-store', 'auth'],
  register(server) {
    server.route<{ Payload: { email: string; password: string; name: string } }>({
      method: 'POST',
      path: '/auth/register',
      options: {
        auth: false,
        tags: ['api', 'auth'],
        description: 'Create an account',
        validate: { payload: registerPayload },
        response: { status: { 201: userResponse } },
      },
      handler: async (request, h) => {
        const { email, password, name } = request.payload;
        const passwordHash = await hashPassword(password);
        const user = server.users.create({ email, name, role: 'user', passwordHash });
        return h.response(toPublicUser(user)).code(201);
      },
    });

    server.route<Login>({
      method: 'POST',
      path: '/auth/login',
      options: {
        auth: false,
        tags: ['api', 'auth'],
        description: 'Get an access token',
        validate: { payload: loginPayload },
        response: { schema: tokenResponse },
      },
      handler: async (request) => {
        const { email, password } = request.payload;
        const user = await checkPassword(server.users, email, password);
        if (!user) throw Boom.unauthorized('Wrong email or password');
        return signToken(server, user.id);
      },
    });

    server.route({
      method: 'GET',
      path: '/auth/me',
      options: {
        // Either a bearer token or a session cookie is accepted.
        auth: { strategies: ['jwt', 'session'] },
        tags: ['api', 'auth'],
        description: 'The signed-in user',
        response: { schema: userResponse },
      },
      handler: (request) => {
        const user = server.users.findById(currentUser(request).id);
        if (!user) throw Boom.unauthorized('Unknown user');
        return toPublicUser(user);
      },
    });

    server.route<Login>({
      method: 'POST',
      path: '/auth/session',
      options: {
        auth: false,
        tags: ['api', 'auth'],
        description: 'Sign in with a session cookie',
        validate: { payload: loginPayload },
      },
      handler: async (request, h) => {
        const { email, password } = request.payload;
        const user = await checkPassword(server.users, email, password);
        if (!user) throw Boom.unauthorized('Wrong email or password');
        request.cookieAuth.set({ sessionId: await server.sessions.create(user.id) });
        return h.response().code(204);
      },
    });

    server.route({
      method: 'DELETE',
      path: '/auth/session',
      options: { auth: 'session', tags: ['api', 'auth'], description: 'Sign out' },
      handler: async (request, h) => {
        // For the cookie scheme, `artifacts` is the content of the cookie.
        const { sessionId } = request.auth.artifacts as { sessionId: string };
        await server.sessions.destroy(sessionId);
        request.cookieAuth.clear();
        return h.response().code(204);
      },
    });

    // Lets a cookie session (for example after Google sign-in) call the JWT API.
    server.route({
      method: 'POST',
      path: '/auth/token',
      options: {
        auth: 'session',
        tags: ['api', 'auth'],
        description: 'Exchange a session for an access token',
        response: { schema: tokenResponse },
      },
      handler: (request) => signToken(server, currentUser(request).id),
    });
  },
};
