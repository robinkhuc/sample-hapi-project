import Joi from 'joi';

/** Resource ids are UUIDs (the store creates them with `randomUUID()`). */
export const id = Joi.string().guid().required();

/** ISO-8601 timestamp as stored on every resource. */
export const timestamp = Joi.string().isoDate().required();
