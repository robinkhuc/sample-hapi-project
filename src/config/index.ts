/** Runtime environments the app knows about. */
export type NodeEnv = 'development' | 'production' | 'test';

/** Typed application settings, built once at startup. */
export interface AppConfig {
  nodeEnv: NodeEnv;
  host: string;
  port: number;
}

/**
 * Loads `.env` into `process.env` using Node's built-in loader (no package needed).
 * A missing file is fine (production usually sets real environment variables).
 * Variables that are already set in the environment are NOT overridden.
 */
export function loadDotEnv(path = '.env'): void {
  try {
    process.loadEnvFile(path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
}

/**
 * Builds the typed config from environment variables.
 * Checks are minimal and hand-written for now; Phase 4 replaces them with a Joi schema.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = (env.NODE_ENV ?? 'development') as NodeEnv;
  if (!['development', 'production', 'test'].includes(nodeEnv)) {
    throw new Error(`Invalid NODE_ENV: ${nodeEnv}`);
  }

  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid PORT: ${env.PORT}`);
  }

  return { nodeEnv, host: env.HOST ?? 'localhost', port };
}
