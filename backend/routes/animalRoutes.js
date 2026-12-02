const express = require("express");
const pool = require("../config/db");

const router = express.Router();

const PUBLIC_STATUSES = ["Available", "Pending"];

router.param("id", (req, res, next, value) => {
  if (!/^\d+$/.test(value)) {
    return res.status(404).json({ message: "Animal not found." });
  }
  next();
});

router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       a.animal_id AS id,
       a.name,
       a.species,
       a.breed,
       a.age,
       a.gender,
       a.adoption_status AS adoptionStatus,
       (SELECT p.photo_path
          FROM animal_photos p
          WHERE p.animal_id = a.animal_id
          ORDER BY p.is_primary DESC, p.photo_id ASC
          LIMIT 1) AS primaryPhoto
     FROM animals a
     WHERE a.adoption_status IN (?)
     ORDER BY a.adoption_status = 'Available' DESC, a.created_at DESC, a.animal_id DESC`,
    [PUBLIC_STATUSES]
  );

  res.json({ animals: rows });
});

router.get("/:id", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       a.animal_id AS id,
       a.name,
       a.species,
       a.breed,
       a.age,
       a.gender,
       a.personality,
       a.health_status AS healthStatus,
       a.description,
       DATE_FORMAT(a.date_rescued, '%Y-%m-%d') AS dateRescued,
       a.adoption_status AS adoptionStatus
     FROM animals a
     WHERE a.animal_id = ? AND a.adoption_status IN (?)`,
    [req.params.id, PUBLIC_STATUSES]
  );

  const animal = rows[0];
  if (!animal) {
    return res.status(404).json({ message: "Animal not found." });
  }

  const [photos] = await pool.query(
    `SELECT photo_id AS id, photo_path AS path, is_primary AS isPrimary
     FROM animal_photos
     WHERE animal_id = ?
     ORDER BY is_primary DESC, photo_id ASC`,
    [animal.id]
  );

  res.json({
    animal: {
      ...animal,
      photos: photos.map((photo) => ({ ...photo, isPrimary: Boolean(photo.isPrimary) })),
    },
  });
});

module.exports = router;