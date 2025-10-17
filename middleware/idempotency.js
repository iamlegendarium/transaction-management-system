//with database
const redis = require("redis");
const IdempotencyKey = require("../models/idempotencyKey");

const client = redis.createClient();
client.connect().catch((err) => console.error("Redis connection failed:", err));

client.on("ready", () => console.log("✅ Redis connected"));
client.on("error", (err) => console.error("Redis Error:", err));

/**
 * Prevent duplicate requests using an idempotency key
 * @param {number} expiry - Key expiry time in seconds (default: 60)
 */
const idempotencyMiddleware = (expiry = 60) => {
  return async (req, res, next) => {
    try {
      const key = req.headers["idempotency-key"];

      if (!key) {
        return res.status(400).json({
          status: "error",
          message: "Missing Idempotency-Key header.",
        });
      }

      // Check Redis cache
      const existsInRedis = await client.get(key);
      if (existsInRedis) {
        return res.status(409).json({
          status: "error",
          message: "Duplicate request detected. Please wait a moment.",
        });
      }

      // Check database (audit log)
      const existingKey = await IdempotencyKey.findOne({ where: { key } });
      if (existingKey) {
        return res.status(409).json({
          status: "error",
          message: "Idempotency key already used before. Request rejected.",
        });
      }

      // Log the key usage in the database
      await IdempotencyKey.create({
        key,
        userId: req.body.userId || null,
        endpoint: req.originalUrl,
        status: "used",
      });

      // Store in Redis for temporary protection
      await client.setEx(key, expiry, "LOCKED");

      next();
    } catch (error) {
      console.error("Idempotency middleware error:", error);
      res.status(500).json({
        status: "error",
        message: "Internal server error in idempotency check.",
      });
    }
  };
};

module.exports = idempotencyMiddleware;

// const redis = require("redis");

// // ✅ Connect to Redis
// const client = redis.createClient();
// client.connect();

// client.on("error", (err) => console.error("Redis connection error:", err));

// /**
//  * Prevent duplicate requests using idempotency key
//  * @param {number} expiry - expiry time in seconds
//  */
// const idempotencyMiddleware = (expiry = 10) => {
//   return async (req, res, next) => {
//     try {
//       const key = req.headers["idempotency-key"];

//       if (!key) {
//         return res.status(400).json({
//           status: "error",
//           message: "Missing Idempotency-Key header.",
//         });
//       }

//       // Check if key exists in Redis
//       const exists = await client.get(key);
//       if (exists) {
//         return res.status(409).json({
//           status: "error",
//           message: "Duplicate request detected. Please wait a moment.",
//         });
//       }

//       // Store key temporarily
//       await client.setEx(key, expiry, "LOCKED");

//       next();
//     } catch (error) {
//       console.error("Idempotency middleware error:", error);
//       next(error);
//     }
//   };
// };

// module.exports = idempotencyMiddleware;
