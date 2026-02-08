import express from 'express';
import * as asteroidController from '../controllers/asteroidController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes
router.get('/search', asteroidController.searchAsteroidsController);
router.get('/upcoming', asteroidController.getUpcomingCloseApproachesController);
router.get('/hazardous', asteroidController.getHazardousAsteroids);
router.get('/stats', asteroidController.getAsteroidStats);
router.get('/:id', optionalAuth, asteroidController.getAsteroidById);

export default router;
