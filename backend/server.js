
require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const pool = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const animalRoutes = require("./routes/animalRoutes");
const adminAnimalRoutes = require("./routes/adminAnimalRoutes");
const adminApplicationRoutes = require("./routes/adminApplicationRoutes");
const adminDashboardRoutes = require("./routes/adminDashboardRoutes");
const adminMedicalRoutes = require("./routes/adminMedicalRoutes");
const adminNotificationRoutes = require("./routes/adminNotificationRoutes");
const adminReportRoutes = require("./routes/adminReportRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const profileRoutes = require("./routes/profileRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const messageRoutes = require("./routes/messageRoutes");

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing in your .env file.");
  process.exit(1);
}

const app = express();

// Use Railway's persistent volume when deployed.
// Fall back to the backend folder during local development.
const STORAGE_ROOT =
  process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname;

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "Too many failed login attempts. Please wait 15 minutes and try again.",
  },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "Too many sign-up attempts from this connection. Please try again later.",
  },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "Too many requests. Please slow down and try again in a moment.",
  },
});

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

// Serve public animal photos from the persistent storage location.
app.use(
  "/uploads",
  express.static(path.join(STORAGE_ROOT, "uploads"))
);

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ status: "error", database: "not connected" });
  }
});

app.use("/api", apiLimiter);
app.use(["/api/auth/staff/login", "/api/auth/client/login"], loginLimiter);
app.use("/api/auth/client/register", registerLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/animals", animalRoutes);
app.use("/api/admin/animals", adminAnimalRoutes);
app.use("/api/admin/applications", adminApplicationRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/admin/medical-records", adminMedicalRoutes);
app.use("/api/admin/notifications", adminNotificationRoutes);
app.use("/api/admin/reports", adminReportRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/messages", messageRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong on the server." });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
