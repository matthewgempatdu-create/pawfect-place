const express = require("express");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");
const {
  uploadPhotos,
  uploadFilesToCloudinary,
  removeFiles,
  removeStoredPhoto,
} = require("../middleware/uploadMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("admin", "staff"));

const GENDERS = ["Male", "Female", "Unknown"];
const STATUSES = ["Available", "Pending", "Adopted", "Unavailable"];
const MAX_PHOTOS_PER_ANIMAL = 8;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const ANIMAL_COLUMNS = `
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
  a.adoption_status AS adoptionStatus,
  a.created_at AS createdAt`;

router.param("id", (req, res, next, value) => {
  if (!/^\d+$/.test(value)) {
    return res.status(404).json({ message: "Animal not found." });
  }
  next();
});

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function isValidRescueDate(value) {
  if (!DATE_PATTERN.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return (
    isRealDate &&
    year >= 1900 &&
    date.getTime() <= Date.now() + 24 * 60 * 60 * 1000
  );
}

function readAnimalBody(body = {}) {
  const text = (value) => String(value ?? "").trim();

  const data = {
    name: text(body.name),
    species: text(body.species),
    breed: text(body.breed),
    age: text(body.age),
    gender: text(body.gender) || "Unknown",
    personality: text(body.personality),
    healthStatus: text(body.healthStatus),
    description: text(body.description),
    dateRescued: text(body.dateRescued),
    adoptionStatus: text(body.adoptionStatus) || "Available",
  };

  let error = null;

  if (!data.name || data.name.length > 100) {
    error = "Please enter the animal's name (up to 100 characters).";
  } else if (!data.species || data.species.length > 50) {
    error = "Please choose the species.";
  } else if (data.breed.length > 100) {
    error = "Breed must be 100 characters or fewer.";
  } else if (data.age.length > 50) {
    error = "Age must be 50 characters or fewer.";
  } else if (!GENDERS.includes(data.gender)) {
    error = "Please choose a valid gender.";
  } else if (data.healthStatus.length > 100) {
    error = "Health status must be 100 characters or fewer.";
  } else if (
    data.personality.length > 2000 ||
    data.description.length > 2000
  ) {
    error = "Personality and description must be 2000 characters or fewer.";
  } else if (!STATUSES.includes(data.adoptionStatus)) {
    error = "Please choose a valid adoption status.";
  } else if (data.dateRescued && !isValidRescueDate(data.dateRescued)) {
    error = "Please enter a valid rescue date that is not in the future.";
  }

  return { data, error };
}

function animalValues(data) {
  return [
    data.name,
    data.species,
    data.breed || null,
    data.age || null,
    data.gender,
    data.personality || null,
    data.healthStatus || null,
    data.description || null,
    data.dateRescued || null,
    data.adoptionStatus,
  ];
}

function readRemoveIds(value) {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.map(Number).filter(Number.isInteger)
      : [];
  } catch (error) {
    return [];
  }
}

function choosePrimary(choice, keptPhotos, newIds) {
  const match = /^(new|existing):(\d+)$/.exec(String(choice || ""));

  if (match) {
    const value = Number(match[2]);

    if (match[1] === "new" && newIds[value] !== undefined) {
      return newIds[value];
    }

    if (
      match[1] === "existing" &&
      keptPhotos.some((photo) => photo.photo_id === value)
    ) {
      return value;
    }
  }

  const keptPrimary = keptPhotos.find((photo) => photo.is_primary);

  if (keptPrimary) return keptPrimary.photo_id;

  return keptPhotos.length > 0
    ? keptPhotos[0].photo_id
    : newIds[0];
}

async function applyPhotoChanges(connection, animalId, files, body = {}) {
  const [existing] = await connection.query(
    `SELECT photo_id, photo_path, is_primary
     FROM animal_photos
     WHERE animal_id = ?
     ORDER BY photo_id ASC`,
    [animalId]
  );

  const removeIds = readRemoveIds(body.removePhotoIds);

  const removed = existing.filter((photo) =>
    removeIds.includes(photo.photo_id)
  );

  const kept = existing.filter(
    (photo) => !removeIds.includes(photo.photo_id)
  );

  if (kept.length + files.length > MAX_PHOTOS_PER_ANIMAL) {
    throw httpError(
      400,
      `An animal can have up to ${MAX_PHOTOS_PER_ANIMAL} photos.`
    );
  }

  if (removed.length > 0) {
    await connection.query(
      "DELETE FROM animal_photos WHERE animal_id = ? AND photo_id IN (?)",
      [animalId, removed.map((photo) => photo.photo_id)]
    );
  }

  const newIds = [];

  for (const file of files) {
    const [result] = await connection.query(
      `INSERT INTO animal_photos
         (animal_id, photo_path, is_primary)
       VALUES (?, ?, FALSE)`,
      [animalId, file.cloudinaryUrl]
    );

    newIds.push(result.insertId);
  }

  if (kept.length + newIds.length > 0) {
    const primaryId = choosePrimary(body.primaryPhoto, kept, newIds);

    await connection.query(
      "UPDATE animal_photos SET is_primary = (photo_id = ?) WHERE animal_id = ?",
      [primaryId, animalId]
    );
  }

  return removed.map((photo) => photo.photo_path);
}

async function findAnimal(id) {
  const [rows] = await pool.query(
    `SELECT ${ANIMAL_COLUMNS}
     FROM animals a
     WHERE a.animal_id = ?`,
    [id]
  );

  return rows[0] || null;
}

async function findPhotos(animalId) {
  const [rows] = await pool.query(
    `SELECT photo_id AS id,
            photo_path AS path,
            is_primary AS isPrimary
     FROM animal_photos
     WHERE animal_id = ?
     ORDER BY is_primary DESC, photo_id ASC`,
    [animalId]
  );

  return rows.map((photo) => ({
    ...photo,
    isPrimary: Boolean(photo.isPrimary),
  }));
}

router.get("/", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT ${ANIMAL_COLUMNS},
       (SELECT p.photo_path
          FROM animal_photos p
          WHERE p.animal_id = a.animal_id
          ORDER BY p.is_primary DESC, p.photo_id ASC
          LIMIT 1) AS primaryPhoto
     FROM animals a
     ORDER BY a.created_at DESC, a.animal_id DESC`
  );

  res.json({ animals: rows });
});

router.get("/:id", async (req, res) => {
  const animal = await findAnimal(req.params.id);

  if (!animal) {
    return res.status(404).json({ message: "Animal not found." });
  }

  const photos = await findPhotos(req.params.id);

  res.json({
    animal: {
      ...animal,
      photos,
    },
  });
});

router.post("/", uploadPhotos, async (req, res) => {
  const files = req.files || [];
  const connection = await pool.getConnection();

  try {
    const { data, error } = readAnimalBody(req.body);

    if (error) throw httpError(400, error);

    await connection.beginTransaction();

    await uploadFilesToCloudinary(files);

    const [result] = await connection.query(
      `INSERT INTO animals
         (name, species, breed, age, gender, personality,
          health_status, description, date_rescued, adoption_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      animalValues(data)
    );

    await applyPhotoChanges(connection, result.insertId, files, req.body);

    await connection.commit();

    res.status(201).json({
      id: result.insertId,
      message: "Animal added.",
    });
  } catch (error) {
    await connection.rollback();
    await removeFiles(files);

    if (error.status) {
      return res.status(error.status).json({
        message: error.message,
      });
    }

    throw error;
  } finally {
    connection.release();
  }
});

