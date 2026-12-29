import Joi from 'joi';
import { id, timestamp } from './common.js';

const name = Joi.string().trim().min(1).max(100);
const description = Joi.string().trim().max(1000).allow('');

export const projectParams = Joi.object({ id });

/** `limit` arrives as a string in the URL; Joi converts it to a number. */
export const listProjectsQuery = Joi.object({
  search: Joi.string().trim().max(100).allow(''),
  limit: Joi.number().integer().min(1).max(100).default(50),
});

/** Used by POST and PUT. Unknown keys are rejected. */
export const projectPayload = Joi.object({
  name: name.required(),
  description: description.default(''),
}).required();

/** What a project looks like in a response. */
export const projectResponse = Joi.object({
  id,
  ownerId: id,
  name: Joi.string().required(),
  description: Joi.string().allow('').required(),
  createdAt: timestamp,
});

export const projectListResponse = Joi.array().items(projectResponse);
