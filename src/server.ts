import Hapi from '@hapi/hapi';
import { loadConfig, type AppConfig } from './config/index.js';
import { adminPlugin } from './plugins/admin.js';
import { authRoutesPlugin } from './plugins/auth-routes.js';
import { authPlugin } from './plugins/auth.js';
import { errorsPlugin } from './plugins/errors.js';
import { examplesPlugin } from './plugins/examples.js';
import { healthPlugin } from './plugins/health.js';
import { oauthPlugin } from './plugins/oauth.js';
import { projectsPlugin } from './plugins/projects.js';
import { requestIdPlugin } from './plugins/request-id.js';
import { storePlugin } from './plugins/store.js';
import { tasksPlugin } from './plugins/tasks.js';
import { validationFailAction } from './validation/fail-action.js';

// server.app is typed so `server.app.config` is available everywhere.
declare module '@hapi/hapi' {
  interface ServerApplicationState {
    config: AppConfig;
  }
}

/** URL prefix for the business API; `/health` stays unprefixed on purpose. */
export const API_PREFIX = '/api';

/**
 * Builds the hapi server and registers its plugins, but does NOT start listening.
 *
 * Keeping creation apart from `start()` lets tests call `server.inject()`
 * without opening a network port (used from Phase 12).
 *
 * @param config Settings to use; defaults to the values from the environment.
 */
export async function createServer(config: AppConfig = loadConfig()): Promise<Hapi.Server> {
  const server = Hapi.server({
    port: config.port,
    host: config.host,
    // Defaults for every route: report all validation errors at once, and use
    // our own failAction for the error response.
    routes: {
      validate: {
        failAction: validationFailAction,
        options: { abortEarly: false },
      },
    },
    debug: config.nodeEnv === 'development' ? { request: ['implementation', 'validation', 'error'] } : false,
  });
  server.app.config = config;

  // Order matters only for dependencies: `app-store` must be registered before
  // (or together with) the plugins that list it in `dependencies`.
  // Cross-cutting extensions first; they apply to every route on the server.
  await server.register([requestIdPlugin, errorsPlugin]);
  await server.register(storePlugin);
  // Auth comes before the routes, so its strategies exist when they are added.
  await server.register(authPlugin);
  await server.register(healthPlugin);
  if (config.auth.google) await server.register(oauthPlugin);
  await server.register(authRoutesPlugin, { routes: { prefix: API_PREFIX } });
  await server.register(adminPlugin, { routes: { prefix: API_PREFIX } });

  // `routes.prefix` is added in front of every route the plugin registers.
  await server.register(projectsPlugin, { routes: { prefix: API_PREFIX } });
  await server.register(tasksPlugin, { routes: { prefix: API_PREFIX } });
  await server.register(
    { plugin: examplesPlugin, options: { greeting: 'Hello' } },
    { routes: { prefix: API_PREFIX } },
  );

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
