const Transaction = require("../models/transaction");
const User = require("../models/user");
const sequelize = require("../config/db");
const { v4: uuidv4 } = require("uuid");

exports.createPendingCredit = async (req, res) => {
  try {
    const { userId, amount, description, charges = 0 } = req.validatedData; //validated and sanitized data using Joi

    if (!userId || !amount) throw new Error("userId and amount required");

    const floatAmount = parseFloat(amount);
    const floatCharges = parseFloat(charges);

    if (isNaN(floatAmount) || floatAmount <= 0)
      throw new Error("Invalid amount");
    if (isNaN(floatCharges) || floatCharges < 0)
      throw new Error("Invalid charges");

    const user = await User.findByPk(userId);
    if (!user) throw new Error("User not found");

    // Create transaction as pending first
    const transaction = await Transaction.create({
      transactionId: uuidv4(),
      userId,
      type: "credit",
      amount: floatAmount,
      credit: floatAmount - floatCharges, // net credit
      debit: 0,
      charges: floatCharges,
      status: "pending",
      balanceAfter: user.balance,
      description: description || "Pending credit",
    });

    res.status(201).json({
      message: "Credit transaction created and pending",
      transaction,
      currentBalance: user.balance,
    });
  } catch (error) {
    console.error("Create Pending Credit Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.completeCredit = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { transactionId } = req.params;

    const transaction = await Transaction.findOne({
      where: { transactionId },
      transaction: t,
      lock: t.LOCK.UPDATE, // prevent race conditions
    });
    if (!transaction) throw new Error("Transaction not found");

    if (transaction.status === "completed") {
      return res.status(400).json({ message: "Transaction already completed" });
    }

    const user = await User.findByPk(transaction.userId, { transaction: t });
    if (!user) throw new Error("User not found");

    const netCredit =
      parseFloat(transaction.amount) - parseFloat(transaction.charges);
    if (netCredit < 0) throw new Error("Charges exceed amount");

    await user.increment("balance", { by: netCredit, transaction: t });
    await user.reload({ transaction: t });

    transaction.status = "completed";
    transaction.balanceAfter = user.balance;
    await transaction.save({ transaction: t });

    await t.commit();

    res.status(200).json({
      message: "Transaction completed and balance updated",
      transaction,
      currentBalance: user.balance,
    });
  } catch (error) {
    await t.rollback();
    console.error("Complete Credit Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.createPendingDebit = async (req, res) => {
  try {
    const { userId, amount, description, charges = 0 } = req.body;

    if (!userId || !amount) throw new Error("userId and amount required");

    const floatAmount = parseFloat(amount);
    const floatCharges = parseFloat(charges);

    if (isNaN(floatAmount) || floatAmount <= 0)
      throw new Error("Invalid amount");
    if (isNaN(floatCharges) || floatCharges < 0)
      throw new Error("Invalid charges");

    const user = await User.findByPk(userId);
    if (!user) throw new Error("User not found");

    // Check if user has enough balance
    const totalDebit = floatAmount + floatCharges;
    if ((user.balance || 0) < totalDebit)
      throw new Error("Insufficient balance");

    const transaction = await Transaction.create({
      transactionId: uuidv4(),
      userId,
      type: "debit",
      amount: floatAmount,
      debit: floatAmount,
      credit: 0,
      charges: floatCharges,
      status: "pending",
      balanceAfter: user.balance,
      description: description || "Pending debit",
    });

    res.status(201).json({
      message: "Debit transaction created and pending",
      transaction,
      currentBalance: user.balance,
    });
  } catch (error) {
    console.error("Create Pending Debit Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.completeDebit = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { transactionId } = req.params;

    const transaction = await Transaction.findOne({
      where: { transactionId },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!transaction) throw new Error("Transaction not found");

    if (transaction.status === "completed") {
      return res.status(400).json({ message: "Transaction already completed" });
    }

    const user = await User.findByPk(transaction.userId, { transaction: t });
    if (!user) throw new Error("User not found");

    const totalDebit =
      parseFloat(transaction.amount) + parseFloat(transaction.charges);
    if ((user.balance || 0) < totalDebit)
      throw new Error("Insufficient balance");

    await user.decrement("balance", { by: totalDebit, transaction: t });
    await user.reload({ transaction: t });

    transaction.status = "completed";
    transaction.balanceAfter = user.balance;
    await transaction.save({ transaction: t });

    await t.commit();

    res.status(200).json({
      message: "Debit transaction completed and balance updated",
      transaction,
      currentBalance: user.balance,
    });
  } catch (error) {
    await t.rollback();
    console.error("Complete Debit Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.updateTransactionStatus = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { transactionId } = req.params;
    const { status } = req.body; // expected: "hold" | "completed" | "failed"

    const transaction = await Transaction.findOne({ where: { transactionId } });
    if (!transaction) throw new Error("Transaction not found");

    // If status is completed, update user balance
    if (status === "completed" && transaction.status !== "completed") {
      const user = await User.findByPk(transaction.userId, { transaction: t });
      if (!user) throw new Error("User not found");

      if (transaction.type === "credit") {
        await user.increment("balance", {
          by: transaction.credit,
          transaction: t,
        });
      } else if (transaction.type === "debit") {
        const totalDebit = transaction.debit + transaction.charges;
        if (user.balance < totalDebit)
          throw new Error("Insufficient balance to complete debit");
        await user.decrement("balance", { by: totalDebit, transaction: t });
      }
      await user.reload({ transaction: t });
      transaction.balanceAfter = user.balance;
    }

    transaction.status = status; // pending → hold → completed or failed
    await transaction.save({ transaction: t });

    await t.commit();
    res
      .status(200)
      .json({ message: "Transaction status updated", transaction });
  } catch (error) {
    await t.rollback();
    console.error("Update Status Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.getUserTransactions = async (req, res) => {
  try {
    const { userId } = req.params;
    const transactions = await Transaction.findAll({
      where: { userId },
      order: [["createdAt", "DESC"]],
    });

    if (!transactions.length) {
      return res
        .status(404)
        .json({ message: "No transactions found for this user" });
    }

    res.status(200).json({
      message: "Transaction history retrieved successfully",
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error("Fetch History Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.getUserBalance = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findByPk(userId);

    if (!user) return res.status(404).json({ message: "User not found" });

    res.status(200).json({
      message: "User balance retrieved successfully",
      balance: user.balance,
    });
  } catch (error) {
    console.error("Balance Check Error:", error);
    res.status(500).json({ message: error.message });
  }
};
