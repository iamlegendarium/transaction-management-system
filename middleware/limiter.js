const rateLimit = require("express-rate-limit");

// General limiter — applies to most routes
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per 15 minutes
  message: {
    status: "error",
    message: "Too many requests, please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

//Auth limiter — for login/signup
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit to 5 login attempts per 15 minutes
  message: {
    status: "error",
    message: "Too many login attempts. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict limiter — for sensitive actions
const strictLimiter = rateLimit({
  windowMs: 5 * 1000, // 5 seconds
  max: 1, // Allow only 1 request every 5 seconds
  message: {
    status: "error",
    message: "Too many requests, please try again after 5 seconds.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  generalLimiter,
  authLimiter,
  strictLimiter,
};
