import multer from 'multer';
import type { Request } from 'express';

// Files are kept in memory and saved in the database (Report.fileData),
// because Render's disk is ephemeral and would lose them on every deploy.
const storage = multer.memoryStorage();

const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(Object.assign(new Error('Invalid file type. Only JPEG, PNG, and PDF are allowed!'), { status: 400, code: 'INVALID_FILE_TYPE' }));
  }
};

// The declared mimetype is chosen by the client: the first bytes must agree with it.
const SIGNATURES: Record<string, Buffer> = {
  'image/jpeg': Buffer.from('ffd8ff', 'hex'),
  'image/png': Buffer.from('89504e470d0a1a0a', 'hex'),
  'application/pdf': Buffer.from('%PDF'),
};

export const matchesDeclaredType = (file: { mimetype: string; buffer: Buffer }): boolean => {
  const signature = SIGNATURES[file.mimetype];
  return Boolean(signature) && file.buffer.subarray(0, signature.length).equals(signature);
};

export const upload = multer({ 
  storage, 
  fileFilter,
  // Browsers send the file name as UTF-8; the default (latin1) garbles Arabic names.
  defParamCharset: 'utf8',
  // Everything is buffered in memory: cap the text fields and file count too, not only the file size.
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, fieldSize: 1024 }
});
