import type { Plugin } from '@hapi/hapi';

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
      options: { tags: ['examples'], description: 'Optional path parameter and bound context' },
      handler(request) {
        return { message: `${this.greeting} ${request.params.name ?? 'stranger'}` };
      },
    });

    // Wildcard: {path*} captures the rest of the URL, including slashes.
    server.route<{ Params: { path: string } }>({
      method: 'GET',
      path: '/examples/files/{path*}',
      options: { tags: ['examples'], description: 'Wildcard path parameter' },
      handler: (request) => ({ path: request.params.path }),
    });

    // Shows what the `request` object and the toolkit `h` give a handler.
    server.route({
      method: 'POST',
      path: '/examples/echo',
      options: { tags: ['examples'], description: 'Echo parts of the request' },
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

    // server.app is shared state for the whole server; here it holds the app config.
    server.route({
      method: 'GET',
      path: '/examples/config',
      options: { tags: ['examples'], description: 'Shows server.app (non-secret config)' },
      handler: (request) => ({
        nodeEnv: request.server.app.config.nodeEnv,
        host: request.server.app.config.host,
        port: request.server.app.config.port,
      }),
    });
  },
};
