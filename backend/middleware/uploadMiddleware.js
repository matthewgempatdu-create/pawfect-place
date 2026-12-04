const fs = require("fs");
const path = require("path");
const multer = require("multer");
const crypto = require("crypto");
const cloudinary = require("../config/cloudinary");

const STORAGE_ROOT =
  process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, "..");

const UPLOAD_DIR = path.join(STORAGE_ROOT, "uploads", "animals");

const EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 8;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
  },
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

function uploadBufferToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const publicId = crypto.randomUUID();

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "pawfectplace/animals",
        public_id: publicId,
        resource_type: "image",
      },
      (error, result) => {
        if (error) return reject(error);

        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(file.buffer);
  });
}

async function uploadFilesToCloudinary(files = []) {
  const uploadedFiles = [];

  try {
    for (const file of files) {
      const result = await uploadBufferToCloudinary(file);

      file.cloudinaryUrl = result.secureUrl;
      file.cloudinaryPublicId = result.publicId;

      uploadedFiles.push(file);
    }

    return uploadedFiles;
  } catch (error) {
    await removeFiles(uploadedFiles);
    throw error;
  }
}

async function removeFiles(files = []) {
  await Promise.all(
    files.map(async (file) => {
      if (!file.cloudinaryPublicId) return;

      try {
        await cloudinary.uploader.destroy(file.cloudinaryPublicId, {
          resource_type: "image",
        });
      } catch (error) {
        console.error("Unable to remove uploaded Cloudinary photo:", error.message);
      }
    })
  );
}

function getCloudinaryPublicId(photoPath) {
  try {
    const url = new URL(photoPath);
    const marker = "/upload/";
    const uploadIndex = url.pathname.indexOf(marker);

    if (uploadIndex === -1) return null;

    let imagePath = url.pathname.slice(uploadIndex + marker.length);
    const parts = imagePath.split("/");

    if (parts[0] && /^v\d+$/.test(parts[0])) {
      parts.shift();
    }

    imagePath = parts.join("/");
    return imagePath.replace(/\.[^/.]+$/, "") || null;
  } catch (error) {
    return null;
  }
}

function removeStoredPhoto(photoPath) {
  if (!photoPath) return;

  if (/^https?:\/\//i.test(photoPath)) {
    const publicId = getCloudinaryPublicId(photoPath);

    if (publicId) {
      cloudinary.uploader
        .destroy(publicId, { resource_type: "image" })
        .catch((error) => {
          console.error("Unable to remove Cloudinary photo:", error.message);
        });
    }

    return;
  }

  const fullPath = path.resolve(STORAGE_ROOT, photoPath);
  const relativePath = path.relative(UPLOAD_DIR, fullPath);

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
  uploadFilesToCloudinary,
  removeFiles,
  removeStoredPhoto,
};