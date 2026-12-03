const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("adopter"));

const MIN_LENGTH = 10;
const MAX_LENGTH = 2000;
const WITHDRAWABLE = ["Submitted", "Under Review"];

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

function readAnswer(value, emptyMessage) {
  const text = String(value ?? "").trim();

  if (!text) return { error: emptyMessage };
  if (text.length < MIN_LENGTH) {
    return { error: `Please write at least ${MIN_LENGTH} characters in each answer.` };
  }
  if (text.length > MAX_LENGTH) {
    return { error: `Please keep each answer under ${MAX_LENGTH} characters.` };
  }

  return { text };
}

async function addNotification(connection, type, message, applicationId) {
  await connection.query(
    "INSERT INTO notifications (type, message, application_id) VALUES (?, ?, ?)",
    [type, message.slice(0, 255), applicationId]
  );
}

router.post("/", async (req, res) => {
  const { animalId, reasonForAdoption, livingEnvironment, experienceWithPets } = req.body || {};

  const id = Number(animalId);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Please choose an animal to apply for." });
  }

  const reason = readAnswer(reasonForAdoption, "Please tell us why you want to adopt.");
  const living = readAnswer(livingEnvironment, "Please describe your living environment.");
  const experience = readAnswer(experienceWithPets, "Please tell us about your experience with pets.");

  const firstError = reason.error || living.error || experience.error;
  if (firstError) {
    return res.status(400).json({ message: firstError });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [animals] = await connection.query(
      "SELECT animal_id, name, adoption_status FROM animals WHERE animal_id = ? FOR UPDATE",
      [id]
    );
    const animal = animals[0];

    if (!animal) throw httpError(404, "Animal not found.");

    if (animal.adoption_status !== "Available") {
      throw httpError(409, "This animal isn't accepting applications right now.");
    }

    const [existing] = await connection.query(
      `SELECT application_id FROM adoption_applications
       WHERE adopter_id = ? AND animal_id = ? AND application_status <> 'Withdrawn'
       LIMIT 1`,
      [req.user.id, id]
    );

    if (existing[0]) {
      throw httpError(409, `You already have an application for ${animal.name}.`);
    }

    const [result] = await connection.query(
      `INSERT INTO adoption_applications
         (adopter_id, animal_id, reason_for_adoption, living_environment, experience_with_pets)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, id, reason.text, living.text, experience.text]
    );

    const [adopters] = await connection.query(
      "SELECT full_name FROM adopters WHERE adopter_id = ?",
      [req.user.id]
    );
    const adopterName = adopters[0] ? adopters[0].full_name : "An adopter";

    await addNotification(
      connection,
      "application_submitted",
      `${adopterName} applied to adopt ${animal.name}.`,
      result.insertId
    );

    await connection.commit();

    res.status(201).json({ id: result.insertId, message: "Application submitted." });
  } catch (error) {
    await connection.rollback();
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  } finally {
    connection.release();
  }
});

router.get("/mine", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       ap.application_id AS id,
       ap.animal_id AS animalId,
       ap.application_status AS status,
       ap.application_date AS applicationDate,
       ap.reason_for_adoption AS reasonForAdoption,
       ap.living_environment AS livingEnvironment,
       ap.experience_with_pets AS experienceWithPets,
       ad.full_name AS adopterName,
       a.name AS animalName,
       a.species,
       a.breed,
       a.adoption_status AS animalStatus,
       adp.adoption_id AS adoptionId,
       DATE_FORMAT(adp.adoption_date, '%Y-%m-%d') AS adoptionDate,
       (SELECT p.photo_path
          FROM animal_photos p
          WHERE p.animal_id = a.animal_id
          ORDER BY p.is_primary DESC, p.photo_id ASC
          LIMIT 1) AS primaryPhoto
     FROM adoption_applications ap
     JOIN adopters ad ON ad.adopter_id = ap.adopter_id
     JOIN animals a ON a.animal_id = ap.animal_id
     LEFT JOIN adoptions adp ON adp.application_id = ap.application_id
     WHERE ap.adopter_id = ?
     ORDER BY ap.application_date DESC, ap.application_id DESC`,
    [req.user.id]
  );

  res.json({ applications: rows });
});

router.patch("/:id/withdraw", async (req, res) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT application_id, application_status
       FROM adoption_applications
       WHERE application_id = ? AND adopter_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );
    const application = rows[0];

    if (!application) throw httpError(404, "Application not found.");

    if (!WITHDRAWABLE.includes(application.application_status)) {
      throw httpError(
        409,
        "This application can no longer be withdrawn. Please contact the shelter."
      );
    }

    await connection.query(
      "UPDATE adoption_applications SET application_status = 'Withdrawn' WHERE application_id = ?",
      [application.application_id]
    );

    const [details] = await connection.query(
      `SELECT ad.full_name AS adopterName, an.name AS animalName
       FROM adoption_applications ap
       JOIN adopters ad ON ad.adopter_id = ap.adopter_id
       JOIN animals an ON an.animal_id = ap.animal_id
       WHERE ap.application_id = ?`,
      [application.application_id]
    );
    const info = details[0] || { adopterName: "An adopter", animalName: "an animal" };

    await addNotification(
      connection,
      "application_withdrawn",
      `${info.adopterName} withdrew their application for ${info.animalName}.`,
      application.application_id
    );

    await connection.commit();

    res.json({ message: "Application withdrawn." });
  } catch (error) {
    await connection.rollback();
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    throw error;
  } finally {
    connection.release();
  }
});

module.exports = router;