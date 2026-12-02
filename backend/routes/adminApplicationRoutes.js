const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("admin", "staff"));

const OPEN_STATUSES = ["Submitted", "Under Review"];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NOTES = 1000;
const MIN_REJECT_NOTE = 5;

const PRIMARY_PHOTO = `(SELECT p.photo_path
  FROM animal_photos p
  WHERE p.animal_id = an.animal_id
  ORDER BY p.is_primary DESC, p.photo_id ASC
  LIMIT 1)`;

router.param("id", (req, res, next, value) => {
  if (!/^\d+$/.test(value)) {
    return res.status(404).json({ message: "Application not found." });
  }
  next();
});

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function cleanText(value) {
  return String(value ?? "").trim();
}

function isValidAdoptionDate(value) {
  if (!DATE_PATTERN.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return isRealDate && year >= 1900 && date.getTime() <= Date.now() + 24 * 60 * 60 * 1000;
}

async function lockApplication(connection, id) {
  const [rows] = await connection.query(
    `SELECT
       ap.application_id,
       ap.adopter_id,
       ap.animal_id,
       ap.application_status,
       an.name AS animal_name,
       an.adoption_status AS animal_status
     FROM adoption_applications ap
     JOIN animals an ON an.animal_id = ap.animal_id
     WHERE ap.application_id = ?
     FOR UPDATE`,
    [id]
  );

  if (!rows[0]) throw httpError(404, "Application not found.");
  return rows[0];
}

async function addReview(connection, applicationId, reviewerId, decision, comments) {
  await connection.query(
    "INSERT INTO application_reviews (application_id, reviewer_id, decision, comments) VALUES (?, ?, ?, ?)",
    [applicationId, reviewerId, decision, comments || null]
  );
}

async function notifyAdopter(connection, adopterId, type, message, applicationId) {
  await connection.query(
    "INSERT INTO adopter_notifications (adopter_id, type, message, application_id) VALUES (?, ?, ?, ?)",
    [adopterId, type, message.slice(0, 255), applicationId]
  );
}

async function runTransaction(res, work) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    res.json(result);
  } catch (error) {
    await connection.rollback();
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  } finally {
    connection.release();
  }
}

router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       ap.application_id AS id,
       ap.application_status AS status,
       ap.application_date AS applicationDate,
       ad.full_name AS adopterName,
       ad.email AS adopterEmail,
       an.animal_id AS animalId,
       an.name AS animalName,
       an.species,
       an.breed,
       ${PRIMARY_PHOTO} AS primaryPhoto,
       DATE_FORMAT(adp.adoption_date, '%Y-%m-%d') AS adoptionDate
     FROM adoption_applications ap
     JOIN adopters ad ON ad.adopter_id = ap.adopter_id
     JOIN animals an ON an.animal_id = ap.animal_id
     LEFT JOIN adoptions adp ON adp.application_id = ap.application_id
     ORDER BY ap.application_date DESC, ap.application_id DESC
     LIMIT 500`
  );

  res.json({ applications: rows });
});

router.get("/:id", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       ap.application_id AS id,
       ap.application_status AS status,
       ap.application_date AS applicationDate,
       ap.reason_for_adoption AS reasonForAdoption,
       ap.living_environment AS livingEnvironment,
       ap.experience_with_pets AS experienceWithPets,
       ad.adopter_id AS adopterId,
       ad.full_name AS adopterName,
       ad.email AS adopterEmail,
       ad.phone AS adopterPhone,
       ad.address AS adopterAddress,
       an.animal_id AS animalId,
       an.name AS animalName,
       an.species,
       an.breed,
       an.age,
       an.gender,
       an.adoption_status AS animalStatus,
       ${PRIMARY_PHOTO} AS primaryPhoto
     FROM adoption_applications ap
     JOIN adopters ad ON ad.adopter_id = ap.adopter_id
     JOIN animals an ON an.animal_id = ap.animal_id
     WHERE ap.application_id = ?`,
    [req.params.id]
  );

  const application = rows[0];
  if (!application) {
    return res.status(404).json({ message: "Application not found." });
  }

  const [reviews] = await pool.query(
    `SELECT
       r.review_id AS id,
       r.decision,
       r.comments,
       r.review_date AS reviewDate,
       u.full_name AS reviewerName
     FROM application_reviews r
     LEFT JOIN users u ON u.user_id = r.reviewer_id
     WHERE r.application_id = ?
     ORDER BY r.review_date DESC, r.review_id DESC`,
    [req.params.id]
  );

  const [adoptions] = await pool.query(
    `SELECT
       a.adoption_id AS id,
       DATE_FORMAT(a.adoption_date, '%Y-%m-%d') AS adoptionDate,
       a.notes,
       u.full_name AS processedByName
     FROM adoptions a
     LEFT JOIN users u ON u.user_id = a.processed_by
     WHERE a.application_id = ?`,
    [req.params.id]
  );

  res.json({ application: { ...application, reviews, adoption: adoptions[0] || null } });
});

router.post("/:id/under-review", (req, res) =>
  runTransaction(res, async (connection) => {
    const application = await lockApplication(connection, req.params.id);

    if (application.application_status !== "Submitted") {
      throw httpError(409, "Only newly submitted applications can be moved to review.");
    }

    await connection.query(
      "UPDATE adoption_applications SET application_status = 'Under Review' WHERE application_id = ?",
      [application.application_id]
    );

    await addReview(connection, application.application_id, req.user.id, "Pending", null);

    await notifyAdopter(
      connection,
      application.adopter_id,
      "application_under_review",
      `Your application for ${application.animal_name} is now under review.`,
      application.application_id
    );

    return { message: "Application moved to Under Review." };
  })
);

