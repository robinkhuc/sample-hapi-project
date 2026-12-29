import Boom from '@hapi/boom';
import type { Request, UserCredentials } from '@hapi/hapi';

/** The signed-in user of a request on an authenticated route. */
export function currentUser(request: Pick<Request, 'auth'>): UserCredentials {
  const user = request.auth.credentials?.user;
  if (!user) throw Boom.unauthorized('Authentication required');
  return user;
}
