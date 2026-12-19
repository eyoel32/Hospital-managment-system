import { Router } from 'express';
import { ServiceCatalog } from '../models/ServiceCatalog.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', async (_req, res, next) => {
  try {
    const services = await ServiceCatalog.find({ isActive: true }).sort({ category: 1, name: 1 });
    res.json({ success: true, data: services });
  } catch (err) {
    next(err);
  }
});

router.post('/', authorize('ADMIN'), async (req, res, next) => {
  try {
    const service = await ServiceCatalog.create({ ...req.body, updatedBy: req.user._id });
    res.status(201).json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authorize('ADMIN'), async (req, res, next) => {
  try {
    const service = await ServiceCatalog.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedBy: req.user._id },
      { new: true }
    );
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, data: service });
  } catch (err) {
    next(err);
  }
});

export default router;