router.post("/:id/approve", (req, res) =>
  runTransaction(res, async (connection) => {
    const comments = cleanText(req.body?.comments);
    if (comments.length > MAX_NOTES) {
      throw httpError(400, `Notes must be ${MAX_NOTES} characters or fewer.`);
    }

    const application = await lockApplication(connection, req.params.id);

    if (!OPEN_STATUSES.includes(application.application_status)) {
      throw httpError(409, "This application can no longer be approved.");
    }

    if (application.animal_status !== "Available") {
      throw httpError(
        409,
        `${application.animal_name} isn't available right now, so this application can't be approved.`
      );
    }

    await connection.query(
      "UPDATE adoption_applications SET application_status = 'Approved' WHERE application_id = ?",
      [application.application_id]
    );

    await connection.query("UPDATE animals SET adoption_status = 'Pending' WHERE animal_id = ?", [
      application.animal_id,
    ]);

    await addReview(connection, application.application_id, req.user.id, "Approved", comments);

    await notifyAdopter(
      connection,
      application.adopter_id,
      "application_approved",
      `Great news! Your application for ${application.animal_name} was approved. The shelter will contact you about the next steps.`,
      application.application_id
    );

    return { message: "Application approved. The animal is now marked Pending." };
  })
);

router.post("/:id/reject", (req, res) =>
  runTransaction(res, async (connection) => {
    const comments = cleanText(req.body?.comments);

    if (comments.length < MIN_REJECT_NOTE) {
      throw httpError(400, "Please add a short note explaining why.");
    }
    if (comments.length > MAX_NOTES) {
      throw httpError(400, `Notes must be ${MAX_NOTES} characters or fewer.`);
    }

    const application = await lockApplication(connection, req.params.id);
    const status = application.application_status;

    if (!OPEN_STATUSES.includes(status) && status !== "Approved") {
      throw httpError(409, "This application can no longer be rejected.");
    }

    if (status === "Approved") {
      const [adoptions] = await connection.query(
        "SELECT adoption_id FROM adoptions WHERE application_id = ? LIMIT 1",
        [application.application_id]
      );

      if (adoptions[0]) {
        throw httpError(409, "This adoption is already completed, so the application can't be rejected.");
      }
    }

    await connection.query(
      "UPDATE adoption_applications SET application_status = 'Rejected' WHERE application_id = ?",
      [application.application_id]
    );

    if (status === "Approved" && application.animal_status === "Pending") {
      await connection.query("UPDATE animals SET adoption_status = 'Available' WHERE animal_id = ?", [
        application.animal_id,
      ]);
    }

    await addReview(connection, application.application_id, req.user.id, "Rejected", comments);

    await notifyAdopter(
      connection,
      application.adopter_id,
      "application_rejected",
      `Your application for ${application.animal_name} was not approved this time.`,
      application.application_id
    );

    return { message: "Application rejected." };
  })
);

router.post("/:id/complete", (req, res) =>
  runTransaction(res, async (connection) => {
    const adoptionDate = cleanText(req.body?.adoptionDate);
    const notes = cleanText(req.body?.notes);

    if (!isValidAdoptionDate(adoptionDate)) {
      throw httpError(400, "Please choose a valid adoption date that is not in the future.");
    }
    if (notes.length > MAX_NOTES) {
      throw httpError(400, `Notes must be ${MAX_NOTES} characters or fewer.`);
    }

    const application = await lockApplication(connection, req.params.id);

    if (application.application_status !== "Approved") {
      throw httpError(409, "Only approved applications can be completed.");
    }

    if (!["Pending", "Available"].includes(application.animal_status)) {
      throw httpError(
        409,
        `${application.animal_name} is marked ${application.animal_status}, so the adoption can't be completed. Update the animal's status first.`
      );
    }

    const [existing] = await connection.query(
      "SELECT adoption_id FROM adoptions WHERE application_id = ? OR animal_id = ? LIMIT 1",
      [application.application_id, application.animal_id]
    );

    if (existing[0]) {
      throw httpError(409, "An adoption has already been recorded for this animal.");
    }

    await connection.query(
      `INSERT INTO adoptions (application_id, animal_id, adopter_id, processed_by, adoption_date, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        application.application_id,
        application.animal_id,
        application.adopter_id,
        req.user.id,
        adoptionDate,
        notes || null,
      ]
    );

    await connection.query("UPDATE animals SET adoption_status = 'Adopted' WHERE animal_id = ?", [
      application.animal_id,
    ]);

    await notifyAdopter(
      connection,
      application.adopter_id,
      "application_approved",
      `Congratulations! Your adoption of ${application.animal_name} is complete.`,
      application.application_id
    );

    const [others] = await connection.query(
      `SELECT application_id, adopter_id
       FROM adoption_applications
       WHERE animal_id = ? AND application_id <> ? AND application_status IN (?)
       FOR UPDATE`,
      [application.animal_id, application.application_id, OPEN_STATUSES]
    );

    for (const other of others) {
      await connection.query(
        "UPDATE adoption_applications SET application_status = 'Rejected' WHERE application_id = ?",
        [other.application_id]
      );

      await addReview(
        connection,
        other.application_id,
        req.user.id,
        "Rejected",
        "Closed automatically because the animal was adopted."
      );

      await notifyAdopter(
        connection,
        other.adopter_id,
        "application_rejected",
        `Your application for ${application.animal_name} was closed because ${application.animal_name} has been adopted.`,
        other.application_id
      );
    }

    return {
      message:
        others.length > 0
          ? `Adoption completed. ${others.length} other open application(s) were closed.`
          : "Adoption completed.",
    };
  })
);

module.exports = router;