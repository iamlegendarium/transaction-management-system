const axios = require("axios");
const PaystackTransaction = require("../models/paystackModel");
const User = require("../models/user");
const sequelize = require("../config/db");
const crypto = require("crypto");

exports.initializePayment = async (req, res) => {
  try {
    const { email, amount, userId } = req.body;

    // Convert to kobo (Paystack uses kobo)
    const amountInKobo = amount * 100;

    const response = await axios.post(
      "https://api.paystack.co/transaction/initialize",
      { email, amount: amountInKobo },
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        },
      }
    );

    const { authorization_url, access_code, reference } = response.data.data;
    // const data = response.data.data;

    await PaystackTransaction.create({
      userId,
      reference,
      // data,
      amount,
      status: "pending",
    });

    res.status(200).json({
      message: "Payment initialized",
      authorization_url,
      access_code,
      reference,
      // data
    });
  } catch (error) {
    console.error(
      "Paystack Init Error:",
      error.response?.data || error.message
    );
    res.status(500).json({ message: "Payment initialization failed" });
  }
};

exports.verifyPayment = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { reference } = req.params;

    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        },
      }
    );

    const data = response.data.data;

    const transaction = await PaystackTransaction.findOne({
      where: { reference },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!transaction) throw new Error("Transaction not found");

    if (data.status === "success" && transaction.status !== "success") {
      const user = await User.findByPk(transaction.userId, { transaction: t });

      // Update user balance
      await user.increment("balance", {
        by: transaction.amount,
        transaction: t,
      });

      transaction.status = "success";
      transaction.paid_at = data.paid_at;
      transaction.channel = data.channel;
      transaction.gateway_response = data.gateway_response;

      await user.reload({ transaction: t });
      await transaction.save({ transaction: t });
    }

    await t.commit();

    res.status(200).json({
      message: "Payment verified",
      transaction,
    });
  } catch (error) {
    await t.rollback();
    console.error("Verification Error:", error.message);
    res.status(500).json({ message: error.message });
  }
};

exports.webhook = async (req, res) => {
  try {
    console.log("Webhook received - Headers:", req.headers);
    console.log("Webhook received - Raw Body:", req.rawBody);

    // Validate that we have the raw body
    if (!req.rawBody) {
      console.error("No raw body received");
      return res.status(400).json({ message: "No raw body received" });
    }

    // Validate webhook signature
    const hash = crypto
      .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY)
      .update(req.rawBody)
      .digest("hex");

    const signature = req.headers["x-paystack-signature"];
    console.log("Calculated hash:", hash);
    console.log("Received signature:", signature);

    if (hash !== signature) {
      console.error("Invalid webhook signature");
      return res.status(401).json({ message: "Invalid signature" });
    }

    // Parse the JSON body
    let event;
    try {
      event = JSON.parse(req.rawBody);
    } catch (parseError) {
      console.error("Failed to parse webhook JSON:", parseError);
      return res.status(400).json({ message: "Invalid JSON" });
    }

    console.log("Webhook event:", event.event);

    // Process charge.success events
    if (event.event === "charge.success") {
      const { reference, amount, paid_at, channel, gateway_response } =
        event.data;

      console.log(
        `Processing successful charge: ${reference}, Amount: ${amount}`
      );

      const t = await sequelize.transaction();
      try {
        const transaction = await PaystackTransaction.findOne({
          where: { reference },
          transaction: t,
          lock: t.LOCK.UPDATE,
        });

        if (!transaction) {
          await t.rollback();
          console.error(`Transaction not found for reference: ${reference}`);
          return res.status(404).json({ message: "Transaction not found" });
        }

        // Only process if not already successful
        if (transaction.status !== "success") {
          const user = await User.findByPk(transaction.userId, {
            transaction: t,
          });

          if (!user) {
            await t.rollback();
            console.error(`User not found for transaction: ${reference}`);
            return res.status(404).json({ message: "User not found" });
          }

          // Convert from kobo to your currency unit
          const amountInCurrency = amount / 100;

          // Update user balance
          await user.increment("balance", {
            by: amountInCurrency,
            transaction: t,
          });

          // Update transaction
          transaction.status = "success";
          transaction.paid_at = paid_at;
          transaction.channel = channel;
          transaction.gateway_response = gateway_response;
          transaction.amount = amountInCurrency;

          await transaction.save({ transaction: t });
          await t.commit();

          console.log(`Webhook: Payment ${reference} processed successfully`);
        } else {
          await t.commit();
          console.log(`Webhook: Payment ${reference} already processed`);
        }
      } catch (error) {
        await t.rollback();
        console.error("Webhook transaction error:", error);
        return res
          .status(500)
          .json({ message: "Transaction processing failed" });
      }
    }

    res
      .status(200)
      .json({ received: true, message: "Webhook processed successfully" });
  } catch (error) {
    console.error("Webhook processing error:", error);
    res.status(500).json({ message: "Webhook processing failed" });
  }
};
