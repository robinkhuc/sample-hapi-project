import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export interface Attachment {
  id: string;
  projectId: string;
  taskId: string;
  filename: string;
  contentType: string;
  size: number;
  createdAt: string;
}

export interface Upload {
  projectId: string;
  taskId: string;
  filename: string;
  contentType: string;
  content: Readable;
}

/**
 * Task attachments: file content on local disk, details in memory.
 * Files are stored under a generated id, never under the client's file name, so
 * a name such as `../../x` cannot choose where a file is written.
 */
export interface AttachmentStore {
  readonly directory: string;
  add(upload: Upload): Promise<Attachment>;
  list(taskId: string): Attachment[];
  get(taskId: string, id: string): Attachment | undefined;
  pathOf(attachment: Attachment): string;
  removeWhere(match: { taskId: string } | { projectId: string }): Promise<void>;
}

/** Keeps the last path segment without control characters or quotes. */
function cleanFilename(name: string): string {
  // eslint-disable-next-line no-control-regex
  return basename(name.replaceAll('\\', '/')).replace(/[\u0000-\u001f"]/g, '').slice(0, 200) || 'file';
}

export function createAttachmentStore(directory: string): AttachmentStore {
  const attachments = new Map<string, Attachment>();
  const pathOf = ({ id }: Attachment) => join(directory, id);

  return {
    directory,
    pathOf,
    async add({ content, filename, ...rest }) {
      const attachment: Attachment = {
        ...rest,
        id: randomUUID(),
        filename: cleanFilename(filename),
        size: 0,
        createdAt: new Date().toISOString(),
      };
      await mkdir(directory, { recursive: true });
      await pipeline(content, createWriteStream(pathOf(attachment), { flags: 'wx' }));
      attachment.size = (await stat(pathOf(attachment))).size;
      attachments.set(attachment.id, attachment);
      return attachment;
    },
    list: (taskId) => [...attachments.values()].filter((a) => a.taskId === taskId),
    get(taskId, id) {
      const attachment = attachments.get(id);
      return attachment?.taskId === taskId ? attachment : undefined;
    },
    async removeWhere(match) {
      const found = [...attachments.values()].filter((a) =>
        'taskId' in match ? a.taskId === match.taskId : a.projectId === match.projectId,
      );
      for (const attachment of found) {
        attachments.delete(attachment.id);
        await rm(pathOf(attachment), { force: true });
      }
    },
  };
}
