import { ApiResponse } from '../../utils/ApiResponse.js';
import { getDashboardStats } from './dashboard.service.js';

export async function getDashboard(req, res, next) {
  try {
    const stats = await getDashboardStats(req.user, { date: req.query.date });
    res.status(200).json(new ApiResponse(200, stats, 'Dashboard stats fetched'));
  } catch (error) {
    next(error);
  }
}
