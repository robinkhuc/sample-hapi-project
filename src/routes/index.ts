import type { Server } from '@hapi/hapi';
import type { MemoryStore } from '../services/memory-store.js';
import { registerExampleRoutes } from './examples.js';
import { registerHealthRoutes } from './health.js';
import { registerProjectRoutes } from './projects.js';
import { registerTaskRoutes } from './tasks.js';

/** Registers every route group on the server. Becomes plugins in Phase 3. */
export function registerRoutes(server: Server, store: MemoryStore): void {
  registerHealthRoutes(server);
  registerProjectRoutes(server, store);
  registerTaskRoutes(server, store);
  registerExampleRoutes(server);
}
