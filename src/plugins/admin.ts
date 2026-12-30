import type { Plugin } from '@hapi/hapi';
import { toPublicUser } from '../services/auth-service.js';
import { userListResponse } from '../validation/auth.js';
import './store.js'; // loads the `server.users` type augmentation

/** Admin-only routes: HTTP basic auth plus the `admin` scope. */
export const adminPlugin: Plugin<undefined> = {
  name: 'admin',
  version: '1.0.0',
  dependencies: ['app-store', 'auth'],
  register(server) {
    server.route({
      method: 'GET',
      path: '/admin/users',
      options: {
        auth: { strategy: 'simple', access: { scope: ['admin'] } },
        tags: ['api', 'admin'],
        description: 'List all users',
        plugins: { 'hapi-swagger': { security: [{ basic: [] }] } },
        response: { schema: userListResponse },
      },
      handler: () => server.users.list().map(toPublicUser),
    });
  },
};
