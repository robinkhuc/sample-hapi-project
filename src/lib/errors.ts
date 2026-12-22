import Boom from '@hapi/boom';

/**
 * Base class for business-rule errors. Services throw these without knowing
 * anything about HTTP; the `errors` plugin turns them into HTTP responses.
 */
export class DomainError extends Error {}

/** The requested resource does not exist. */
export class NotFoundError extends DomainError {}

/** The request conflicts with the current data (for example a duplicate name). */
export class ConflictError extends DomainError {}

/** The single place that decides which HTTP status a domain error gets. */
export function domainToBoom(error: DomainError): Boom.Boom {
  if (error instanceof NotFoundError) return Boom.notFound(error.message);
  if (error instanceof ConflictError) return Boom.conflict(error.message);
  return Boom.badImplementation(error.message);
}
