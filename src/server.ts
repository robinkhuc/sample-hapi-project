import Hapi from '@hapi/hapi';
import { registerRoutes } from './routes/index.js';
import { createMemoryStore } from './services/memory-store.js';

/**
 * Builds the hapi server and registers its routes, but does NOT start listening.
 *
 * Keeping creation apart from `start()` lets tests call `server.inject()`
 * without opening a network port (used from Phase 12).
 */
export async function createServer(): Promise<Hapi.Server> {
  const server = Hapi.server({
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? 'localhost',
  });

  // One store per server instance keeps tests isolated from each other.
  registerRoutes(server, createMemoryStore());

  // Initialises plugins/caches so `inject()` works even before `start()`.
  await server.initialize();
  return server;
}

/**
 * Creates the server, starts listening and wires graceful shutdown.
 */
export async function start(): Promise<Hapi.Server> {
  const server = await createServer();
  await server.start();
  console.log(`Server running at ${server.info.uri}`);

  // Why: on SIGINT/SIGTERM we let in-flight requests finish (up to 10s)
  // instead of dropping them, which also matters later inside Docker.
  const shutdown = async (signal: string): Promise<void> => {
    console.log(`${signal} received, stopping server...`);
    await server.stop({ timeout: 10_000 });
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));

  return server;
}
