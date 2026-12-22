import { randomUUID } from 'node:crypto';
import type { Plugin } from '@hapi/hapi';

declare module '@hapi/hapi' {
  interface RequestApplicationState {
    requestId: string;
  }
}

const HEADER = 'x-request-id';

/** Only accept short, harmless ids from callers, since the value ends up in logs. */
const SAFE_ID = /^[\w-]{1,100}$/;

/**
 * Gives each request an id and returns it in the `x-request-id` response header.
 * An incoming id (for example from a proxy) is reused, so one call can be traced
 * across services.
 */
export const requestIdPlugin: Plugin<undefined> = {
  name: 'request-id',
  version: '1.0.0',
  register(server) {
    // `onRequest` runs first, before the route is even looked up.
    server.ext('onRequest', (request, h) => {
      const incoming = request.headers[HEADER];
      request.app.requestId =
        typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
      return h.continue;
    });

    server.ext(
      'onPreResponse',
      (request, h) => {
        const { response } = request;
        // An error (Boom) keeps its headers in `output`, a normal response has `.header()`.
        if ('isBoom' in response && response.isBoom) {
          response.output.headers[HEADER] = request.app.requestId;
        } else if ('header' in response) {
          response.header(HEADER, request.app.requestId);
        }
        return h.continue;
      },
      // Run after the `errors` plugin has finished shaping error responses.
      { after: ['errors'] },
    );
  },
};
