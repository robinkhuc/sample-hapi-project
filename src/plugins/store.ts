import type { Plugin } from '@hapi/hapi';
import { createMemoryStore, type MemoryStore } from '../services/memory-store.js';
import { createUserStore, type UserStore } from '../services/user-store.js';

// Tell TypeScript about the property added with `server.decorate()` below.
declare module '@hapi/hapi' {
  interface Server {
    store: MemoryStore;
    users: UserStore;
  }
}

/**
 * Provides the data stores to other plugins as `server.store` and `server.users`.
 *
 * `server.decorate('server', name, value)` adds a property to the server object
 * (plugins see the same one). Plugins that need it list this plugin's name in
 * `dependencies`, and hapi refuses to start without it.
 */
export const storePlugin: Plugin<undefined> = {
  name: 'app-store',
  version: '1.0.0',
  register(server) {
    // One store per server instance keeps tests isolated from each other.
    server.decorate('server', 'store', createMemoryStore());
    server.decorate('server', 'users', createUserStore());
  },
};
