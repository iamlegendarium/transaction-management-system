const Joi = require("joi");

const createCreditSchema = Joi.object({
  userId: Joi.number().integer().positive().required().messages({
    "number.base": "userId must be a number",
    "number.integer": "userId must be an integer (whole number)",
    "any.required": "userId is required",
  }),
  amount: Joi.number().positive().required().messages({
    "number.base": "amount must be a number",
    "number.positive": "amount must be greater than zero",
    "any.required": "amount is required",
  }),
  charges: Joi.number().min(0).default(0).messages({
    "number.base": "charges must be a number",
    "number.min": "charges cannot be negative",
  }),
  description: Joi.string().trim().max(255).allow("", null).messages({
    "string.base": "description must be a text",
    "string.max": "description too long (max 255 chars)",
  }),
});

module.exports = { createCreditSchema };
