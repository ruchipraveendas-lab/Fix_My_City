import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';

export const UPLOAD_DIR = path.resolve(process.cwd(), '.data', 'uploads');

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function ensureUploadDir(): void {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

ensureUploadDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadDir();
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TO_EXT[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const complaintPhotoUpload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowedExt = ALLOWED_MIME_TO_EXT[file.mimetype];
    const origExt = path.extname(file.originalname || '').toLowerCase();
    const validExtSet = new Set(['.jpg', '.jpeg', '.png', '.webp']);
    if (!allowedExt || (origExt && !validExtSet.has(origExt))) {
      cb(new Error('Only JPG, PNG, and WebP photographs up to 5 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

export function resolveSafeUploadPath(requestedName: string): string | null {
  const baseName = path.basename(requestedName);
  if (!baseName || baseName !== requestedName) return null;
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(baseName)) return null;
  const resolved = path.resolve(UPLOAD_DIR, baseName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) return null;
  return resolved;
}
