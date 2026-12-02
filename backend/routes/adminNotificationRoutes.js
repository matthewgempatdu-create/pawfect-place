const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("admin", "staff"));

const SEEN_AT =
  "(SELECT COALESCE(u.notifications_seen_at, u.created_at) FROM users u WHERE u.user_id = ?)";

router.get("/", async (req, res) => {
  try {
    const [notifications] = await pool.query(
      `SELECT
         n.notification_id AS id,
         n.type,
         n.message,
         n.application_id AS applicationId,
         n.conversation_id AS conversationId,
         n.created_at AS createdAt,
         (n.created_at > ${SEEN_AT}) AS isNew
       FROM notifications n
       ORDER BY n.created_at DESC, n.notification_id DESC
       LIMIT 20`,
      [req.user.id]
    );

    const [[{ unread }]] = await pool.query(
      `SELECT COUNT(*) AS unread FROM notifications n WHERE n.created_at > ${SEEN_AT}`,
      [req.user.id]
    );

    res.json({
      notifications: notifications.map((item) => ({ ...item, isNew: Boolean(item.isNew) })),
      unreadCount: Number(unread),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load notifications." });
  }
});

router.post("/seen", async (req, res) => {
  try {
    await pool.query("UPDATE users SET notifications_seen_at = NOW(3) WHERE user_id = ?", [
      req.user.id,
    ]);

    res.json({ message: "Notifications marked as seen." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not update notifications." });
  }
});

module.exports = router;