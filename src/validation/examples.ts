import Joi from "joi";

/**
 * Custom Joi type: turns `"a, b,,c"` into `['a', 'b', 'c']`.
 * `Joi.extend()` returns a new Joi instance that knows the extra type.
 */
const CustomJoi = Joi.extend((joi) => ({
  type: "commaList",
  base: joi.array(),
  // Runs before the array rules, only when the input is a string.
  coerce: {
    from: "string",
    method: (value: string) => ({
      value: value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    }),
  },
}));

export const tagsQuery = Joi.object({
  tags: CustomJoi.commaList().items(Joi.string().max(20)).max(5).required(),
});

/** Headers always contain many keys we do not care about, so allow unknown ones. */
export const clientHeaders = Joi.object({
  "x-client-version": Joi.string()
    .pattern(/^\d+\.\d+$/)
    .required(),
}).unknown(true);

/** Status codes the `/examples/errors/{code}` demo can produce. */
export const errorParams = Joi.object({
  code: Joi.number().valid(400, 401, 403, 404, 409, 500).required(),
});

/** Public view of a user: anything not listed here is stripped from the response. */
export const publicUser = Joi.object({
  id: Joi.number().required(),
  name: Joi.string().required(),
});
