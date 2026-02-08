import Watchlist from '../models/Watchlist.js';
import Asteroid from '../models/Asteroid.js';
import User from '../models/User.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import express from 'express';

const router = express.Router();

/**
 * GET /api/watchlist
 * Get user's watched asteroids
 */
export const getWatchlist = async (req, res) => {
  try {
    const watchlist = await Watchlist.find({ userId: req.userId, isActive: true })
      .populate('asteroidId')
      .sort({ priority: 1, addedAt: -1 });

    res.status(200).json({ watchlist, count: watchlist.length });
  } catch (error) {
    console.error('Get watchlist error:', error);
    res.status(500).json({ error: 'Failed to fetch watchlist' });
  }
};

/**
 * POST /api/watchlist
 * Add asteroid to watchlist
 */
export const addToWatchlist = async (req, res) => {
  try {
    const { asteroidId, nasaId, asteroidName, tags, alertSettings, priority } = req.body;

    // Validate input
    if (!asteroidId && !nasaId) {
      return res.status(400).json({ error: 'Either asteroidId or nasaId is required' });
    }

    // Check if already watched
    const existingWatch = await Watchlist.findOne({
      userId: req.userId,
      $or: [{ asteroidId }, { nasaId }]
    });

    if (existingWatch) {
      return res.status(400).json({ error: 'Asteroid already in watchlist' });
    }

    // Create watchlist entry
    const watchentry = new Watchlist({
      userId: req.userId,
      asteroidId,
      nasaId,
      asteroidName,
      tags: tags || [],
      alertSettings: alertSettings || {},
      priority: priority || 'medium',
      isActive: true
    });

    await watchentry.save();

    // Update user statistics
    const user = await User.findById(req.userId);
    user.statistics.asteroidsWatched = (user.statistics.asteroidsWatched || 0) + 1;
    await user.save();

    res.status(201).json({
      message: 'Asteroid added to watchlist',
      watchentry
    });
  } catch (error) {
    console.error('Add to watchlist error:', error);
    res.status(500).json({ error: 'Failed to add to watchlist' });
  }
};

/**
 * DELETE /api/watchlist/:watchlistId
 * Remove asteroid from watchlist
 */
export const removeFromWatchlist = async (req, res) => {
  try {
    const { watchlistId } = req.params;

    const watchentry = await Watchlist.findById(watchlistId);

    if (!watchentry) {
      return res.status(404).json({ error: 'Watchlist entry not found' });
    }

    if (watchentry.userId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    watchentry.isActive = false;
    await watchentry.save();

    res.status(200).json({ message: 'Removed from watchlist' });
  } catch (error) {
    console.error('Remove from watchlist error:', error);
    res.status(500).json({ error: 'Failed to remove from watchlist' });
  }
};

/**
 * PUT /api/watchlist/:watchlistId
 * Update watchlist entry settings
 */
export const updateWatchlistEntry = async (req, res) => {
  try {
    const { watchlistId } = req.params;
    const { tags, alertSettings, priority, notes } = req.body;

    const watchentry = await Watchlist.findById(watchlistId);

    if (!watchentry) {
      return res.status(404).json({ error: 'Watchlist entry not found' });
    }

    if (watchentry.userId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    if (tags) watchentry.tags = tags;
    if (alertSettings) Object.assign(watchentry.alertSettings, alertSettings);
    if (priority) watchentry.priority = priority;
    if (notes !== undefined) watchentry.notes = notes;

    await watchentry.save();

    res.status(200).json({
      message: 'Watchlist entry updated',
      watchentry
    });
  } catch (error) {
    console.error('Update watchlist error:', error);
    res.status(500).json({ error: 'Failed to update watchlist' });
  }
};

/**
 * GET /api/watchlist/stats
 * Get watchlist statistics
 */
export const getWatchlistStats = async (req, res) => {
  try {
    const watchlist = await Watchlist.find({ userId: req.userId, isActive: true })
      .populate('asteroidId');

    const stats = {
      total: watchlist.length,
      highPriority: watchlist.filter(w => w.priority === 'high' || w.priority === 'urgent').length,
      alertsEnabled: watchlist.filter(w => w.alertSettings.enabled).length,
      byRiskLevel: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0
      }
    };

    watchlist.forEach(w => {
      if (w.asteroidId?.riskScore?.category) {
        stats.byRiskLevel[w.asteroidId.riskScore.category]++;
      }
    });

    res.status(200).json({ stats });
  } catch (error) {
    console.error('Watchlist stats error:', error);
    res.status(500).json({ error: 'Failed to fetch watchlist stats' });
  }
};

router.get('/', verifyToken, getWatchlist);
router.post('/', verifyToken, addToWatchlist);
router.delete('/:watchlistId', verifyToken, removeFromWatchlist);
router.put('/:watchlistId', verifyToken, updateWatchlistEntry);
router.get('/stats', verifyToken, getWatchlistStats);

export default router;
