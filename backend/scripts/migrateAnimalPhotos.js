const path = require("path");
const fs = require("fs");

require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const pool = require("../config/db");
const cloudinary = require("../config/cloudinary");

const BACKEND_ROOT = path.resolve(__dirname, "..");
const UPLOAD_DIR = path.join(BACKEND_ROOT, "uploads", "animals");

async function migrateAnimalPhotos() {
  console.log("Starting animal photo migration...\n");

  const [photos] = await pool.query(
    `SELECT photo_id, animal_id, photo_path
     FROM animal_photos
     ORDER BY photo_id ASC`
  );

  const localPhotos = photos.filter(
    (photo) => !/^https?:\/\//i.test(photo.photo_path || "")
  );

  if (localPhotos.length === 0) {
    console.log("No local animal photos need migration.");
    return;
  }

  const filesToUpload = localPhotos.map((photo) => {
    if (!photo.photo_path.startsWith("uploads/animals/")) {
      throw new Error(
        `Unexpected photo path for photo ID ${photo.photo_id}: ${photo.photo_path}`
      );
    }

    const absolutePath = path.resolve(BACKEND_ROOT, photo.photo_path);
    const relativePath = path.relative(UPLOAD_DIR, absolutePath);

    if (
      !relativePath ||
      relativePath === ".." ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      throw new Error(
        `Invalid local file path for photo ID ${photo.photo_id}.`
      );
    }

    if (!fs.existsSync(absolutePath)) {
      throw new Error(
        `Missing image file for photo ID ${photo.photo_id}: ${absolutePath}`
      );
    }

    return {
      ...photo,
      absolutePath,
      publicId: path.basename(photo.photo_path, path.extname(photo.photo_path)),
    };
  });

  console.log(`Found ${filesToUpload.length} local photos.`);
  console.log("All local image files are present.\n");

  let migrated = 0;

  for (const photo of filesToUpload) {
    let uploadedPublicId = null;

    try {
      console.log(
        `Uploading photo ID ${photo.photo_id} for animal ID ${photo.animal_id}...`
      );

      const result = await cloudinary.uploader.upload(
        photo.absolutePath,
        {
          folder: "pawfectplace/animals",
          public_id: photo.publicId,
          resource_type: "image",
          overwrite: false,
        }
      );

      uploadedPublicId = result.public_id;

      const [updateResult] = await pool.query(
        `UPDATE animal_photos
         SET photo_path = ?
         WHERE photo_id = ? AND photo_path = ?`,
        [result.secure_url, photo.photo_id, photo.photo_path]
      );

      if (updateResult.affectedRows !== 1) {
        throw new Error(
          `Database record for photo ID ${photo.photo_id} was not updated.`
        );
      }

      migrated++;

      console.log(`Successfully migrated photo ID ${photo.photo_id}.\n`);
    } catch (error) {
      if (uploadedPublicId) {
        try {
          await cloudinary.uploader.destroy(uploadedPublicId, {
            resource_type: "image",
          });
        } catch (cleanupError) {
          console.error(
            "Could not clean up the uploaded image:",
            cleanupError.message
          );
        }
      }

      throw error;
    }
  }

  console.log("----------------------------------");
  console.log("Animal photo migration completed!");
  console.log(`Successfully migrated: ${migrated}`);
  console.log(`Already hosted online: ${photos.length - localPhotos.length}`);
  console.log("----------------------------------");
}

migrateAnimalPhotos()
  .catch((error) => {
    console.error("\nMigration stopped. Full error details:");
    console.dir(error, { depth: null });

    console.error("\nError name:", error?.name);
    console.error("Error message:", error?.message);
    console.error("Error stack:", error?.stack);
    console.error("HTTP status:", error?.http_code);
    console.error("Cloudinary error:", error?.error);

    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });