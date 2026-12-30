import { Readable } from 'node:stream';
import Joi from 'joi';
import { id, timestamp } from './common.js';

export const attachmentListParams = Joi.object({ projectId: id, taskId: id });

export const attachmentParams = Joi.object({ projectId: id, taskId: id, attachmentId: id });

/** One multipart field named `file`. `custom` returns the stream untouched. */
export const uploadPayload = Joi.object({
  file: Joi.any()
    .required()
    .custom((value: unknown, helpers) =>
      value instanceof Readable && (value as Readable & { hapi?: { filename?: string } }).hapi?.filename
        ? value
        : helpers.message({ custom: '"file" must be a single uploaded file' }),
    )
    .meta({ swaggerType: 'file' }),
}).required();

export const attachmentResponse = Joi.object({
  id,
  taskId: id,
  filename: Joi.string().required(),
  contentType: Joi.string().required(),
  size: Joi.number().required(),
  createdAt: timestamp,
});

export const attachmentListResponse = Joi.array().items(attachmentResponse);
