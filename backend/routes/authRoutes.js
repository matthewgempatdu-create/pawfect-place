const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const { verifyToken } = require("../middleware/authMiddleware");

const router = express.Router();

const DUMMY_HASH = bcrypt.hashSync("pawfect-placeholder", 10);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/;

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "8h" });
}

async function passwordMatches(plainPassword, storedHash) {
  const result = await bcrypt.compare(plainPassword, storedHash || DUMMY_HASH);
  return Boolean(storedHash) && result;
}

router.post("/staff/login", async (req, res) => {
  const { identifier, password } = req.body || {};
  const email = String(identifier || "").trim().toLowerCase();
  const plainPassword = String(password || "");

  if (!email || !plainPassword) {
    return res.status(400).json({ message: "Please enter your email and password." });
  }

  const [rows] = await pool.query(
    "SELECT user_id, full_name, email, password, role FROM users WHERE email = ?",
    [email]
  );
  const user = rows[0];

  const isValid = await passwordMatches(plainPassword, user && user.password);
  if (!isValid) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  const token = signToken({ id: user.user_id, role: user.role });

  res.json({
    token,
    user: {
      id: user.user_id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
    },
  });
});

router.post("/client/login", async (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || "").trim().toLowerCase();
  const plainPassword = String(password || "");

  if (!cleanEmail || !plainPassword) {
    return res.status(400).json({ message: "Please enter your email and password." });
  }

  const [rows] = await pool.query(
    "SELECT adopter_id, full_name, email, password FROM adopters WHERE email = ?",
    [cleanEmail]
  );
  const adopter = rows[0];

  const isValid = await passwordMatches(plainPassword, adopter && adopter.password);
  if (!isValid) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  const token = signToken({ id: adopter.adopter_id, role: "adopter" });

  res.json({
    token,
    user: {
      id: adopter.adopter_id,
      fullName: adopter.full_name,
      email: adopter.email,
      role: "adopter",
    },
  });
});

router.post("/client/register", async (req, res) => {
  const { fullName, email, phone, address, password } = req.body || {};
  const cleanName = String(fullName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPhone = String(phone || "").trim();
  const cleanAddress = String(address || "").trim();
  const plainPassword = String(password || "");

  if (cleanName.length < 2 || cleanName.length > 100) {
    return res.status(400).json({ message: "Please enter your full name." });
  }

  if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 100) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }

  if (cleanPhone && !PHONE_PATTERN.test(cleanPhone)) {
    return res.status(400).json({ message: "Please enter a valid phone number." });
  }

  if (cleanAddress.length > 255) {
    return res.status(400).json({ message: "Your address is too long." });
  }

  if (plainPassword.length < 8 || plainPassword.length > 72) {
    return res.status(400).json({ message: "Password must be between 8 and 72 characters." });
  }

  const hashedPassword = await bcrypt.hash(plainPassword, 10);

  try {
    await pool.query(
      "INSERT INTO adopters (full_name, email, phone, address, password) VALUES (?, ?, ?, ?, ?)",
      [cleanName, cleanEmail, cleanPhone || null, cleanAddress || null, hashedPassword]
    );
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    throw error;
  }

  res.status(201).json({ message: "Account created successfully." });
});

router.get("/me", verifyToken, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;