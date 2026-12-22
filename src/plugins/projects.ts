import type { Plugin, Server } from '@hapi/hapi';
import type { MemoryStore, ProjectInput } from '../services/memory-store.js';
import {
  listProjectsQuery,
  projectListResponse,
  projectParams,
  projectPayload,
  projectResponse,
} from '../validation/projects.js';
import './store.js'; // loads the `server.store` type augmentation

type IdParams = { Params: { id: string } };

/**
 * Registers CRUD routes for `/projects`.
 *
 * Input is validated (and converted) by hapi before a handler runs, so handlers
 * can trust `params`, `query` and `payload`. The "not found" answers are still
 * ad-hoc; Phase 5 replaces them with Boom errors.
 */
function registerProjectRoutes(server: Server, store: MemoryStore): void {
  // Query string: GET /projects?search=abc&limit=10
  server.route<{ Query: { search?: string; limit: number } }>({
    method: 'GET',
    path: '/projects',
    options: {
      tags: ['projects'],
      description: 'List projects',
      notes: 'Optional `search` filters by name (case-insensitive); `limit` defaults to 50.',
      validate: { query: listProjectsQuery },
      response: { schema: projectListResponse },
    },
    handler: (request) => {
      const { search, limit } = request.query;
      return store.listProjects(search).slice(0, limit);
    },
  });

  // Payload + toolkit: h.response(...).code(201).header(...)
  server.route<{ Payload: ProjectInput }>({
    method: 'POST',
    path: '/projects',
    options: {
      tags: ['projects'],
      description: 'Create a project',
      validate: { payload: projectPayload },
      // `status` picks a response schema per HTTP status code.
      response: { status: { 201: projectResponse } },
    },
    handler: (request, h) => {
      const project = store.createProject(request.payload);
      return (
        h
          .response(project)
          .code(201)
          // request.path already includes the plugin prefix (for example `/api/projects`).
          .header('location', `${request.path}/${project.id}`)
      );
    },
  });

  // Path parameter: /projects/{id}  ->  request.params.id
  server.route<IdParams>({
    method: 'GET',
    path: '/projects/{id}',
    options: {
      tags: ['projects'],
      description: 'Get one project',
      validate: { params: projectParams },
      response: { schema: projectResponse },
    },
    handler: (request, h) => {
      const project = store.getProject(request.params.id);
      return project ?? h.response({ error: 'Project not found' }).code(404);
    },
  });

  server.route<IdParams & { Payload: ProjectInput }>({
    method: 'PUT',
    path: '/projects/{id}',
    options: {
      tags: ['projects'],
      description: 'Replace a project',
      validate: { params: projectParams, payload: projectPayload },
      response: { schema: projectResponse },
    },
    handler: (request, h) => {
      const project = store.updateProject(request.params.id, request.payload);
      return project ?? h.response({ error: 'Project not found' }).code(404);
    },
  });

  server.route<IdParams>({
    method: 'DELETE',
    path: '/projects/{id}',
    options: {
      tags: ['projects'],
      description: 'Delete a project and its tasks',
      validate: { params: projectParams },
    },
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
