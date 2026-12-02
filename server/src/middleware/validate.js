const { AppError } = require('../utils/constants');

function validate(schema, target = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError(issues[0]?.message || 'Validation failed.', 400, issues));
    }
    req[target] = parsed.data;
    return next();
  };
}

module.exports = validate;
