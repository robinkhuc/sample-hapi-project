import { randomUUID } from 'node:crypto';
import { ConflictError } from '../lib/errors.js';

/** A project belongs to one user and owns many tasks. */
export interface Project {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  createdAt: string;
}

/** A task belongs to exactly one project. */
export interface Task {
  id: string;
  projectId: string;
  title: string;
  done: boolean;
  createdAt: string;
}

export interface ProjectInput {
  name: string;
  description?: string;
}

export interface TaskInput {
  title: string;
  done?: boolean;
}

/**
 * Temporary in-memory data store for Phase 2.
 * It is replaced by a PostgreSQL + Prisma service layer in Phase 8, so the
 * routes only depend on this small interface, not on how data is kept.
 */
export interface MemoryStore {
  listProjects(ownerId: string, search?: string): Project[];
  getProject(id: string): Project | undefined;
  createProject(ownerId: string, input: ProjectInput): Project;
  updateProject(id: string, input: ProjectInput): Project | undefined;
  deleteProject(id: string): boolean;

  listTasks(projectId: string): Task[];
  getTask(projectId: string, taskId: string): Task | undefined;
  createTask(projectId: string, input: TaskInput): Task;
  updateTask(projectId: string, taskId: string, input: Partial<TaskInput>): Task | undefined;
  deleteTask(projectId: string, taskId: string): boolean;
}

/**
 * Creates a fresh, empty store. One store per server keeps tests isolated.
 */
export function createMemoryStore(): MemoryStore {
  const projects = new Map<string, Project>();
  const tasks = new Map<string, Task>();

  /** Project names are unique per owner, ignoring case. */
  const assertNameIsFree = (ownerId: string, name: string, exceptId?: string): void => {
    const needle = name.toLowerCase();
    const taken = [...projects.values()].some(
      (p) => p.ownerId === ownerId && p.id !== exceptId && p.name.toLowerCase() === needle,
    );
    if (taken) throw new ConflictError('A project with this name already exists');
  };

  return {
    listProjects(ownerId, search) {
      const all = [...projects.values()].filter((p) => p.ownerId === ownerId);
      if (!search) return all;
      const needle = search.toLowerCase();
      return all.filter((p) => p.name.toLowerCase().includes(needle));
    },

    getProject: (id) => projects.get(id),

    createProject(ownerId, input) {
      assertNameIsFree(ownerId, input.name);
      const project: Project = {
        id: randomUUID(),
        ownerId,
        name: input.name,
        description: input.description ?? '',
        createdAt: new Date().toISOString(),
      };
      projects.set(project.id, project);
      return project;
    },

    updateProject(id, input) {
      const existing = projects.get(id);
      if (!existing) return undefined;
      assertNameIsFree(existing.ownerId, input.name, id);
      const updated: Project = {
        ...existing,
        name: input.name,
        description: input.description ?? '',
      };
      projects.set(id, updated);
      return updated;
    },

    deleteProject(id) {
      // Why: a task cannot outlive its project, so remove its tasks too.
      for (const task of tasks.values()) {
        if (task.projectId === id) tasks.delete(task.id);
      }
      return projects.delete(id);
    },

    listTasks: (projectId) => [...tasks.values()].filter((t) => t.projectId === projectId),

    getTask(projectId, taskId) {
      const task = tasks.get(taskId);
      return task?.projectId === projectId ? task : undefined;
    },

    createTask(projectId, input) {
      const task: Task = {
        id: randomUUID(),
        projectId,
        title: input.title,
        done: input.done ?? false,
        createdAt: new Date().toISOString(),
      };
      tasks.set(task.id, task);
      return task;
    },

    updateTask(projectId, taskId, input) {
      const existing = this.getTask(projectId, taskId);
      if (!existing) return undefined;
      const updated: Task = {
        ...existing,
        title: input.title ?? existing.title,
        done: input.done ?? existing.done,
      };
      tasks.set(taskId, updated);
      return updated;
    },

    deleteTask(projectId, taskId) {
      return this.getTask(projectId, taskId) ? tasks.delete(taskId) : false;
    },
  };
}
