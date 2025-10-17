const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const IdempotencyKey = sequelize.define("IdempotencyKey", {
  key: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true, 
  },
  endpoint: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM("used", "expired", "error"),
    allowNull: false,
    defaultValue: "used",
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

module.exports = IdempotencyKey;
