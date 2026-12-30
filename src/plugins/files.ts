import { fileURLToPath } from 'node:url';
import type { Readable } from 'node:stream';
import Inert from '@hapi/inert';
import type { Plugin } from '@hapi/hapi';
import { loadProject, loadTask } from '../lib/pre.js';
import { NotFoundError } from '../lib/errors.js';
import type { Attachment } from '../services/attachment-store.js';
import {
  attachmentListParams,
  attachmentListResponse,
  attachmentParams,
  attachmentResponse,
  uploadPayload,
} from '../validation/attachments.js';
import './store.js'; // loads the `server.attachments` type augmentation

/** `public/` at the project root, both from `src/` (tsx) and from `dist/`. */
const PUBLIC_DIR = fileURLToPath(new URL('../../public', import.meta.url));

type TaskParams = { Params: { projectId: string; taskId: string } };
type UploadedFile = Readable & {
  hapi: { filename: string; headers: Record<string, string | undefined> };
};

const toPublic = ({ projectId: _projectId, ...rest }: Attachment) => rest;

/** Static files (`/static`) and task attachments, served with `@hapi/inert`. */
export const filesPlugin: Plugin<{ apiPrefix: string }> = {
  name: 'files',
  version: '1.0.0',
  dependencies: ['app-store', 'auth'],
  async register(server, { apiPrefix }) {
    await server.register(Inert);
    const { maxBytes } = server.app.config.uploads;
    const base = `${apiPrefix}/projects/{projectId}/tasks/{taskId}/attachments`;

    server.route({
      method: 'GET',
      path: '/static/{path*}',
      options: { auth: false, description: 'Static files from public/' },
      handler: { directory: { path: PUBLIC_DIR, index: true, listing: false } },
    });

    server.route<TaskParams & { Payload: { file: UploadedFile } }>({
      method: 'POST',
      path: base,
      options: {
        tags: ['api', 'attachments'],
        description: 'Upload a file to a task',
        // `output: 'stream'` hands each file to the handler as a stream.
        payload: {
          allow: 'multipart/form-data',
          multipart: { output: 'stream' },
          output: 'stream',
          parse: true,
          maxBytes,
        },
        plugins: { 'hapi-swagger': { payloadType: 'form' } },
        validate: { params: attachmentListParams, payload: uploadPayload },
        pre: [loadProject('projectId'), loadTask()],
        response: { status: { 201: attachmentResponse } },
      },
      handler: async (request, h) => {
        const { file } = request.payload;
        const attachment = await server.attachments.add({
          projectId: request.params.projectId,
          taskId: request.params.taskId,
          filename: file.hapi.filename,
          contentType: file.hapi.headers['content-type'] ?? 'application/octet-stream',
          content: file,
        });
        return h
          .response(toPublic(attachment))
          .code(201)
          .header('location', `${request.path}/${attachment.id}`);
      },
    });

    server.route<TaskParams>({
      method: 'GET',
      path: base,
      options: {
        tags: ['api', 'attachments'],
        description: 'List the attachments of a task',
        validate: { params: attachmentListParams },
        pre: [loadProject('projectId'), loadTask()],
        response: { schema: attachmentListResponse },
      },
      handler: (request) => server.attachments.list(request.params.taskId).map(toPublic),
    });

    server.route<{ Params: TaskParams['Params'] & { attachmentId: string } }>({
      method: 'GET',
      path: `${base}/{attachmentId}`,
      options: {
        tags: ['api', 'attachments'],
        description: 'Download an attachment',
        validate: { params: attachmentParams },
        pre: [loadProject('projectId'), loadTask()],
      },
      handler: (request, h) => {
        const { taskId, attachmentId } = request.params;
        const attachment = server.attachments.get(taskId, attachmentId);
        if (!attachment) throw new NotFoundError('Attachment not found');
        // Always a download with a neutral type, so uploaded HTML never runs in the browser.
        return h
          .file(server.attachments.pathOf(attachment), {
            confine: server.attachments.directory,
            mode: 'attachment',
            filename: attachment.filename,
          })
          .type('application/octet-stream')
          .header('x-content-type-options', 'nosniff');
      },
    });
  },
};
