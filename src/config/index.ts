import { randomBytes } from 'node:crypto';
import Joi from 'joi';

/** Runtime environments the app knows about. */
export type NodeEnv = 'development' | 'production' | 'test';

/** Typed application settings, built once at startup. */
export interface AppConfig {
  nodeEnv: NodeEnv;
  host: string;
  port: number;
  auth: AuthConfig;
}

export interface AuthConfig {
  jwtSecret: string;
  /** Lifetime of access tokens and of session cookies. */
  jwtTtlSeconds: number;
  cookiePassword: string;
  /** Google sign-in is off when unset. */
  google?: { clientId: string; clientSecret: string };
  /** An admin account created at startup, if set. */
  admin?: { email: string; password: string };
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

/** A signing or encryption secret: required in production, at least 32 characters. */
const secret = Joi.string()
  .min(32)
  .empty('')
  .when('NODE_ENV', { is: 'production', then: Joi.required() });

/**
 * Schema for the environment variables we read. `.empty('')` treats an empty
 * value as unset, so the default applies. Other variables are ignored.
 */
const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').empty('').default('development'),
  HOST: Joi.string().hostname().empty('').default('localhost'),
  PORT: Joi.number().port().empty('').default(3000),
  JWT_SECRET: secret,
  JWT_TTL_SECONDS: Joi.number().integer().min(60).max(86400).empty('').default(3600),
  COOKIE_PASSWORD: secret,
  GOOGLE_CLIENT_ID: Joi.string().empty(''),
  GOOGLE_CLIENT_SECRET: Joi.string().empty(''),
  ADMIN_EMAIL: Joi.string().email({ tlds: false }).empty(''),
  ADMIN_PASSWORD: Joi.string().min(8).max(128).empty(''),
})
  .and('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET')
  .and('ADMIN_EMAIL', 'ADMIN_PASSWORD')
  .unknown(true);

/**
 * Builds the typed config from environment variables.
 * Throws at startup, listing every invalid variable.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const { value, error } = envSchema.validate(env, { abortEarly: false });
  if (error) {
    throw new Error(`Invalid environment: ${error.message}`);
  }
  // Outside production a missing secret is generated, so tokens end with the process.
  const randomSecret = () => randomBytes(32).toString('hex');
  return {
    nodeEnv: value.NODE_ENV,
    host: value.HOST,
    port: value.PORT,
    auth: {
      jwtSecret: value.JWT_SECRET ?? randomSecret(),
      jwtTtlSeconds: value.JWT_TTL_SECONDS,
      cookiePassword: value.COOKIE_PASSWORD ?? randomSecret(),
      google: value.GOOGLE_CLIENT_ID
        ? { clientId: value.GOOGLE_CLIENT_ID, clientSecret: value.GOOGLE_CLIENT_SECRET }
        : undefined,
      admin: value.ADMIN_EMAIL
        ? { email: value.ADMIN_EMAIL, password: value.ADMIN_PASSWORD }
        : undefined,
    },
  };
}
