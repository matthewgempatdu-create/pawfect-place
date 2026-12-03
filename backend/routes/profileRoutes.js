const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const multer = require("multer");
const pool = require("../config/db");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken, requireRole("adopter"));

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s]{7,20}$/;

const PROFILE_FIELDS = {
  fullName: { column: "full_name", max: 100 },
  nickname: { column: "nickname", max: 50 },
  bio: { column: "bio", max: 500 },
  city: { column: "city", max: 100 },
  phone: { column: "phone", max: 20 },
  address: { column: "address", max: 255 },
  facebookUrl: { column: "facebook_url", max: 255 },
  instagramUrl: { column: "instagram_url", max: 255 },
  housingType: {
    column: "housing_type",
    allowed: ["House", "Apartment", "Condo"],
  },
  housingOwnership: {
    column: "housing_ownership",
    allowed: ["Own", "Rent"],
  },
  householdMembers: { column: "household_members", max: 255 },
  otherPets: { column: "other_pets", max: 2000 },
  petExperience: { column: "pet_experience", max: 2000 },
  preferredSpecies: { column: "preferred_species", max: 100 },
  preferredSize: { column: "preferred_size", max: 100 },
  gender: {
    column: "gender",
    allowed: ["Male", "Female", "Prefer not to say"],
  },
};

const PROFILE_SELECT = `
  SELECT
    full_name AS fullName,
    email,
    nickname,
    bio,
    DATE_FORMAT(birthday, '%Y-%m-%d') AS birthday,
    gender,
    city,
    phone,
    address,
    facebook_url AS facebookUrl,
    instagram_url AS instagramUrl,
    housing_type AS housingType,
    housing_ownership AS housingOwnership,
    has_yard AS hasYard,
    household_members AS householdMembers,
    other_pets AS otherPets,
    pet_experience AS petExperience,
    preferred_species AS preferredSpecies,
    preferred_size AS preferredSize,
    profile_photo AS profilePhoto
  FROM adopters
  WHERE adopter_id = ?
`;

const STORAGE_ROOT =
  process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, "..");

const PROFILE_UPLOAD_DIR = path.join(
  STORAGE_ROOT,
  "private_uploads",
  "profiles"
);

fs.mkdirSync(PROFILE_UPLOAD_DIR, { recursive: true });

const PROFILE_IMAGE_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, PROFILE_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `${crypto.randomUUID()}${PROFILE_IMAGE_TYPES[file.mimetype]}`);
  },
});

const profileUpload = multer({
  storage: profileStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (PROFILE_IMAGE_TYPES[file.mimetype]) {
      return cb(null, true);
    }

    cb(new Error("INVALID_PROFILE_IMAGE"));
  },
});

function uploadProfilePhoto(req, res, next) {
  profileUpload.single("photo")(req, res, (error) => {
    if (!error) return next();

    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: "Your profile picture must be 5 MB or smaller.",
      });
    }

    if (
      error.code === "LIMIT_FILE_COUNT" ||
      error.code === "LIMIT_UNEXPECTED_FILE"
    ) {
      return res.status(400).json({
        message: "Please upload only one profile picture.",
      });
    }

    if (error.message === "INVALID_PROFILE_IMAGE") {
      return res.status(400).json({
        message: "Only JPG, PNG, or WEBP images are allowed.",
      });
    }

    next(error);
  });
}

function removeProfilePhoto(photoPath) {
  if (!photoPath) return;

  const filename = path.basename(photoPath);

  if (
    filename !== photoPath ||
    filename === "." ||
    filename === ".."
  ) {
    return;
  }

  const fullPath = path.join(PROFILE_UPLOAD_DIR, filename);

  fs.unlink(fullPath, () => {});
}

function cleanString(value) {
  if (value === null || value === "") return null;
  return String(value).trim();
}

function validDate(value) {
  if (value === null || value === "") return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validSocialUrl(value) {
  if (value === null) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function formatProfile(row) {
  const profile = row;

  profile.hasYard =
    profile.hasYard === null ? null : Boolean(profile.hasYard);

  profile.hasProfilePhoto = Boolean(profile.profilePhoto);

  delete profile.profilePhoto;

  return profile;
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

router.get("/photo", async (req, res) => {
  const [rows] = await pool.query(
    "SELECT profile_photo FROM adopters WHERE adopter_id = ?",
    [req.user.id]
  );

  if (!rows[0] || !rows[0].profile_photo) {
    return res.status(404).json({
      message: "No profile picture found.",
    });
  }

  const filename = path.basename(rows[0].profile_photo);
  const extension = path.extname(filename).toLowerCase();

  if (
    filename !== rows[0].profile_photo ||
    !Object.values(PROFILE_IMAGE_TYPES).includes(extension)
  ) {
    return res.status(404).json({
      message: "Profile picture not found.",
    });
  }

  const photoPath = path.join(PROFILE_UPLOAD_DIR, filename);

  res.setHeader("Cache-Control", "private, no-store");
  res.type(extension);

  res.sendFile(photoPath, (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({
        message: "Profile picture not found.",
      });
    }
  });
});

router.post("/photo", uploadProfilePhoto, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      message: "Please choose a profile picture to upload.",
    });
  }

  const newPhotoPath = req.file.filename;

  try {
    const [rows] = await pool.query(
      "SELECT profile_photo FROM adopters WHERE adopter_id = ?",
      [req.user.id]
    );

    if (!rows[0]) {
      removeProfilePhoto(newPhotoPath);

      return res.status(404).json({
        message: "Adopter profile not found.",
      });
    }

    const oldPhotoPath = rows[0].profile_photo;

    await pool.query(
      "UPDATE adopters SET profile_photo = ? WHERE adopter_id = ?",
      [newPhotoPath, req.user.id]
    );

    removeProfilePhoto(oldPhotoPath);

    res.json({
      message: "Profile picture updated successfully.",
      hasProfilePhoto: true,
    });
  } catch (error) {
    removeProfilePhoto(newPhotoPath);
    throw error;
  }
});

