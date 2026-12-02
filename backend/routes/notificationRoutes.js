const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("adopter"));

const SEEN_AT =
  "(SELECT COALESCE(a.notifications_seen_at, a.created_at) FROM adopters a WHERE a.adopter_id = ?)";

router.get("/", async (req, res) => {
  const [notifications] = await pool.query(
    `SELECT
       n.notification_id AS id,
       n.type,
       n.message,
       n.application_id AS applicationId,
       n.created_at AS createdAt,
       (n.created_at > ${SEEN_AT}) AS isNew
     FROM adopter_notifications n
     WHERE n.adopter_id = ?
     ORDER BY n.created_at DESC, n.notification_id DESC
     LIMIT 20`,
    [req.user.id, req.user.id]
  );

  const [[{ unread }]] = await pool.query(
    `SELECT COUNT(*) AS unread
     FROM adopter_notifications n
     WHERE n.adopter_id = ? AND n.created_at > ${SEEN_AT}`,
    [req.user.id, req.user.id]
  );

  res.json({
    notifications: notifications.map((item) => ({ ...item, isNew: Boolean(item.isNew) })),
    unreadCount: Number(unread),
  });
});

router.post("/seen", async (req, res) => {
  await pool.query("UPDATE adopters SET notifications_seen_at = NOW(3) WHERE adopter_id = ?", [
    req.user.id,
  ]);

  res.json({ message: "Notifications marked as seen." });
});

module.exports = router;