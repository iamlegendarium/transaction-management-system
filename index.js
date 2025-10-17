const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const compression = require("compression");
const app = express();
const sequelize = require("./config/db");
const User = require("./models/user");
const router = require("./routes/userRoutes");
const transactionRoute = require("./routes/transactionRoute");
const paystackRoutes = require("./routes/paystackRoutes");
const webhookRoutes = require("./routes/webhookRouter");
const IdempotencyKey = require("./models/idempotencyKey");
const port = process.env.PORT || 3000;

const {
  generalLimiter,
  authLimiter,
  strictLimiter,
} = require("./middleware/limiter");
const errorHandler = require("./middleware/errorHandler"); //Global error

// Apply Helmet for security headers
app.use(helmet());

// Apply compression to all responses
app.use(compression());

app.use(generalLimiter);

app.use("/api/paystack/webhook", strictLimiter, webhookRoutes);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/users", authLimiter, router);
app.use("/api/transactions", strictLimiter, transactionRoute);
app.use("/api/paystack", paystackRoutes);

// Global error middleware (must come last)
app.use(errorHandler);

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log("MySQL connection successful.");

    // await sequelize.sync({ alter: true });
    await sequelize.sync();
    console.log("Database and models synchronized.");

    app.listen(port, () => {
      console.log(`Server listening on port: ${port}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("Application startup failed:", error.message);
    process.exit(1);
  }
};
startServer();