router.delete("/photo", async (req, res) => {
  const [rows] = await pool.query(
    "SELECT profile_photo FROM adopters WHERE adopter_id = ?",
    [req.user.id]
  );

  if (!rows[0]) {
    return res.status(404).json({
      message: "Adopter profile not found.",
    });
  }

  await pool.query(
    "UPDATE adopters SET profile_photo = NULL WHERE adopter_id = ?",
    [req.user.id]
  );

  removeProfilePhoto(rows[0].profile_photo);

  res.json({
    message: "Profile picture removed successfully.",
    hasProfilePhoto: false,
  });
});

router.get("/", async (req, res) => {
  const [rows] = await pool.query(PROFILE_SELECT, [req.user.id]);

  if (!rows[0]) {
    return res.status(404).json({
      message: "Adopter profile not found.",
    });
  }

  res.json({
    profile: formatProfile(rows[0]),
  });
});

router.put("/", async (req, res) => {
  const body = req.body || {};
  const updates = [];
  const values = [];

  for (const [field, config] of Object.entries(PROFILE_FIELDS)) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;

    const value = cleanString(body[field]);

    if (
      config.allowed &&
      value !== null &&
      !config.allowed.includes(value)
    ) {
      return res.status(400).json({
        message: `Please choose a valid value for ${field}.`,
      });
    }

    if (config.max && value !== null && value.length > config.max) {
      return res.status(400).json({
        message: `${field} must not exceed ${config.max} characters.`,
      });
    }

    if (field === "fullName" && (!value || value.length < 2)) {
      return res.status(400).json({
        message: "Please enter your full name.",
      });
    }

    if (field === "phone" && value && !PHONE_PATTERN.test(value)) {
      return res.status(400).json({
        message: "Please enter a valid phone number.",
      });
    }

    if (
      (field === "facebookUrl" || field === "instagramUrl") &&
      !validSocialUrl(value)
    ) {
      return res.status(400).json({
        message: "Please enter a valid social media link.",
      });
    }

    updates.push(`${config.column} = ?`);
    values.push(value);
  }

  if (Object.prototype.hasOwnProperty.call(body, "birthday")) {
    const birthday = cleanString(body.birthday);

    if (!validDate(birthday)) {
      return res.status(400).json({
        message: "Please enter a valid birthday.",
      });
    }

    updates.push("birthday = ?");
    values.push(birthday);
  }

  if (Object.prototype.hasOwnProperty.call(body, "hasYard")) {
    const hasYard = body.hasYard;

    if (hasYard !== null && typeof hasYard !== "boolean") {
      return res.status(400).json({
        message: "Please choose a valid yard preference.",
      });
    }

    updates.push("has_yard = ?");
    values.push(hasYard === null ? null : Number(hasYard));
  }

  if (updates.length === 0) {
    return res.status(400).json({
      message: "There are no profile changes to save.",
    });
  }

  values.push(req.user.id);

  await pool.query(
    `UPDATE adopters SET ${updates.join(", ")} WHERE adopter_id = ?`,
    values
  );

  const [rows] = await pool.query(PROFILE_SELECT, [req.user.id]);

  if (!rows[0]) {
    return res.status(404).json({
      message: "Adopter profile not found.",
    });
  }

  res.json({
    message: "Profile updated successfully.",
    profile: formatProfile(rows[0]),
  });
});

