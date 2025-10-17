const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");
const User = require("./user");

const PaystackTransaction = sequelize.define("PaystackTransaction", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  reference: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  amount: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  currency: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: "NGN",
  },
  status: {
    type: DataTypes.ENUM("pending", "success", "failed"),
    allowNull: false,
    defaultValue: "pending",
  },
  channel: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  gateway_response: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  paid_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  updated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

User.hasMany(PaystackTransaction, { foreignKey: "userId" });
PaystackTransaction.belongsTo(User, { foreignKey: "userId" });

module.exports = PaystackTransaction;
