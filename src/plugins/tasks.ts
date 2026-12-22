import type { Plugin, Server } from '@hapi/hapi';
import type { MemoryStore, TaskInput } from '../services/memory-store.js';
import {
  createTaskPayload,
  listTasksQuery,
  taskListParams,
  taskListResponse,
  taskParams,
  taskResponse,
  updateTaskPayload,
} from '../validation/tasks.js';
import './store.js'; // loads the `server.store` type augmentation

type ProjectParams = { Params: { projectId: string } };
type TaskParams = { Params: { projectId: string; taskId: string } };

/**
 * Registers nested routes `/projects/{projectId}/tasks`.
 * Joi checks the input shape; handlers check that the resources exist.
 */
function registerTaskRoutes(server: Server, store: MemoryStore): void {
  server.route<ProjectParams & { Query: { done?: boolean } }>({
    method: 'GET',
    path: '/projects/{projectId}/tasks',
    options: {
      tags: ['tasks'],
      description: 'List tasks of a project',
      validate: { params: taskListParams, query: listTasksQuery },
      response: { schema: taskListResponse },
    },
    handler: (request, h) => {
      const { projectId } = request.params;
      if (!store.getProject(projectId)) {
        return h.response({ error: 'Project not found' }).code(404);
      }
      const { done } = request.query;
      const tasks = store.listTasks(projectId);
      return done === undefined ? tasks : tasks.filter((task) => task.done === done);
    },
  });

  server.route<ProjectParams & { Payload: TaskInput }>({
    method: 'POST',
    path: '/projects/{projectId}/tasks',
    options: {
      tags: ['tasks'],
      description: 'Create a task in a project',
      validate: { params: taskListParams, payload: createTaskPayload },
      response: { status: { 201: taskResponse } },
    },
    handler: (request, h) => {
      const { projectId } = request.params;
      if (!store.getProject(projectId)) {
        return h.response({ error: 'Project not found' }).code(404);
      }
      const task = store.createTask(projectId, request.payload);
      return h
        .response(task)
        .code(201)
        .header('location', `${request.path}/${task.id}`);
    },
  });

  server.route<TaskParams>({
    method: 'GET',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: {
      tags: ['tasks'],
      description: 'Get one task',
      validate: { params: taskParams },
      response: { schema: taskResponse },
    },
    handler: (request, h) => {
      const { projectId, taskId } = request.params;
      return store.getTask(projectId, taskId) ?? h.response({ error: 'Task not found' }).code(404);
    },
  });

  // PATCH = partial update: only the fields sent are changed.
  server.route<TaskParams & { Payload: Partial<TaskInput> }>({
    method: 'PATCH',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: {
      tags: ['tasks'],
      description: 'Update a task partially',
      validate: { params: taskParams, payload: updateTaskPayload },
      response: { schema: taskResponse },
    },
    handler: (request, h) => {
      const { projectId, taskId } = request.params;
      const task = store.updateTask(projectId, taskId, request.payload);
      return task ?? h.response({ error: 'Task not found' }).code(404);
    },
  });

  server.route<TaskParams>({
    method: 'DELETE',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: {
      tags: ['tasks'],
      description: 'Delete a task',
      validate: { params: taskParams },
    },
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
