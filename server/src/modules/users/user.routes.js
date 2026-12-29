import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  deleteUser,
  resetStaffPassword,
  createUserSchema,
  updateUserSchema,
} from './user.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf, authorize('admin'));

router.post('/', validate(createUserSchema), createUser);
router.get('/', listUsers);
router.get('/:id', getUserById);
router.patch('/:id', validate(updateUserSchema), updateUser);
router.delete('/:id', deleteUser);
router.post('/:id/reset-password', resetStaffPassword);

export default router;
