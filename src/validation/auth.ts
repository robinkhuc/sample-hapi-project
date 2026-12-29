import Joi from 'joi';
import { id, timestamp } from './common.js';

const email = Joi.string().trim().lowercase().email({ tlds: false }).max(200);
const password = Joi.string().min(8).max(128);

export const registerPayload = Joi.object({
  email: email.required(),
  password: password.required(),
  name: Joi.string().trim().min(1).max(100).required(),
}).required();

/** Login does not repeat the password rules, so a wrong password is always a 401. */
export const loginPayload = Joi.object({
  email: email.required(),
  password: Joi.string().max(128).required(),
}).required();

export const userResponse = Joi.object({
  id,
  email: Joi.string().required(),
  name: Joi.string().required(),
  role: Joi.string().valid('user', 'admin').required(),
  createdAt: timestamp,
});

export const userListResponse = Joi.array().items(userResponse);

export const tokenResponse = Joi.object({
  token: Joi.string().required(),
  expiresIn: Joi.number().required(),
});
