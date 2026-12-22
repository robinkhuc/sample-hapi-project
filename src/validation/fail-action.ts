import type { Lifecycle, Request, ResponseToolkit } from '@hapi/hapi';

/** Shape of the error hapi passes to a `failAction` function. */
type ValidationFailure = Error & { data?: { defaultError?: Error } };

/**
 * Server-wide handler for request validation errors.
 *
 * hapi's default answer is a generic "Invalid request payload input". Outside
 * production we return Joi's detailed message (400) so the caller can fix the
 * request; in production we keep the generic one and only log the details.
 */
export const validationFailAction: Lifecycle.Method = (
  request: Request,
  _h: ResponseToolkit,
  err?: Error,
) => {
  const failure = err as ValidationFailure;
  request.log(['validation', 'error'], failure.message);

  if (request.server.app.config.nodeEnv === 'production') {
    throw failure.data?.defaultError ?? failure;
  }
  throw failure;
};
