const userModel = require("../models/user");
const Transaction = require("../models/transaction");
const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");
const secret = process.env.SECRET;
const auth = require("../middleware/auth");

module.exports = {
  register: async (req, res) => {
    try {
      const { username, email, password } = req.body;
      if (!username || !email || !password) {
        console.log("All fields are required");
        return res.status(400).json({
          message: "All fields are required",
        });
      }

      const existingUser = await userModel.findOne({ where: { email } });
      if (existingUser) {
        console.log("user exists");
        return res.status(409).json({
          message: "user exists",
        });
      }

      const salt = await bcrypt.genSalt(10);
      const hashPassword = await bcrypt.hash(password, salt);

      const newUser = await userModel.create({
        ...req.body,
        password: hashPassword,
      });

      console.log("User created successfully:", newUser);

      return res.status(201).json({
        message: "User created successfully",
        user: {
          id: newUser.id,
          username: newUser.username,
          email: newUser.email,
        },
      });
    } catch (error) {
      console.log("Failed");
    }
  },

  login: async (req, res) => {
    try {
      const { identifier, password } = req.body;
      if (!identifier || !password) {
        console.log("Identifier and password required");
        return res
          .status(400)
          .json({ message: "Identifier and password required" });
      }

      const user = await userModel.findOne({
        where: {
          [Op.or]: [{ email: identifier }, { username: identifier }],
        },
      });

      if (!user) {
        console.log("Invalid user");
        return res.status(404).json({ message: "Invalid user" });
      }

      validatePassword = await bcrypt.compare(password, user.password);
      if (!validatePassword) {
        console.log("Invalid credentials");
        return res.status(401).json({ messahe: "Invalid credentials" });
      }

      const token = auth.generateToken(user.id, user.email, user.username);

      console.log("Login successful");
      // localStorage.setItem('token', token);
      return res.status(200).json({
        message: "Login successful",
        user: {
          id: user.id,
          identifier: user.identifier,
        },
        token,
      });
    } catch (error) {
      console.log("Login failed");
      return res.status(400).json({ message: "Internal server error" });
    }
  },

  fetchUsers: async (req, res) => {
    try {
      // Default page = 1, limit = 10 (you can change it)
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const offset = (page - 1) * limit;

      // Fetch paginated users
      const { count, rows: users } = await userModel.findAndCountAll({
        attributes: ["username", "email"],
        limit,
        offset,
        order: [["createdAt", "DESC"]],
      });

      const totalPages = Math.ceil(count / limit);

      return res.status(200).json({
        message: "Users fetched successfully",
        pagination: {
          totalUsers: count,
          totalPages,
          currentPage: page,
          perPage: limit,
        },
        users,
      });
    } catch (error) {
      console.error("Unable to fetch users:", error);
      return res.status(500).json({
        message: "Unable to fetch users, internal error",
      });
    }
  },
};
