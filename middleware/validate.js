const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    convert: false, // strict mode, don't change "1" to 1
    abortEarly: false, // show all errors, not just the first
  });

  if (error) {
    return res.status(400).json({
      status: "error",
      errors: error.details.map((err) => err.message),
    });
  }

  req.validatedData = value; // save validated input for controller
  next();
};

module.exports = validate;
