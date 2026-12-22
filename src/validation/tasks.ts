import Joi from 'joi';
import { id, timestamp } from './common.js';

const title = Joi.string().trim().min(1).max(200);

export const taskListParams = Joi.object({ projectId: id });

export const taskParams = Joi.object({ projectId: id, taskId: id });

/** `?done=true` is converted to a real boolean. */
export const listTasksQuery = Joi.object({
  done: Joi.boolean(),
});

export const createTaskPayload = Joi.object({
  title: title.required(),
  done: Joi.boolean().default(false),
}).required();

/** PATCH: every field optional, but at least one must be sent. */
export const updateTaskPayload = Joi.object({
  title,
  done: Joi.boolean(),
})
  .min(1)
  .required();

export const taskResponse = Joi.object({
  id,
  projectId: id,
  title: Joi.string().required(),
  done: Joi.boolean().required(),
  createdAt: timestamp,
});

export const taskListResponse = Joi.array().items(taskResponse);
