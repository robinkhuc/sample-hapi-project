import type { Plugin } from '@hapi/hapi';
import HapiPino from 'hapi-pino';
import './request-id.js'; // loads the `request.app.requestId` type augmentation

/** Drops the query string: it can carry secrets such as the OAuth `code`. */
const withoutQuery = (url: unknown) => (typeof url === 'string' ? url.split('?')[0] : url);

/**
 * Structured JSON logs with `hapi-pino`: one line per request, plus everything
 * sent to `request.log()` / `server.log()`. Every request line has `requestId`.
 */
export const loggingPlugin: Plugin<undefined> = {
  name: 'logging',
  version: '1.0.0',
  dependencies: ['request-id'],
  async register(server) {
    await server.register({
      plugin: HapiPino,
      options: {
        level: server.app.config.logLevel,
        // Never write credentials to the log.
        redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
        serializers: {
          req: (req: Record<string, unknown>) => ({
            method: req.method,
            url: withoutQuery(req.url),
            remoteAddress: req.remoteAddress,
            headers: { ...(req.headers as object), referer: undefined },
          }),
          res: (res: { statusCode?: number; headers?: Record<string, unknown> }) => ({
            statusCode: res.statusCode,
            headers: { ...res.headers, location: withoutQuery(res.headers?.location) },
          }),
          // Only these fields: error objects may carry tokens or request data.
          err: (err: Error) => ({ type: err.name, message: err.message, stack: err.stack }),
        },
        getChildBindings: (request) => ({ requestId: request.app.requestId, req: request }),
      },
    });
  },
};
