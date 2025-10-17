const express = require("express");
const router = express.Router();
const paystackController = require("../controllers/paystackController");
const bodyParser = require("body-parser");

// a parser instance configured to capture the raw body
const rawBodyParser = bodyParser.json({
  // The 'verify' function is called before parsing the body as JSON
  verify: (req, res, buf) => {
    // Capture the raw buffer and attach it to req.rawBody
    req.rawBody = buf.toString();
  },
});

router.post(
  "/",
  rawBodyParser, // One-line middleware replacement
  paystackController.webhook
);

module.exports = router;
