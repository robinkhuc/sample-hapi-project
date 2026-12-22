import type { Plugin, Server } from '@hapi/hapi';
import type { MemoryStore, TaskInput } from '../services/memory-store.js';
import './store.js'; // loads the `server.store` type augmentation

type ProjectParams = { Params: { projectId: string } };
type TaskParams = { Params: { projectId: string; taskId: string } };

/**
 * Registers nested routes `/projects/{projectId}/tasks`.
 * Every handler first checks that the parent project exists.
 */
function registerTaskRoutes(server: Server, store: MemoryStore): void {
  server.route<ProjectParams>({
    method: 'GET',
    path: '/projects/{projectId}/tasks',
    options: { tags: ['tasks'], description: 'List tasks of a project' },
    handler: (request, h) =>
      store.getProject(request.params.projectId)
        ? store.listTasks(request.params.projectId)
        : h.response({ error: 'Project not found' }).code(404),
  });

  server.route<ProjectParams & { Payload: Partial<TaskInput> | null }>({
    method: 'POST',
    path: '/projects/{projectId}/tasks',
    options: { tags: ['tasks'], description: 'Create a task in a project' },
    handler: (request, h) => {
      const { projectId } = request.params;
      if (!store.getProject(projectId)) {
        return h.response({ error: 'Project not found' }).code(404);
      }
      const body = request.payload;
      if (!body?.title) {
        return h.response({ error: '`title` is required' }).code(400);
      }
      const task = store.createTask(projectId, { title: body.title, done: body.done });
      return h
        .response(task)
        .code(201)
        .header('location', `${request.path}/${task.id}`);
    },
  });

  server.route<TaskParams>({
    method: 'GET',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: { tags: ['tasks'], description: 'Get one task' },
    handler: (request, h) => {
      const { projectId, taskId } = request.params;
      return store.getTask(projectId, taskId) ?? h.response({ error: 'Task not found' }).code(404);
    },
  });

  // PATCH = partial update: only the fields sent are changed.
  server.route<TaskParams & { Payload: Partial<TaskInput> | null }>({
    method: 'PATCH',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: { tags: ['tasks'], description: 'Update a task partially' },
    handler: (request, h) => {
      const { projectId, taskId } = request.params;
      const task = store.updateTask(projectId, taskId, request.payload ?? {});
      return task ?? h.response({ error: 'Task not found' }).code(404);
    },
  });

  server.route<TaskParams>({
    method: 'DELETE',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: { tags: ['tasks'], description: 'Delete a task' },
    handler: (request, h) =>
      store.deleteTask(request.params.projectId, request.params.taskId)
        ? h.response().code(204)
        : h.response({ error: 'Task not found' }).code(404),
  });
}

/** Plugin wrapper for the task routes; needs the store plugin. */
export const tasksPlugin: Plugin<undefined> = {
  name: 'tasks',
  version: '1.0.0',
  dependencies: ['app-store'],
  register(server) {
    registerTaskRoutes(server, server.store);
  },
};
