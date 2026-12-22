import type { Plugin, Server } from '@hapi/hapi';
import type { MemoryStore, ProjectInput } from '../services/memory-store.js';
import './store.js'; // loads the `server.store` type augmentation

type IdParams = { Params: { id: string } };

/**
 * Registers CRUD routes for `/projects`.
 *
 * Payload checks here are deliberately minimal; Phase 4 replaces them with Joi
 * validation and Phase 5 with proper Boom errors.
 */
function registerProjectRoutes(server: Server, store: MemoryStore): void {
  // Query string: GET /projects?search=abc  ->  request.query.search
  server.route<{ Query: { search?: string } }>({
    method: 'GET',
    path: '/projects',
    options: {
      tags: ['projects'],
      description: 'List projects',
      notes: 'Optional `search` query parameter filters by name (case-insensitive).',
    },
    handler: (request) => store.listProjects(request.query.search),
  });

  // Payload + toolkit: h.response(...).code(201).header(...)
  server.route<{ Payload: Partial<ProjectInput> | null }>({
    method: 'POST',
    path: '/projects',
    options: {
      tags: ['projects'],
      description: 'Create a project',
    },
    handler: (request, h) => {
      const body = request.payload;
      if (!body?.name) {
        return h.response({ error: '`name` is required' }).code(400);
      }
      const project = store.createProject({ name: body.name, description: body.description });
      return h
        .response(project)
        .code(201)
        // request.path already includes the plugin prefix (for example `/api/projects`).
        .header('location', `${request.path}/${project.id}`);
    },
  });

  // Path parameter: /projects/{id}  ->  request.params.id
  server.route<IdParams>({
    method: 'GET',
    path: '/projects/{id}',
    options: { tags: ['projects'], description: 'Get one project' },
    handler: (request, h) => {
      const project = store.getProject(request.params.id);
      return project ?? h.response({ error: 'Project not found' }).code(404);
    },
  });

  server.route<IdParams & { Payload: Partial<ProjectInput> | null }>({
    method: 'PUT',
    path: '/projects/{id}',
    options: { tags: ['projects'], description: 'Replace a project' },
    handler: (request, h) => {
      const body = request.payload;
      if (!body?.name) {
        return h.response({ error: '`name` is required' }).code(400);
      }
      const project = store.updateProject(request.params.id, {
        name: body.name,
        description: body.description,
      });
      return project ?? h.response({ error: 'Project not found' }).code(404);
    },
  });

  server.route<IdParams>({
    method: 'DELETE',
    path: '/projects/{id}',
    options: { tags: ['projects'], description: 'Delete a project and its tasks' },
    handler: (request, h) =>
      store.deleteProject(request.params.id)
        ? h.response().code(204)
        : h.response({ error: 'Project not found' }).code(404),
  });
}

/**
 * Plugin wrapper: routes are registered under whatever prefix the caller passes to
 * `server.register(plugin, { routes: { prefix } })`.
 */
export const projectsPlugin: Plugin<undefined> = {
  name: 'projects',
  version: '1.0.0',
  dependencies: ['app-store'],
  register(server) {
    registerProjectRoutes(server, server.store);
  },
};
