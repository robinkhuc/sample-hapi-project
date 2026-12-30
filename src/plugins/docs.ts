import Vision from '@hapi/vision';
import type { Plugin } from '@hapi/hapi';
import HapiSwagger from 'hapi-swagger';

/**
 * OpenAPI docs generated from the routes tagged `api` and their Joi schemas:
 * Swagger UI at `/docs`, the raw document at `/swagger.json`.
 * Needs `@hapi/inert` (registered by the `files` plugin) for the UI assets.
 */
export const docsPlugin: Plugin<undefined> = {
  name: 'docs',
  version: '1.0.0',
  dependencies: ['files'],
  async register(server) {
    await server.register(Vision);
    await server.register({
      plugin: HapiSwagger,
      options: {
        info: { title: 'sample-hapi-project', version: '0.1.0' },
        documentationPath: '/docs',
        jsonPath: '/swagger.json',
        auth: false,
        grouping: 'tags',
        securityDefinitions: {
          // In the UI's "Authorize" box enter: Bearer <token>
          jwt: { type: 'apiKey', name: 'Authorization', in: 'header' },
          basic: { type: 'basic' },
        },
        security: [{ jwt: [] }],
      },
    });
  },
};
