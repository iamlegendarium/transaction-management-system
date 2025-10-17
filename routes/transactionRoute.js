const express = require("express");
const router = express.Router();
const transactionController = require("../controllers/transactionController");
// Joi Validation
const validate = require("../middleware/validate");
const { createCreditSchema } = require("../validations/transactionValidation");
// redis
const idempotencyMiddleware = require("../middleware/idempotency");

router.post(
  "/credit",
  validate(createCreditSchema),
  idempotencyMiddleware(60),
  transactionController.createPendingCredit
); // create pending credit with joi
router.patch(
  "/credit/:transactionId/complete",
  transactionController.completeCredit
); // approve credit
router.post("/debit", transactionController.createPendingDebit); // create pending debit
router.patch(
  "/debit/:transactionId/complete",
  transactionController.completeDebit
); // approve debit
router.patch(
  "/transaction/:transactionId/status",
  transactionController.updateTransactionStatus
);

router.get("/transactions/:userId", transactionController.getUserTransactions);
router.get("/balance/:userId", transactionController.getUserBalance);

module.exports = router;
