import Joi from 'joi';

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
 * Schema for the environment variables we read. `.empty('')` treats an empty
 * value as unset, so the default applies. Other variables are ignored.
 */
const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').empty('').default('development'),
  HOST: Joi.string().hostname().empty('').default('localhost'),
  PORT: Joi.number().port().empty('').default(3000),
}).unknown(true);

/**
 * Builds the typed config from environment variables.
 * Throws at startup, listing every invalid variable.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const { value, error } = envSchema.validate(env, { abortEarly: false });
  if (error) {
    throw new Error(`Invalid environment: ${error.message}`);
  }
  return { nodeEnv: value.NODE_ENV, host: value.HOST, port: value.PORT };
}
