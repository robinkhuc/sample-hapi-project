import type { ReqRef, ReqRefDefaults, Request, RouteOptionsPreObject } from '@hapi/hapi';
import { NotFoundError } from './errors.js';
import '../plugins/store.js'; // loads the `server.store` type augmentation

/**
 * `pre` methods run after validation and before the handler. Each one loads a
 * resource into `request.pre.<assign>`, or stops the request with a 404, so
 * handlers do not repeat the same existence checks.
 */

/** Loads the project whose id is in `request.params[param]`. */
export function loadProject<Refs extends ReqRef = ReqRefDefaults>(
  param: 'id' | 'projectId',
): RouteOptionsPreObject<Refs> {
  return {
    assign: 'project',
    // The generic lets the object fit any typed route; only `params` and `server` are used.
    method: (request) => {
      const { params, server } = request as unknown as Request;
      const project = server.store.getProject(params[param] as string);
      if (!project) throw new NotFoundError('Project not found');
      return project;
    },
  };
}

/** Loads the task from `{projectId}` and `{taskId}`. */
export function loadTask<Refs extends ReqRef = ReqRefDefaults>(): RouteOptionsPreObject<Refs> {
  return {
    assign: 'task',
    method: (request) => {
      const { params, server } = request as unknown as Request;
      const { projectId, taskId } = params as { projectId: string; taskId: string };
      const task = server.store.getTask(projectId, taskId);
      if (!task) throw new NotFoundError('Task not found');
      return task;
    },
  };
}
