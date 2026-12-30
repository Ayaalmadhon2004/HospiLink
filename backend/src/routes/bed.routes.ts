// src/routes/bed.routes.ts
import { Router } from 'express';
import {
  getAllBeds,
  getBedById,
  createBed,
  updateBedStatus,
  deleteBed,
} from '../controllers/bed.controller';
import { protect, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { logActivity } from '../middlewares/audit.middleware';
import { idParams } from '../validators/common.validator';
import { createBedSchema, updateBedSchema, bedListQuerySchema } from '../validators/bed.validator';

const router = Router();

router.get('/', protect, validate({ query: bedListQuerySchema }), getAllBeds);
router.get('/:id', protect, validate({ params: idParams }), getBedById);
router.post('/', protect, authorize('ADMIN', 'DOCTOR'), validate({ body: createBedSchema }), logActivity('CREATE_BED'), createBed);
router.put('/:id', protect, authorize('ADMIN', 'DOCTOR'), validate({ params: idParams, body: updateBedSchema }), logActivity('UPDATE_BED'), updateBedStatus);
router.delete('/:id', protect, authorize('ADMIN'), validate({ params: idParams }), logActivity('DELETE_BED'), deleteBed);

export default router;