router.put("/email", async (req, res) => {
  const { currentPassword, newEmail } = req.body || {};

  const password = String(currentPassword || "");
  const email = String(newEmail || "").trim().toLowerCase();

  if (!password || !email) {
    return res.status(400).json({
      message: "Please enter your current password and new email address.",
    });
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 100) {
    return res.status(400).json({
      message: "Please enter a valid email address.",
    });
  }

  const [rows] = await pool.query(
    "SELECT email, password FROM adopters WHERE adopter_id = ?",
    [req.user.id]
  );

  const adopter = rows[0];

  if (!adopter) {
    return res.status(404).json({
      message: "Adopter account not found.",
    });
  }

  const passwordMatches = await bcrypt.compare(
    password,
    adopter.password
  );

  if (!passwordMatches) {
    return res.status(401).json({
      message: "Your current password is incorrect.",
    });
  }

  if (email === adopter.email.toLowerCase()) {
    return res.status(400).json({
      message: "This is already your current email address.",
    });
  }

  try {
    const [result] = await pool.query(
      "UPDATE adopters SET email = ? WHERE adopter_id = ?",
      [email, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Adopter account not found.",
      });
    }

    res.json({
      message: "Email address updated successfully.",
      email,
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "An account with this email address already exists.",
      });
    }

    throw error;
  }
});

router.put("/password", async (req, res) => {
  const {
    currentPassword,
    newPassword,
    confirmPassword,
  } = req.body || {};

  const current = String(currentPassword || "");
  const next = String(newPassword || "");
  const confirmation = String(confirmPassword || "");

  if (!current || !next || !confirmation) {
    return res.status(400).json({
      message: "Please complete all password fields.",
    });
  }

  if (next.length < 8 || next.length > 72) {
    return res.status(400).json({
      message: "Your new password must be between 8 and 72 characters.",
    });
  }

  if (next !== confirmation) {
    return res.status(400).json({
      message: "Your new password and confirmation do not match.",
    });
  }

  const [rows] = await pool.query(
    "SELECT password FROM adopters WHERE adopter_id = ?",
    [req.user.id]
  );

  const adopter = rows[0];

  if (!adopter) {
    return res.status(404).json({
      message: "Adopter account not found.",
    });
  }

  const passwordMatches = await bcrypt.compare(
    current,
    adopter.password
  );

  if (!passwordMatches) {
    return res.status(401).json({
      message: "Your current password is incorrect.",
    });
  }

  if (current === next) {
    return res.status(400).json({
      message: "Your new password must be different from your current password.",
    });
  }

  const hashedPassword = await bcrypt.hash(next, 10);

  await pool.query(
    "UPDATE adopters SET password = ? WHERE adopter_id = ?",
    [hashedPassword, req.user.id]
  );

  res.json({
    message: "Password changed successfully.",
  });
});

router.delete("/", async (req, res) => {
  const currentPassword = String(
    (req.body || {}).currentPassword || ""
  );

  if (!currentPassword) {
    return res.status(400).json({
      message: "Please enter your current password to delete your account.",
    });
  }

  const connection = await pool.getConnection();
  let photoToRemove = null;

  try {
    await connection.beginTransaction();

    const [adopters] = await connection.query(
      `SELECT adopter_id, password, profile_photo
       FROM adopters
       WHERE adopter_id = ?
       FOR UPDATE`,
      [req.user.id]
    );

    const adopter = adopters[0];

    if (!adopter) {
      throw httpError(404, "Adopter account not found.");
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      adopter.password
    );

    if (!passwordMatches) {
      throw httpError(401, "Your current password is incorrect.");
    }

    const [openApplications] = await connection.query(
      `SELECT ap.application_id
       FROM adoption_applications ap
       LEFT JOIN adoptions ad
         ON ad.application_id = ap.application_id
       WHERE ap.adopter_id = ?
         AND (
           ap.application_status IN ('Submitted', 'Under Review')
           OR (
             ap.application_status = 'Approved'
             AND ad.application_id IS NULL
           )
         )
       LIMIT 1
       FOR UPDATE`,
      [req.user.id]
    );

    if (openApplications.length > 0) {
      throw httpError(
        409,
        "You cannot delete your account while you have pending or approved adoption applications. Please contact the shelter if you need assistance."
      );
    }

    const placeholderEmail =
      `deleted-adopter-${req.user.id}@deleted.invalid`;

    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashedPassword = await bcrypt.hash(randomPassword, 10);

    photoToRemove = adopter.profile_photo;

    await connection.query(
      `UPDATE adopters
       SET
         full_name = 'Deleted user',
         email = ?,
         password = ?,
         phone = NULL,
         address = NULL,
         nickname = NULL,
         bio = NULL,
         birthday = NULL,
         gender = NULL,
         city = NULL,
         facebook_url = NULL,
         instagram_url = NULL,
         housing_type = NULL,
         housing_ownership = NULL,
         has_yard = NULL,
         household_members = NULL,
         other_pets = NULL,
         pet_experience = NULL,
         preferred_species = NULL,
         preferred_size = NULL,
         profile_photo = NULL
       WHERE adopter_id = ?`,
      [placeholderEmail, hashedPassword, req.user.id]
    );

    await connection.commit();

    removeProfilePhoto(photoToRemove);

    res.json({
      message: "Your account has been anonymized successfully.",
    });
  } catch (error) {
    await connection.rollback();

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

module.exports = router;