router.put("/:id", uploadPhotos, async (req, res) => {
  const files = req.files || [];
  const connection = await pool.getConnection();

  try {
    const animal = await findAnimal(req.params.id);

    if (!animal) throw httpError(404, "Animal not found.");

    const { data, error } = readAnimalBody(req.body);

    if (error) throw httpError(400, error);

    await connection.beginTransaction();

    await uploadFilesToCloudinary(files);

    await connection.query(
      `UPDATE animals
       SET name = ?, species = ?, breed = ?, age = ?, gender = ?,
           personality = ?, health_status = ?, description = ?,
           date_rescued = ?, adoption_status = ?
       WHERE animal_id = ?`,
      [...animalValues(data), req.params.id]
    );

    const removedPaths = await applyPhotoChanges(
      connection,
      req.params.id,
      files,
      req.body
    );

    await connection.commit();

    removedPaths.forEach((photoPath) => removeStoredPhoto(photoPath));

    res.json({ message: "Changes saved." });
  } catch (error) {
    await connection.rollback();
    await removeFiles(files);

    if (error.status) {
      return res.status(error.status).json({
        message: error.message,
      });
    }

    throw error;
  } finally {
    connection.release();
  }
});

router.delete("/:id", async (req, res) => {
  const animal = await findAnimal(req.params.id);

  if (!animal) {
    return res.status(404).json({ message: "Animal not found." });
  }

  const [photos] = await pool.query(
    "SELECT photo_path FROM animal_photos WHERE animal_id = ?",
    [req.params.id]
  );

  try {
    await pool.query(
      "DELETE FROM animals WHERE animal_id = ?",
      [req.params.id]
    );
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        message:
          "This animal already has applications, adoptions, or medical records, so it can't be deleted. Set its status to Unavailable instead.",
      });
    }

    throw error;
  }

  photos.forEach((photo) => removeStoredPhoto(photo.photo_path));

  res.json({ message: "Animal deleted." });
});

module.exports = router;