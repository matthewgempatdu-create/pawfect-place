
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// Use Railway's persistent volume when deployed.
// Fall back to the backend folder during local development.
const STORAGE_ROOT =
  process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, "..");

const UPLOAD_DIR = path.join(STORAGE_ROOT, "uploads", "animals");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 8;

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) =>
    cb(null, `${crypto.randomUUID()}${EXTENSIONS[file.mimetype]}`),
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES },
  fileFilter: (req, file, cb) => {
    if (EXTENSIONS[file.mimetype]) return cb(null, true);
    cb(new Error("INVALID_TYPE"));
  },
});

function uploadPhotos(req, res, next) {
  upload.array("photos", MAX_FILES)(req, res, (error) => {
    if (!error) return next();

    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: "Each photo must be 5 MB or smaller.",
      });
    }

    if (
      error.code === "LIMIT_FILE_COUNT" ||
      error.code === "LIMIT_UNEXPECTED_FILE"
    ) {
      return res.status(400).json({
        message: `You can upload up to ${MAX_FILES} photos.`,
      });
    }

    if (error.message === "INVALID_TYPE") {
      return res.status(400).json({
        message: "Only JPG, PNG, or WEBP images are allowed.",
      });
    }

    next(error);
  });
}

function removeFiles(files = []) {
  files.forEach((file) => fs.unlink(file.path, () => {}));
}

function removeStoredPhoto(photoPath) {
  if (!photoPath) return;

  const fullPath = path.resolve(STORAGE_ROOT, photoPath);
  const relativePath = path.relative(UPLOAD_DIR, fullPath);

  // Prevent deleting files outside the animal upload directory.
  if (
    !relativePath ||
    relativePath === ".." ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    return;
  }

  fs.unlink(fullPath, () => {});
}

module.exports = {
  uploadPhotos,
  removeFiles,
  removeStoredPhoto,
};
