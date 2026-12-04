const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("admin", "staff"));

const SOON_DAYS = 14;
const PREVIEW_COUNT = 5;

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

async function one(sql) {
  const [rows] = await pool.query(sql);
  return rows[0];
}

async function many(sql) {
  const [rows] = await pool.query(sql);
  return rows;
}

router.get("/", async (req, res) => {
  const [
    animals,
    applications,
    pickup,
    adopters,
    adoptedThisMonth,
    recentApplications,
    checkups,
  ] = await Promise.all([
    one(`SELECT
           COUNT(*) AS total,
           COALESCE(SUM(adoption_status = 'Available'), 0) AS available,
           COALESCE(SUM(adoption_status = 'Pending'), 0) AS pending,
           COALESCE(SUM(adoption_status = 'Adopted'), 0) AS adopted,
           COALESCE(SUM(adoption_status = 'Unavailable'), 0) AS unavailable
         FROM animals`),

    one(`SELECT
           COALESCE(SUM(application_status = 'Submitted'), 0) AS submitted,
           COALESCE(SUM(application_status = 'Under Review'), 0) AS underReview
         FROM adoption_applications`),

    one(`SELECT COUNT(*) AS total
         FROM adoption_applications ap
         LEFT JOIN adoptions adp
           ON adp.application_id = ap.application_id
         WHERE ap.application_status = 'Approved'
           AND adp.adoption_id IS NULL`),

    one("SELECT COUNT(*) AS total FROM adopters"),

    one(`SELECT COUNT(*) AS total
         FROM adoptions
         WHERE adoption_date >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`),

    many(`SELECT
            ap.application_id AS id,
            ap.application_status AS status,
            ap.application_date AS applicationDate,
            ad.full_name AS adopterName,
            an.animal_id AS animalId,
            an.name AS animalName,
            (adp.adoption_id IS NOT NULL) AS adopted,
            photos.photo_path AS primaryPhoto
          FROM adoption_applications ap
          JOIN adopters ad
            ON ad.adopter_id = ap.adopter_id
          JOIN animals an
            ON an.animal_id = ap.animal_id
          LEFT JOIN adoptions adp
            ON adp.application_id = ap.application_id
          LEFT JOIN (${PRIMARY_PHOTO_SELECT}) photos
            ON photos.animal_id = an.animal_id
          ORDER BY ap.application_date DESC, ap.application_id DESC
          LIMIT ${PREVIEW_COUNT}`),

    many(`SELECT
            a.animal_id AS animalId,
            a.name AS animalName,
            DATE_FORMAT(mr.next_checkup, '%Y-%m-%d') AS dueDate,
            DATEDIFF(mr.next_checkup, CURDATE()) AS daysUntil,
            photos.photo_path AS primaryPhoto
          FROM animals a
          JOIN (${LATEST_CHECKUP_SELECT}) mr
            ON mr.animal_id = a.animal_id
          LEFT JOIN (${PRIMARY_PHOTO_SELECT}) photos
            ON photos.animal_id = a.animal_id
          WHERE a.adoption_status <> 'Adopted'
          ORDER BY mr.next_checkup ASC, a.name ASC`),
  ]);

  const checkupList = checkups.map((row) => ({
    ...row,
    daysUntil: Number(row.daysUntil),
  }));

  res.json({
    stats: {
      animals: {
        total: Number(animals.total),
        available: Number(animals.available),
        pending: Number(animals.pending),
        adopted: Number(animals.adopted),
        unavailable: Number(animals.unavailable),
      },
      applications: {
        submitted: Number(applications.submitted),
        underReview: Number(applications.underReview),
        awaitingPickup: Number(pickup.total),
      },
      checkups: {
        overdue: checkupList.filter((item) => item.daysUntil < 0).length,
        dueSoon: checkupList.filter(
          (item) => item.daysUntil >= 0 && item.daysUntil <= SOON_DAYS
        ).length,
      },
      adopters: Number(adopters.total),
      adoptedThisMonth: Number(adoptedThisMonth.total),
    },
    recentApplications: recentApplications.map((row) => ({
      ...row,
      adopted: Boolean(row.adopted),
    })),
    upcomingCheckups: checkupList.slice(0, PREVIEW_COUNT),
  });
});

module.exports = router;