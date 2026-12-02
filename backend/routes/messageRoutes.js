const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

const MAX_LENGTH = 2000;
const MESSAGE_LIMIT = 500;

// Every route needs a logged-in adopter, staff, or admin.
// The user id and role come from the verified JWT, never from the request.
router.use(verifyToken, requireRole("adopter", "admin", "staff"));

function wrap(handler) {
  return (req, res) =>
    Promise.resolve(handler(req, res)).catch((error) => {
      console.error(error);
      res.status(500).json({ message: "Something went wrong. Please try again." });
    });
}

function parseId(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function isBlank(value) {
  return value === undefined || value === null || value === "";
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function viewerType(user) {
  return user.role === "adopter" ? "adopter" : "staff";
}

function incomingType(user) {
  return user.role === "adopter" ? "staff" : "adopter";
}

// Returns the conversation only if this user is allowed to see it.
// Adopters: only their own. Staff and admins: shared inbox.
async function findConversation(conversationId, user) {
  const params = [conversationId];
  let ownerFilter = "";

  if (user.role === "adopter") {
    ownerFilter = " AND c.adopter_id = ?";
    params.push(user.id);
  }

  const [rows] = await pool.query(
    `SELECT
       c.conversation_id AS id,
       c.adopter_id AS adopterId,
       c.animal_id AS animalId,
       c.application_id AS applicationId,
       c.created_at AS createdAt,
       ad.full_name AS adopterName,
       ad.email AS adopterEmail,
       ad.phone AS adopterPhone,
       an.name AS animalName,
       app.application_status AS applicationStatus
     FROM conversations c
     JOIN adopters ad ON ad.adopter_id = c.adopter_id
     LEFT JOIN animals an ON an.animal_id = c.animal_id
     LEFT JOIN adoption_applications app ON app.application_id = c.application_id
     WHERE c.conversation_id = ?${ownerFilter}`,
    params
  );

  return rows[0] || null;
}

function presentConversation(row, user) {
  const conversation = {
    id: row.id,
    animalId: row.animalId,
    animalName: row.animalName,
    applicationId: row.applicationId,
    applicationStatus: row.applicationStatus,
  };

  // Adopter details are only for staff.
  if (user.role !== "adopter") {
    conversation.adopter = {
      id: row.adopterId,
      name: row.adopterName,
      email: row.adopterEmail,
      phone: row.adopterPhone,
    };
  }

  return conversation;
}

router.get(
  "/unread-count",
  wrap(async (req, res) => {
    const incoming = incomingType(req.user);
    const params = [incoming];
    let ownerFilter = "";

    if (req.user.role === "adopter") {
      ownerFilter = " AND c.adopter_id = ?";
      params.push(req.user.id);
    }

    const [[row]] = await pool.query(
      `SELECT COUNT(*) AS unread
       FROM messages m
       JOIN conversations c ON c.conversation_id = m.conversation_id
       WHERE m.sender_type = ? AND m.read_at IS NULL${ownerFilter}`,
      params
    );

    res.json({ unreadCount: Number(row.unread) });
  })
);

router.get(
  "/conversations",
  wrap(async (req, res) => {
    const incoming = incomingType(req.user);
    const params = [incoming];
    let filter = "WHERE c.last_message_at IS NOT NULL";

    if (req.user.role === "adopter") {
      filter = "WHERE c.adopter_id = ?";
      params.push(req.user.id);
    }

    const [rows] = await pool.query(
      `SELECT
         c.conversation_id AS id,
         c.animal_id AS animalId,
         c.application_id AS applicationId,
         c.last_message_at AS lastMessageAt,
         c.created_at AS createdAt,
         ad.adopter_id AS adopterId,
         ad.full_name AS adopterName,
         an.name AS animalName,
         (SELECT m.body FROM messages m
           WHERE m.conversation_id = c.conversation_id
           ORDER BY m.sent_at DESC, m.message_id DESC LIMIT 1) AS lastMessage,
         (SELECT m.sender_type FROM messages m
           WHERE m.conversation_id = c.conversation_id
           ORDER BY m.sent_at DESC, m.message_id DESC LIMIT 1) AS lastSenderType,
         (SELECT COUNT(*) FROM messages m
           WHERE m.conversation_id = c.conversation_id
             AND m.sender_type = ? AND m.read_at IS NULL) AS unreadCount
       FROM conversations c
       JOIN adopters ad ON ad.adopter_id = c.adopter_id
       LEFT JOIN animals an ON an.animal_id = c.animal_id
       ${filter}
       ORDER BY COALESCE(c.last_message_at, c.created_at) DESC, c.conversation_id DESC`,
      params
    );

    const conversations = rows.map((row) => {
      const item = {
        id: row.id,
        animalId: row.animalId,
        animalName: row.animalName,
        applicationId: row.applicationId,
        lastMessage: row.lastMessage,
        lastSenderType: row.lastSenderType,
        lastMessageAt: row.lastMessageAt || row.createdAt,
        unreadCount: Number(row.unreadCount),
      };

      if (req.user.role !== "adopter") {
        item.adopterName = row.adopterName;
      }

      return item;
    });

    res.json({ conversations });
  })
);

// Adopters start (or reopen) a conversation. Staff reply to existing ones.
router.post(
  "/conversations",
  requireRole("adopter"),
  wrap(async (req, res) => {
    const body = req.body || {};
    let animalId = isBlank(body.animalId) ? null : parseId(body.animalId);
    const applicationId = isBlank(body.applicationId) ? null : parseId(body.applicationId);

    if (
      (!isBlank(body.animalId) && !animalId) ||
      (!isBlank(body.applicationId) && !applicationId)
    ) {
      return res.status(400).json({ message: "Invalid animal or application." });
    }

    if (applicationId) {
      const [rows] = await pool.query(
        "SELECT animal_id FROM adoption_applications WHERE application_id = ? AND adopter_id = ?",
        [applicationId, req.user.id]
      );

      if (!rows[0]) {
        return res.status(404).json({ message: "Application not found." });
      }

      animalId = rows[0].animal_id;
    } else if (animalId) {
      const [rows] = await pool.query("SELECT animal_id FROM animals WHERE animal_id = ?", [
        animalId,
      ]);

      if (!rows[0]) {
        return res.status(404).json({ message: "Animal not found." });
      }
    }

    const contextKey = applicationId
      ? `app-${applicationId}`
      : animalId
        ? `animal-${animalId}`
        : "general";

    await pool.query(
      `INSERT INTO conversations (adopter_id, animal_id, application_id, context_key)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE conversation_id = conversation_id`,
      [req.user.id, animalId, applicationId, contextKey]
    );

    const [rows] = await pool.query(
      "SELECT conversation_id AS id FROM conversations WHERE adopter_id = ? AND context_key = ?",
      [req.user.id, contextKey]
    );

    res.json({ conversationId: rows[0].id });
  })
);

router.get(
  "/conversations/:id/messages",
  wrap(async (req, res) => {
    const conversationId = parseId(req.params.id);

    if (!conversationId) {
      return res.status(400).json({ message: "Invalid conversation." });
    }

    const conversation = await findConversation(conversationId, req.user);

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found." });
    }

    const [messages] = await pool.query(
      `SELECT * FROM (
         SELECT
           m.message_id AS id,
           m.sender_type AS senderType,
           m.body,
           m.sent_at AS sentAt,
           m.read_at AS readAt,
           u.full_name AS senderName
         FROM messages m
         LEFT JOIN users u ON u.user_id = m.sender_staff_id
         WHERE m.conversation_id = ?
         ORDER BY m.sent_at DESC, m.message_id DESC
         LIMIT ?
       ) recent
       ORDER BY recent.sentAt ASC, recent.id ASC`,
      [conversationId, MESSAGE_LIMIT]
    );

    res.json({ conversation: presentConversation(conversation, req.user), messages });
  })
);

router.post(
  "/conversations/:id/messages",
  wrap(async (req, res) => {
    const conversationId = parseId(req.params.id);

    if (!conversationId) {
      return res.status(400).json({ message: "Invalid conversation." });
    }

    const conversation = await findConversation(conversationId, req.user);

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found." });
    }

    const text = cleanText(req.body?.body);

    if (!text) {
      return res.status(400).json({ message: "Please write a message before sending." });
    }

    if (text.length > MAX_LENGTH) {
      return res
        .status(400)
        .json({ message: `Messages must be ${MAX_LENGTH} characters or fewer.` });
    }

    const sender = viewerType(req.user);
    const [result] = await pool.query(
      `INSERT INTO messages (conversation_id, sender_type, sender_adopter_id, sender_staff_id, body)
       VALUES (?, ?, ?, ?, ?)`,
      [
        conversationId,
        sender,
        sender === "adopter" ? req.user.id : null,
        sender === "staff" ? req.user.id : null,
        text,
      ]
    );

    if (sender === "staff") {
      await pool.query(
        `UPDATE conversations
         SET last_message_at = NOW(3), staff_id = COALESCE(staff_id, ?)
         WHERE conversation_id = ?`,
        [req.user.id, conversationId]
      );

      // One unread notification per conversation, not one per message.
      await pool.query(
        `INSERT INTO adopter_notifications (adopter_id, type, message, conversation_id)
         SELECT ?, 'message_received', ?, ?
         FROM DUAL
         WHERE NOT EXISTS (
           SELECT 1 FROM adopter_notifications n
           WHERE n.conversation_id = ?
             AND n.type = 'message_received'
             AND n.created_at > (
               SELECT COALESCE(a.notifications_seen_at, a.created_at)
               FROM adopters a WHERE a.adopter_id = ?
             )
         )`,
        [
          conversation.adopterId,
          "You have a new message from the shelter staff.",
          conversationId,
          conversationId,
          conversation.adopterId,
        ]
      );
    } else {
      await pool.query("UPDATE conversations SET last_message_at = NOW(3) WHERE conversation_id = ?", [
        conversationId,
      ]);

      // Notify staff/admins through the bell. One notification per conversation
      // until staff read it: only the first unread adopter message creates one.
      try {
        const [[{ unread }]] = await pool.query(
          `SELECT COUNT(*) AS unread
           FROM messages
           WHERE conversation_id = ? AND sender_type = 'adopter' AND read_at IS NULL`,
          [conversationId]
        );

        if (Number(unread) === 1) {
          await pool.query(
            `INSERT INTO notifications (type, message, application_id, conversation_id)
             VALUES ('message_received', ?, ?, ?)`,
            [
              `New message from ${conversation.adopterName}.`,
              conversation.applicationId,
              conversationId,
            ]
          );
        }
      } catch (error) {
        // The message is already saved, so don't fail the request over the bell.
        console.error("Could not create staff message notification:", error);
      }
    }

    const [rows] = await pool.query(
      `SELECT
         m.message_id AS id,
         m.sender_type AS senderType,
         m.body,
         m.sent_at AS sentAt,
         m.read_at AS readAt,
         u.full_name AS senderName
       FROM messages m
       LEFT JOIN users u ON u.user_id = m.sender_staff_id
       WHERE m.message_id = ?`,
      [result.insertId]
    );

    res.status(201).json({ message: rows[0] });
  })
);

router.post(
  "/conversations/:id/read",
  wrap(async (req, res) => {
    const conversationId = parseId(req.params.id);

    if (!conversationId) {
      return res.status(400).json({ message: "Invalid conversation." });
    }

    const conversation = await findConversation(conversationId, req.user);

    if (!conversation) {
      return res.status(404).json({ message: "Conversation not found." });
    }

    const [result] = await pool.query(
      `UPDATE messages
       SET read_at = NOW(3)
       WHERE conversation_id = ? AND sender_type = ? AND read_at IS NULL`,
      [conversationId, incomingType(req.user)]
    );

    res.json({ updated: result.affectedRows });
  })
);

module.exports = router;