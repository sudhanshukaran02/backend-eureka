import Asteroid from '../models/Asteroid.js';
import { searchAsteroids, getUpcomingCloseApproaches } from '../services/nasaService.js';

/**
 * GET /api/asteroids/search
 * Search asteroids by name or criteria
 */
export const searchAsteroidsController = async (req, res) => {
  try {
    const { q, hazardous, minRiskScore } = req.query;

    if (!q) {
      return res.status(400).json({ error: 'Search query (q) is required' });
    }

    const filters = {};
    if (hazardous !== undefined) {
      filters.hazardous = hazardous === 'true';
    }
    if (minRiskScore !== undefined) {
      filters.minRiskScore = parseInt(minRiskScore);
    }

    const results = await searchAsteroids(q, filters);
    res.status(200).json({ results, count: results.length });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
};

/**
 * GET /api/asteroids/:id
 * Get asteroid details by ID
 */
export const getAsteroidById = async (req, res) => {
  try {
    const asteroid = await Asteroid.findById(req.params.id);

    if (!asteroid) {
      return res.status(404).json({ error: 'Asteroid not found' });
    }

    res.status(200).json({ asteroid });
  } catch (error) {
    console.error('Get asteroid error:', error);
    res.status(500).json({ error: 'Failed to fetch asteroid' });
  }
};

/**
 * GET /api/asteroids/upcoming
 * Get upcoming close approaches
 */
export const getUpcomingCloseApproachesController = async (req, res) => {
  try {
    const { limit } = req.query;
    const approaches = await getUpcomingCloseApproaches(limit ? parseInt(limit) : 20);
    res.status(200).json({ approaches, count: approaches.length });
  } catch (error) {
    console.error('Upcoming approaches error:', error);
    res.status(500).json({ error: 'Failed to fetch approaches' });
  }
};

/**
 * GET /api/asteroids/hazardous
 * Get all hazardous asteroids with upcoming close approaches
 */
export const getHazardousAsteroids = async (req, res) => {
  try {
    const { limit, minRisk } = req.query;
    const query = { hazardous: true };

    if (minRisk) {
      query['riskScore.value'] = { $gte: parseInt(minRisk) };
    }

    const asteroids = await Asteroid.find(query)
      .limit(limit ? parseInt(limit) : 50)
      .sort({ 'riskScore.value': -1 });

    res.status(200).json({ asteroids, count: asteroids.length });
  } catch (error) {
    console.error('Hazardous asteroids error:', error);
    res.status(500).json({ error: 'Failed to fetch hazardous asteroids' });
  }
};

/**
 * GET /api/asteroids/stats
 * Get asteroid database statistics
 */
export const getAsteroidStats = async (req, res) => {
  try {
    const totalCount = await Asteroid.countDocuments();
    const hazardousCount = await Asteroid.countDocuments({ hazardous: true });
    const avgRiskScore = await Asteroid.aggregate([
      { $group: { _id: null, avgRisk: { $avg: '$riskScore.value' } } }
    ]);

    res.status(200).json({
      stats: {
        total: totalCount,
        hazardous: hazardousCount,
        safe: totalCount - hazardousCount,
        averageRiskScore: avgRiskScore[0]?.avgRisk || 0
      }
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
};

export default {
  searchAsteroidsController,
  getAsteroidById,
  getUpcomingCloseApproachesController,
  getHazardousAsteroids,
  getAsteroidStats
};
