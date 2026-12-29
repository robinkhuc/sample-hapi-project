import { randomUUID } from 'node:crypto';
import { ConflictError } from '../lib/errors.js';

export type Role = 'user' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
  /** Missing for accounts that only sign in with Google. */
  passwordHash?: string;
  /** Google's stable account id (`sub`), for accounts that sign in with Google. */
  googleId?: string;
}

export type NewUser = Pick<User, 'email' | 'name' | 'role' | 'passwordHash' | 'googleId'>;

/** In-memory users; replaced by the database in Phase 8. */
export interface UserStore {
  create(input: NewUser): User;
  findById(id: string): User | undefined;
  findByEmail(email: string): User | undefined;
  findByGoogleId(googleId: string): User | undefined;
  list(): User[];
}

export function createUserStore(): UserStore {
  const users = new Map<string, User>();
  const find = (match: (user: User) => boolean) => [...users.values()].find(match);
  const findByEmail = (email: string) => find((u) => u.email === email.toLowerCase());

  return {
    create(input) {
      if (findByEmail(input.email)) {
        throw new ConflictError('An account with this email already exists');
      }
      const user: User = {
        ...input,
        email: input.email.toLowerCase(),
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      };
      users.set(user.id, user);
      return user;
    },
    findById: (id) => users.get(id),
    findByEmail,
    findByGoogleId: (googleId) => find((u) => u.googleId === googleId),
    list: () => [...users.values()],
  };
}
