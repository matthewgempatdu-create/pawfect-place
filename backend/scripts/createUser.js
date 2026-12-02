require("dotenv").config();

const bcrypt = require("bcrypt");
const pool = require("../config/db");

const USAGE = [
  "Usage:",
  '  node scripts/createUser.js staff "Full Name" email password [admin|staff]',
  '  node scripts/createUser.js adopter "Full Name" email password',
].join("\n");

async function main() {
  const [type, fullName, email, password, role = "admin"] = process.argv.slice(2);

  if (!["staff", "adopter"].includes(type) || !fullName || !email || !password) {
    console.log(USAGE);
    return;
  }

  if (password.length < 8) {
    console.log("Password must be at least 8 characters.");
    return;
  }

  if (type === "staff" && !["admin", "staff"].includes(role)) {
    console.log("Role must be admin or staff.");
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const cleanEmail = email.trim().toLowerCase();

  if (type === "staff") {
    await pool.query(
      "INSERT INTO users (full_name, email, password, role) VALUES (?, ?, ?, ?)",
      [fullName, cleanEmail, hashedPassword, role]
    );
  } else {
    await pool.query(
      "INSERT INTO adopters (full_name, email, password) VALUES (?, ?, ?)",
      [fullName, cleanEmail, hashedPassword]
    );
  }

  console.log(`Created ${type} account for ${cleanEmail}.`);
}

main()
  .catch((error) => {
    if (error.code === "ER_DUP_ENTRY") {
      console.log("That email is already registered.");
    } else {
      console.error(error.message);
    }
  })
  .finally(() => pool.end());