const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("admin", "staff"));

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const RECORD_SELECT = `
  SELECT
    mr.medical_record_id AS id,
    mr.animal_id AS animalId,
    an.name AS animalName,
    an.species,
    mr.record_type AS recordType,
    mr.description,
    DATE_FORMAT(mr.treatment_date, '%Y-%m-%d') AS treatmentDate,
    DATE_FORMAT(mr.next_checkup, '%Y-%m-%d') AS nextCheckup,
    mr.created_at AS createdAt,
    u.full_name AS recordedByName
  FROM medical_records mr
  JOIN animals an ON an.animal_id = mr.animal_id
  LEFT JOIN users u ON u.user_id = mr.recorded_by`;

const PRIMARY_PHOTO_SELECT = `
  SELECT animal_id, photo_path
  FROM (
    SELECT
      animal_id,
      photo_path,
      ROW_NUMBER() OVER (
        PARTITION BY animal_id
        ORDER BY is_primary DESC, photo_id ASC
      ) AS photoRank
    FROM animal_photos
  ) rankedPhotos
  WHERE photoRank = 1
`;

const LATEST_CHECKUP_SELECT = `
  SELECT
    medical_record_id,
    animal_id,
    next_checkup
  FROM (
    SELECT
      medical_record_id,
      animal_id,
      next_checkup,
      ROW_NUMBER() OVER (
        PARTITION BY animal_id
        ORDER BY treatment_date DESC, medical_record_id DESC
      ) AS recordRank
    FROM medical_records
    WHERE next_checkup IS NOT NULL
  ) rankedRecords
  WHERE recordRank = 1
`;

router.param("id", (req, res, next, value) => {
  if (!/^\d+$/.test(value)) {
    return res.status(404).json({ message: "Record not found." });
  }
  next();
});

function parseDate(value) {
  if (!DATE_PATTERN.test(value)) return null;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return isRealDate && year >= 1900 && year <= 2100 ? date : null;
}

function readRecordBody(body = {}) {
  const text = (value) => String(value ?? "").trim();

  const data = {
    animalId: Number(body.animalId),
    recordType: text(body.recordType),
    description: text(body.description),
    treatmentDate: text(body.treatmentDate),
    nextCheckup: text(body.nextCheckup),
  };

  const treatment = parseDate(data.treatmentDate);
  const next = data.nextCheckup ? parseDate(data.nextCheckup) : null;

  let error = null;

  if (!Number.isInteger(data.animalId) || data.animalId < 1) {
    error = "Please choose an animal.";
  } else if (!data.recordType || data.recordType.length > 100) {
    error = "Please enter the record type (up to 100 characters).";
  } else if (data.description.length > 2000) {
    error = "Description must be 2000 characters or fewer.";
  } else if (!treatment || treatment.getTime() > Date.now() + DAY_MS) {
    error = "Please enter a valid treatment date that is not in the future.";
  } else if (data.nextCheckup && !next) {
    error = "Please enter a valid next checkup date.";
  } else if (next && next.getTime() < treatment.getTime()) {
    error = "The next checkup must be on or after the treatment date.";
  }

  return { data, error };
}

async function animalExists(animalId) {
  const [rows] = await pool.query(
    "SELECT animal_id FROM animals WHERE animal_id = ?",
    [animalId]
  );

  return Boolean(rows[0]);
}

router.get("/checkups", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       a.animal_id AS animalId,
       a.name AS animalName,
       a.species,
       a.adoption_status AS animalStatus,
       mr.medical_record_id AS recordId,
       DATE_FORMAT(mr.next_checkup, '%Y-%m-%d') AS dueDate,
       DATEDIFF(mr.next_checkup, CURDATE()) AS daysUntil,
       photos.photo_path AS primaryPhoto
     FROM animals a
     JOIN (${LATEST_CHECKUP_SELECT}) mr
       ON mr.animal_id = a.animal_id
     LEFT JOIN (${PRIMARY_PHOTO_SELECT}) photos
       ON photos.animal_id = a.animal_id
     WHERE a.adoption_status <> 'Adopted'
     ORDER BY mr.next_checkup ASC, a.name ASC`
  );

  res.json({
    checkups: rows.map((row) => ({
      ...row,
      daysUntil: Number(row.daysUntil),
    })),
  });
});

router.get("/", async (req, res) => {
  const [records] = await pool.query(
    `${RECORD_SELECT}
     ORDER BY mr.treatment_date DESC, mr.medical_record_id DESC
     LIMIT 1000`
  );

  res.json({ records });
});

router.get("/:id", async (req, res) => {
  const [rows] = await pool.query(
    `${RECORD_SELECT} WHERE mr.medical_record_id = ?`,
    [req.params.id]
  );

  if (!rows[0]) {
    return res.status(404).json({ message: "Record not found." });
  }

  res.json({ record: rows[0] });
});

router.post("/", async (req, res) => {
  const { data, error } = readRecordBody(req.body);

  if (error) {
    return res.status(400).json({ message: error });
  }

  if (!(await animalExists(data.animalId))) {
    return res.status(400).json({ message: "That animal doesn't exist." });
  }

  const [result] = await pool.query(
    `INSERT INTO medical_records
       (animal_id, recorded_by, record_type, description, treatment_date, next_checkup)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.animalId,
      req.user.id,
      data.recordType,
      data.description || null,
      data.treatmentDate,
      data.nextCheckup || null,
    ]
  );

  res.status(201).json({
    id: result.insertId,
    message: "Medical record added.",
  });
});

router.put("/:id", async (req, res) => {
  const { data, error } = readRecordBody(req.body);

  if (error) {
    return res.status(400).json({ message: error });
  }

  const [existing] = await pool.query(
    "SELECT medical_record_id FROM medical_records WHERE medical_record_id = ?",
    [req.params.id]
  );

  if (!existing[0]) {
    return res.status(404).json({ message: "Record not found." });
  }

  if (!(await animalExists(data.animalId))) {
    return res.status(400).json({ message: "That animal doesn't exist." });
  }

  await pool.query(
    `UPDATE medical_records
     SET animal_id = ?, record_type = ?, description = ?, treatment_date = ?, next_checkup = ?
     WHERE medical_record_id = ?`,
    [
      data.animalId,
      data.recordType,
      data.description || null,
      data.treatmentDate,
      data.nextCheckup || null,
      req.params.id,
    ]
  );

  res.json({ message: "Medical record updated." });
});

router.delete("/:id", async (req, res) => {
  const [result] = await pool.query(
    "DELETE FROM medical_records WHERE medical_record_id = ?",
    [req.params.id]
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: "Record not found." });
  }

  res.json({ message: "Medical record deleted." });
});

module.exports = router;