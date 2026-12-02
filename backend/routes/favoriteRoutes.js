const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("adopter"));

const PUBLIC_STATUSES = ["Available", "Pending"];

router.param("animalId", (req, res, next, value) => {
  if (!/^\d+$/.test(value) || Number(value) < 1) {
    return res.status(400).json({ message: "Invalid animal ID." });
  }
  next();
});

router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       f.favorite_id AS favoriteId,
       f.created_at AS favoritedAt,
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
     FROM favorites f
     JOIN animals a ON a.animal_id = f.animal_id
     WHERE f.adopter_id = ?
     ORDER BY f.created_at DESC, f.favorite_id DESC`,
    [req.user.id]
  );

  res.json({ favorites: rows });
});

router.get("/ids", async (req, res) => {
  const [rows] = await pool.query(
    "SELECT animal_id AS animalId FROM favorites WHERE adopter_id = ?",
    [req.user.id]
  );

  res.json({ animalIds: rows.map((row) => row.animalId) });
});

router.post("/:animalId", async (req, res) => {
  const animalId = Number(req.params.animalId);

  const [animals] = await pool.query(
    "SELECT animal_id, adoption_status FROM animals WHERE animal_id = ?",
    [animalId]
  );
  const animal = animals[0];

  if (!animal || !PUBLIC_STATUSES.includes(animal.adoption_status)) {
    return res.status(404).json({ message: "Animal not found." });
  }

  try {
    await pool.query(
      "INSERT INTO favorites (adopter_id, animal_id) VALUES (?, ?)",
      [req.user.id, animalId]
    );
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "This animal is already in your favorites." });
    }
    throw error;
  }

  res.status(201).json({ message: "Added to favorites.", animalId });
});

router.delete("/:animalId", async (req, res) => {
  const animalId = Number(req.params.animalId);

  const [result] = await pool.query(
    "DELETE FROM favorites WHERE adopter_id = ? AND animal_id = ?",
    [req.user.id, animalId]
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ message: "This animal is not in your favorites." });
  }

  res.json({ message: "Removed from favorites.", animalId });
});

module.exports = router;