const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("adopter"));

const RECENT_COUNT = 4;

router.get("/", async (req, res) => {
  const adopterId = req.user.id;

  const [[counts]] = await pool.query(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(application_status IN ('Submitted', 'Under Review')), 0) AS inProgress
     FROM adoption_applications
     WHERE adopter_id = ?`,
    [adopterId]
  );

  const [[awaiting]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM adoption_applications ap
     LEFT JOIN adoptions adp ON adp.application_id = ap.application_id
     WHERE ap.adopter_id = ?
       AND ap.application_status = 'Approved'
       AND adp.adoption_id IS NULL`,
    [adopterId]
  );

  const [[adopted]] = await pool.query(
    "SELECT COUNT(*) AS total FROM adoptions WHERE adopter_id = ?",
    [adopterId]
  );

  const [recent] = await pool.query(
    `SELECT
       ap.application_id AS id,
       ap.application_status AS status,
       ap.application_date AS applicationDate,
       an.animal_id AS animalId,
       an.name AS animalName,
       an.species,
       (adp.adoption_id IS NOT NULL) AS adopted,
       (SELECT p.photo_path
          FROM animal_photos p
          WHERE p.animal_id = an.animal_id
          ORDER BY p.is_primary DESC, p.photo_id ASC
          LIMIT 1) AS primaryPhoto
     FROM adoption_applications ap
     JOIN animals an ON an.animal_id = ap.animal_id
     LEFT JOIN adoptions adp ON adp.application_id = ap.application_id
     WHERE ap.adopter_id = ?
     ORDER BY ap.application_date DESC, ap.application_id DESC
     LIMIT ${RECENT_COUNT}`,
    [adopterId]
  );

  res.json({
    stats: {
      total: Number(counts.total),
      inProgress: Number(counts.inProgress),
      awaitingAdoption: Number(awaiting.total),
      adopted: Number(adopted.total),
    },
    recentApplications: recent.map((row) => ({ ...row, adopted: Boolean(row.adopted) })),
  });
});

module.exports = router;