import type { Plugin, Server } from '@hapi/hapi';
import { loadProject, loadTask } from '../lib/pre.js';
import type { MemoryStore, Task, TaskInput } from '../services/memory-store.js';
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
 * Joi checks the input shape; `pre` methods check that the resources exist.
 */
function registerTaskRoutes(server: Server, store: MemoryStore): void {
  server.route<ProjectParams & { Query: { done?: boolean } }>({
    method: 'GET',
    path: '/projects/{projectId}/tasks',
    options: {
      tags: ['api', 'tasks'],
      description: 'List tasks of a project',
      validate: { params: taskListParams, query: listTasksQuery },
      response: { schema: taskListResponse },
      pre: [loadProject('projectId')],
    },
    handler: (request) => {
      const { done } = request.query;
      const tasks = store.listTasks(request.params.projectId);
      return done === undefined ? tasks : tasks.filter((task) => task.done === done);
    },
  });

  server.route<ProjectParams & { Payload: TaskInput }>({
    method: 'POST',
    path: '/projects/{projectId}/tasks',
    options: {
      tags: ['api', 'tasks'],
      description: 'Create a task in a project',
      validate: { params: taskListParams, payload: createTaskPayload },
      response: { status: { 201: taskResponse } },
      pre: [loadProject('projectId')],
    },
    handler: (request, h) => {
      const task = store.createTask(request.params.projectId, request.payload);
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
      tags: ['api', 'tasks'],
      description: 'Get one task',
      validate: { params: taskParams },
      response: { schema: taskResponse },
      pre: [loadProject('projectId'), loadTask()],
    },
    handler: (request) => request.pre.task as Task,
  });

  // PATCH = partial update: only the fields sent are changed.
  server.route<TaskParams & { Payload: Partial<TaskInput> }>({
    method: 'PATCH',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: {
      tags: ['api', 'tasks'],
      description: 'Update a task partially',
      validate: { params: taskParams, payload: updateTaskPayload },
      response: { schema: taskResponse },
      pre: [loadProject('projectId'), loadTask()],
    },
    handler: (request) => {
      const { projectId, taskId } = request.params;
      return store.updateTask(projectId, taskId, request.payload) as Task;
    },
  });

  server.route<TaskParams>({
    method: 'DELETE',
    path: '/projects/{projectId}/tasks/{taskId}',
    options: {
      tags: ['api', 'tasks'],
      description: 'Delete a task',
      validate: { params: taskParams },
      pre: [loadProject('projectId'), loadTask()],
    },
    handler: async (request, h) => {
      await server.attachments.removeWhere({ taskId: request.params.taskId });
      store.deleteTask(request.params.projectId, request.params.taskId);
      return h.response().code(204);
    },
  });
}

/** Plugin wrapper for the task routes; needs the store plugin. */
export const tasksPlugin: Plugin<undefined> = {
  name: 'tasks',
  version: '1.0.0',
  dependencies: ['app-store', 'auth'],
  register(server) {
    registerTaskRoutes(server, server.store);
  },
};
