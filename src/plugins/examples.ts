import Boom from '@hapi/boom';
import type { Plugin, Request, ResponseToolkit } from '@hapi/hapi';
import Joi from 'joi';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { clientHeaders, errorParams, publicUser, tagsQuery } from '../validation/examples.js';

declare module '@hapi/hapi' {
  interface RequestApplicationState {
    /** Lifecycle steps visited, filled by the `/examples/lifecycle` demo. */
    trace?: string[];
  }
}

/** An extension that records that its lifecycle point was reached. */
const mark = (step: string) => ({
  method: (request: Request, h: ResponseToolkit) => {
    (request.app.trace ??= []).push(step);
    return h.continue;
  },
});

/** Options passed by the caller: `server.register({ plugin, options })`. */
export interface ExamplesOptions {
  greeting: string;
}

/** Shape of `this` inside handlers, set with `server.bind()`. */
interface ExamplesContext {
  greeting: string;
}

/**
 * Small routes that exist only to demonstrate routing and plugin features.
 * They are removed or replaced in later phases.
 */
export const examplesPlugin: Plugin<ExamplesOptions> = {
  name: 'examples',
  version: '1.0.0',
  register(server, options) {
    // server.bind(): sets `this` for handlers registered by this plugin.
    const context: ExamplesContext = { greeting: options.greeting };
    server.bind(context);

    // Optional parameter: matches /examples/hello and /examples/hello/Robin
    server.route<{ Params: { name?: string }; Bind: ExamplesContext }>({
      method: 'GET',
      path: '/examples/hello/{name?}',
      options: { auth: false, tags: ['api', 'examples'], description: 'Optional path parameter and bound context' },
      handler(request) {
        return { message: `${this.greeting} ${request.params.name ?? 'stranger'}` };
      },
    });

    // Wildcard: {path*} captures the rest of the URL, including slashes.
    server.route<{ Params: { path: string } }>({
      method: 'GET',
      path: '/examples/files/{path*}',
      options: { auth: false, tags: ['api', 'examples'], description: 'Wildcard path parameter' },
      handler: (request) => ({ path: request.params.path }),
    });

    // Shows what the `request` object and the toolkit `h` give a handler.
    server.route({
      method: 'POST',
      path: '/examples/echo',
      options: { auth: false, tags: ['api', 'examples'], description: 'Echo parts of the request' },
      handler: (request, h) =>
        h
          .response({
            method: request.method,
            path: request.path,
            query: request.query,
            payload: request.payload,
            userAgent: request.headers['user-agent'] ?? null,
            remoteAddress: request.info.remoteAddress,
          })
          .type('application/json')
          .header('x-example', 'echo'),
    });

    // server.validator(): lets this plugin write rules as plain objects
    // (`{ n: Joi.number() }`) that hapi compiles with Joi.
    server.validator(Joi);

    // failAction 'log': an invalid request is logged but still reaches the handler,
    // with the original (unconverted) value.
    server.route<{ Query: { n?: number | string } }>({
      method: 'GET',
      path: '/examples/lenient',
      options: {
        auth: false,
        tags: ['api', 'examples'],
        description: 'Validation that only logs failures',
        validate: { query: { n: Joi.number() }, failAction: 'log' },
      },
      handler: (request) => ({ n: request.query.n ?? null, type: typeof request.query.n }),
    });

    // Custom Joi type: ?tags=a,b,c arrives in the handler as an array.
    server.route<{ Query: { tags: string[] } }>({
      method: 'GET',
      path: '/examples/tags',
      options: {
        auth: false,
        tags: ['api', 'examples'],
        description: 'Custom Joi type',
        validate: { query: tagsQuery },
      },
      handler: (request) => ({ tags: request.query.tags }),
    });

    // Header validation (header names are always lower-case).
    server.route({
      method: 'GET',
      path: '/examples/client',
      options: {
        auth: false,
        tags: ['api', 'examples'],
        description: 'Header validation',
        validate: { headers: clientHeaders },
      },
      handler: (request) => ({ clientVersion: request.headers['x-client-version'] }),
    });

    // Response validation with `modify`: the schema output replaces the response,
    // so private fields never leave the server.
    server.route({
      method: 'GET',
      path: '/examples/user',
      options: {
        auth: false,
        tags: ['api', 'examples'],
        description: 'Response schema strips private fields',
        response: { schema: publicUser, modify: true, options: { stripUnknown: true } },
      },
      handler: () => ({ id: 1, name: 'Sample user', passwordHash: 'not-a-real-hash' }),
    });

    // One route per kind of failure, to see that they all share one JSON shape.
    server.route<{ Params: { code: number } }>({
      method: 'GET',
      path: '/examples/errors/{code}',
      options: {
        auth: false,
        tags: ['api', 'examples'],
        description: 'Throws an error with the requested status',
        validate: { params: errorParams },
      },
      handler: (request) => {
        switch (request.params.code) {
          case 401:
            // The second argument adds a `WWW-Authenticate` header.
            throw Boom.unauthorized('Missing token', 'Bearer');
          case 403:
            throw Boom.forbidden('You may not do this');
          case 404:
            throw new NotFoundError('Thing not found');
          case 409:
            throw new ConflictError('Thing already exists');
          case 500:
            // Not a Boom or domain error: the message is hidden from the client.
            throw new Error('secret internal detail');
          default:
            throw Boom.badRequest('Bad input');
        }
      },
    });

    // Per-route extensions and a `pre` method, showing the order they run in.
    // `onRequest` cannot be set per route, because no route is matched yet.
    server.route({
      method: 'GET',
      path: '/examples/lifecycle',
      options: {
        auth: false,
        tags: ['api', 'examples'],
        description: 'Order of the request lifecycle',
        ext: {
          onPreAuth: mark('onPreAuth'),
          onPostAuth: mark('onPostAuth'),
          onPreHandler: mark('onPreHandler'),
          onPostHandler: mark('onPostHandler'),
        },
        pre: [mark('pre')],
      },
      handler: (request) => {
        (request.app.trace ??= []).push('handler');
        // The same array is serialised later, so it also lists `onPostHandler`.
        return { trace: request.app.trace };
      },
    });

    // server.app is shared state for the whole server; here it holds the app config.
    server.route({
      method: 'GET',
      path: '/examples/config',
      options: { auth: false, tags: ['api', 'examples'], description: 'Shows server.app (non-secret config)' },
      handler: (request) => ({
        nodeEnv: request.server.app.config.nodeEnv,
        host: request.server.app.config.host,
        port: request.server.app.config.port,
      }),
    });
  },
};
