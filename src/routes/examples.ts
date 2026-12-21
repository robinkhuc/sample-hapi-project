import type { Server } from '@hapi/hapi';

/**
 * Small routes that exist only to demonstrate routing features.
 * They are removed or replaced in later phases.
 */
export function registerExampleRoutes(server: Server): void {
  // Optional parameter: matches /examples/hello and /examples/hello/Robin
  server.route<{ Params: { name?: string } }>({
    method: 'GET',
    path: '/examples/hello/{name?}',
    options: { tags: ['examples'], description: 'Optional path parameter' },
    handler: (request) => ({ message: `Hello ${request.params.name ?? 'stranger'}` }),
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
}
