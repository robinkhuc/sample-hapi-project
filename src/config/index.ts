import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import Joi from 'joi';

/** Runtime environments the app knows about. */
export type NodeEnv = 'development' | 'production' | 'test';

/** Typed application settings, built once at startup. */
export interface AppConfig {
  nodeEnv: NodeEnv;
  host: string;
  port: number;
  auth: AuthConfig;
  logLevel: string;
  /** Browser origins allowed to call the API; empty means CORS is off. */
  corsOrigins: string[];
  uploads: { dir: string; maxBytes: number };
  /** Swagger UI is not published in production. */
  docsEnabled: boolean;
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
  LOG_LEVEL: Joi.string().valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent').empty(''),
  // Comma-separated origins such as http://localhost:5173 (no path, no wildcard).
  CORS_ORIGINS: Joi.string()
    .pattern(/^\s*https?:\/\/[^\s,/*]+(\s*,\s*https?:\/\/[^\s,/*]+)*\s*$/)
    .empty(''),
  UPLOAD_DIR: Joi.string().empty('').default('uploads'),
  UPLOAD_MAX_BYTES: Joi.number().integer().min(1).empty('').default(5 * 1024 * 1024),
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
    logLevel: value.LOG_LEVEL ?? (value.NODE_ENV === 'test' ? 'silent' : 'info'),
    corsOrigins: value.CORS_ORIGINS?.split(',').map((origin: string) => origin.trim()) ?? [],
    uploads: { dir: resolve(value.UPLOAD_DIR), maxBytes: value.UPLOAD_MAX_BYTES },
    docsEnabled: value.NODE_ENV !== 'production',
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
