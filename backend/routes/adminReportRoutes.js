const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("admin", "staff"));

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LIST_LIMIT = 500;

const PERIOD_LABELS = {
  today: "Today",
  week: "This Week",
  month: "This Month",
  year: "This Year",
  custom: "Custom Range",
};

const CATEGORY_SQL = `
  CASE
    WHEN mr.record_type LIKE '%vaccin%' THEN 'Vaccination'
    WHEN mr.record_type LIKE '%checkup%' THEN 'Checkup'
    ELSE 'Treatment'
  END`;

function pad(value) {
  return String(value).padStart(2, "0");
}

function toDateString(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isRealDate(value) {
  if (!DATE_PATTERN.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    year >= 1900 &&
    year <= 2100
  );
}

function resolveRange(period, startInput, endInput) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  if (period === "today") {
    return { start: toDateString(now), end: toDateString(now) };
  }

  if (period === "week") {
    const offset = (now.getDay() + 6) % 7; // Monday is the first day
    return {
      start: toDateString(new Date(year, month, day - offset)),
      end: toDateString(new Date(year, month, day - offset + 6)),
    };
  }

  if (period === "month") {
    return {
      start: toDateString(new Date(year, month, 1)),
      end: toDateString(new Date(year, month + 1, 0)),
    };
  }

  if (period === "year") {
    return {
      start: toDateString(new Date(year, 0, 1)),
      end: toDateString(new Date(year, 11, 31)),
    };
  }

  const start = String(startInput || "");
  const end = String(endInput || "");

  if (!isRealDate(start) || !isRealDate(end)) {
    return { error: "Please choose a valid start and end date." };
  }
  if (start > end) {
    return { error: "The start date must be on or before the end date." };
  }

  return { start, end };
}

router.get("/", async (req, res) => {
  const period = String(req.query.period || "month");

  if (!PERIOD_LABELS[period]) {
    return res.status(400).json({ message: "Please choose a valid report period." });
  }

  const range = resolveRange(period, req.query.start, req.query.end);
  if (range.error) {
    return res.status(400).json({ message: range.error });
  }

  const { start, end } = range;
  const between = [start, end];

  try {
    const [
      [adoptionCounts],
      [adoptionList],
      [applicationRows],
      [applicationAll],
      [animalCurrent],
      [animalRegistered],
      [speciesRows],
      [medicalCounts],
      [medicalAll],
      [medicalList],
    ] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*) AS allTime,
           COALESCE(SUM(adoption_date BETWEEN ? AND ?), 0) AS inPeriod
         FROM adoptions`,
        between
      ),
      pool.query(
        `SELECT
           ad.adoption_id AS id,
           an.name AS animalName,
           an.species,
           an.breed,
           a.full_name AS adopterName,
           DATE_FORMAT(ad.adoption_date, '%Y-%m-%d') AS adoptionDate,
           u.full_name AS processedBy
         FROM adoptions ad
         JOIN animals an ON an.animal_id = ad.animal_id
         JOIN adopters a ON a.adopter_id = ad.adopter_id
         LEFT JOIN users u ON u.user_id = ad.processed_by
         WHERE ad.adoption_date BETWEEN ? AND ?
         ORDER BY ad.adoption_date DESC, ad.adoption_id DESC
         LIMIT ${LIST_LIMIT}`,
        between
      ),
      pool.query(
        `SELECT application_status AS status, COUNT(*) AS total
         FROM adoption_applications
         WHERE DATE(application_date) BETWEEN ? AND ?
         GROUP BY application_status`,
        between
      ),
      pool.query("SELECT COUNT(*) AS total FROM adoption_applications"),
      pool.query(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(adoption_status = 'Available'), 0) AS available,
           COALESCE(SUM(adoption_status = 'Pending'), 0) AS pending,
           COALESCE(SUM(adoption_status = 'Adopted'), 0) AS adopted,
           COALESCE(SUM(adoption_status = 'Unavailable'), 0) AS unavailable
         FROM animals`
      ),
      pool.query(
        "SELECT COUNT(*) AS total FROM animals WHERE DATE(created_at) BETWEEN ? AND ?",
        between
      ),
      pool.query(
        `SELECT
           species,
           COUNT(*) AS total,
           COALESCE(SUM(adoption_status = 'Available'), 0) AS available
         FROM animals
         GROUP BY species
         ORDER BY total DESC, species ASC`
      ),
      pool.query(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(record_type LIKE '%vaccin%'), 0) AS vaccinations,
           COALESCE(SUM(record_type NOT LIKE '%vaccin%' AND record_type LIKE '%checkup%'), 0) AS checkups
         FROM medical_records
         WHERE treatment_date BETWEEN ? AND ?`,
        between
      ),
      pool.query("SELECT COUNT(*) AS total FROM medical_records"),
      pool.query(
        `SELECT
           mr.medical_record_id AS id,
           an.name AS animalName,
           mr.record_type AS recordType,
           ${CATEGORY_SQL} AS category,
           mr.description,
           DATE_FORMAT(mr.treatment_date, '%Y-%m-%d') AS treatmentDate,
           DATE_FORMAT(mr.next_checkup, '%Y-%m-%d') AS nextCheckup,
           u.full_name AS recordedBy
         FROM medical_records mr
         JOIN animals an ON an.animal_id = mr.animal_id
         LEFT JOIN users u ON u.user_id = mr.recorded_by
         WHERE mr.treatment_date BETWEEN ? AND ?
         ORDER BY mr.treatment_date DESC, mr.medical_record_id DESC
         LIMIT ${LIST_LIMIT}`,
        between
      ),
    ]);

    const byStatus = {};
    applicationRows.forEach((row) => {
      byStatus[row.status] = Number(row.total);
    });

    const applicationTotal = Object.values(byStatus).reduce((sum, value) => sum + value, 0);

    const medicalTotal = Number(medicalCounts[0].total);
    const vaccinations = Number(medicalCounts[0].vaccinations);
    const checkups = Number(medicalCounts[0].checkups);

    res.json({
      period: { key: period, label: PERIOD_LABELS[period], start, end },
      generatedAt: new Date().toISOString(),
      adoptions: {
        allTime: Number(adoptionCounts[0].allTime),
        inPeriod: Number(adoptionCounts[0].inPeriod),
        list: adoptionList,
      },
      applications: {
        total: applicationTotal,
        allTime: Number(applicationAll[0].total),
        submitted: byStatus["Submitted"] || 0,
        underReview: byStatus["Under Review"] || 0,
        approved: byStatus["Approved"] || 0,
        rejected: byStatus["Rejected"] || 0,
        withdrawn: byStatus["Withdrawn"] || 0,
      },
      inventory: {
        current: {
          total: Number(animalCurrent[0].total),
          available: Number(animalCurrent[0].available),
          pending: Number(animalCurrent[0].pending),
          adopted: Number(animalCurrent[0].adopted),
          unavailable: Number(animalCurrent[0].unavailable),
        },
        registeredInPeriod: Number(animalRegistered[0].total),
        bySpecies: speciesRows.map((row) => ({
          species: row.species,
          total: Number(row.total),
          available: Number(row.available),
        })),
      },
      medical: {
        total: medicalTotal,
        allTime: Number(medicalAll[0].total),
        vaccinations,
        checkups,
        treatments: medicalTotal - vaccinations - checkups,
        records: medicalList,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Unable to generate the report. Please try again." });
  }
});

module.exports = router;