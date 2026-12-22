import type { Plugin } from '@hapi/hapi';

/** Registers `GET /health`, used by humans, Docker and load balancers. */
export const healthPlugin: Plugin<undefined> = {
  name: 'health',
  version: '1.0.0',
  register(server) {
    server.route({
      method: 'GET',
      path: '/health',
      options: {
        tags: ['system'],
        description: 'Liveness check',
      },
      handler: () => ({ status: 'ok' }),
    });
  },
};
