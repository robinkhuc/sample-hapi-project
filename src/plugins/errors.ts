import type { Plugin } from '@hapi/hapi';
import { DomainError, domainToBoom } from '../lib/errors.js';
import './request-id.js'; // loads the `request.app.requestId` type augmentation

/**
 * Gives every error response the same JSON shape:
 * `{ statusCode, error, message, requestId }` (plus `validation` for bad input).
 *
 * `onPreResponse` is the last point before a response is sent, and it runs for
 * errors from any earlier step, including unknown routes.
 */
export const errorsPlugin: Plugin<undefined> = {
  name: 'errors',
  version: '1.0.0',
  register(server) {
    server.ext('onPreResponse', (request, h) => {
      const { response } = request;
      if (!('isBoom' in response) || !response.isBoom) return h.continue;

      if (response instanceof DomainError) {
        const { output } = domainToBoom(response);
        response.output.statusCode = output.statusCode;
        Object.assign(response.output.payload, output.payload);
      }
      Object.assign(response.output.payload, { requestId: request.app.requestId });
      return h.continue;
    });
  },
};
