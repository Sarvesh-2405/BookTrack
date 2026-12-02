const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const env = require('../config/env');
const { AppError } = require('../utils/constants');

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, WebP, or GIF images are allowed.', 400));
    }
    return cb(null, true);
  },
});

async function optimizeAndSaveCover(file) {
  if (!file) return null;

  const filename = `cover-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const outputPath = path.join(UPLOAD_DIR, filename);

  await sharp(file.buffer)
    .rotate()
    .resize(640, 880, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toFile(outputPath);

  return `/uploads/${filename}`;
}

function removeUploadedFile(coverPath) {
  if (!coverPath || !coverPath.startsWith('/uploads/')) return;
  const safeName = path.basename(coverPath);
  const fullPath = path.join(UPLOAD_DIR, safeName);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

module.exports = {
  upload,
  optimizeAndSaveCover,
  removeUploadedFile,
};
