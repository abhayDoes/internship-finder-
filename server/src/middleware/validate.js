/**
 * Express middleware that validates request data with Zod schemas.
 * Accepts either a single Zod schema (validates req.body) or an object
 * of schemas `{ body, params, query }`.
 */
function validate(schemaOrSchemas) {
  return (req, _res, next) => {
    try {
      const isMultiTarget =
        schemaOrSchemas &&
        typeof schemaOrSchemas.parse !== 'function' &&
        (schemaOrSchemas.body || schemaOrSchemas.params || schemaOrSchemas.query);

      if (isMultiTarget) {
        if (schemaOrSchemas.params) {
          req.params = schemaOrSchemas.params.parse(req.params);
        }
        if (schemaOrSchemas.query) {
          req.query = schemaOrSchemas.query.parse(req.query);
        }
        if (schemaOrSchemas.body) {
          req.body = schemaOrSchemas.body.parse(req.body);
        }
      } else {
        req.body = schemaOrSchemas.parse(req.body);
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = validate;
