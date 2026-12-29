import { randomBytes } from 'node:crypto';
import type { AuthCredentials } from '@hapi/hapi';
import { hashPassword, verifyPassword } from '../lib/password.js';
import type { User, UserStore } from './user-store.js';

declare module '@hapi/hapi' {
  interface UserCredentials {
    id: string;
    email: string;
    name: string;
  }
}

/** Hash of a random password, so unknown emails take as long to check as known ones. */
const dummyHash = hashPassword(randomBytes(32).toString('hex'));

/** Returns the user when the email and password match, otherwise `undefined`. */
export async function checkPassword(
  users: UserStore,
  email: string,
  password: string,
): Promise<User | undefined> {
  const user = users.findByEmail(email);
  const matches = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  return matches && user?.passwordHash ? user : undefined;
}

/** What `request.auth.credentials` holds, whichever strategy authenticated the call. */
export function toCredentials(user: User): AuthCredentials {
  return { scope: [user.role], user: { id: user.id, email: user.email, name: user.name } };
}

/** The user fields that are safe to send to clients. */
export function toPublicUser({ id, email, name, role, createdAt }: User) {
  return { id, email, name, role, createdAt };
}
