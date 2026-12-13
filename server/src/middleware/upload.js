const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');
const env = require('../config/env');
const prisma = require('../config/prisma');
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

/**
 * Converts every uploaded book cover to compressed WebP format, stores it permanently
 * in PostgreSQL (so ephemeral hosts like Render Free never lose covers on restart),
 * and caches a local copy in server/uploads/.
 */
async function optimizeAndSaveCover(file) {
  if (!file) return null;

  const filename = `cover-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.webp`;
  const outputPath = path.join(UPLOAD_DIR, filename);

  const webpBuffer = await sharp(file.buffer)
    .rotate()
    .resize(640, 880, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer();

  await prisma.storedImage.create({
    data: {
      filename,
      mimeType: 'image/webp',
      data: webpBuffer,
    },
  });

  await fs.promises.writeFile(outputPath, webpBuffer).catch(() => {});

  return `/uploads/${filename}`;
}

/**
 * Fallback static handler for /uploads/:filename when the container disk resets:
 * restores the WebP bytes directly from PostgreSQL and repopulates the local cache.
 */
async function serveStoredImage(req, res, next) {
  try {
    const safeName = path.basename(req.params.filename || '');
    if (!safeName) return next();

    const record = await prisma.storedImage.findUnique({
      where: { filename: safeName },
      select: { mimeType: true, data: true },
    });

    if (!record) {
      return res.status(404).json({ success: false, message: 'Image not found' });
    }

    const buf = Buffer.from(record.data);
    fs.promises.writeFile(path.join(UPLOAD_DIR, safeName), buf).catch(() => {});

    res.setHeader('Content-Type', record.mimeType || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(buf);
  } catch (err) {
    return next(err);
  }
}

function removeUploadedFile(coverPath) {
  if (!coverPath || !coverPath.startsWith('/uploads/')) return;
  const safeName = path.basename(coverPath);
  const fullPath = path.join(UPLOAD_DIR, safeName);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
  prisma.storedImage.deleteMany({ where: { filename: safeName } }).catch(() => {});
}

module.exports = {
  upload,
  optimizeAndSaveCover,
  serveStoredImage,
  removeUploadedFile,
};
