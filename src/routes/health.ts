import type { Server } from '@hapi/hapi';

/** Registers `GET /health`, used by humans, Docker and load balancers. */
export function registerHealthRoutes(server: Server): void {
  server.route({
    method: 'GET',
    path: '/health',
    options: {
      tags: ['system'],
      description: 'Liveness check',
    },
    handler: () => ({ status: 'ok' }),
  });
}
