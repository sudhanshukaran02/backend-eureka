import axios from 'axios';
import Asteroid from '../models/Asteroid.js';
import Alert from '../models/Alert.js';

/**
 * NASA NeoWs API Service
 * Handles fetching, normalizing, and caching asteroid data from NASA
 */

const NASA_API_KEY = process.env.NASA_API_KEY;
const NASA_API_URL =
  process.env.NASA_NEO_API_URL || 'https://api.nasa.gov/neo/rest/v1/feed';


/**
 * Normalize asteroid data from NASA API response to our schema
 */
const normalizeAsteroidData = (nasaData) => {
  return {
    nasaId: nasaData.id,
    name: nasaData.name,
    designation: nasaData.designation,
    hazardous: nasaData.is_potentially_hazardous_asteroid,
    pha: nasaData.is_potentially_hazardous_asteroid,
    physicalData: {
      diameter: {
        min: nasaData.estimated_diameter?.kilometers?.estimated_diameter_min,
        max: nasaData.estimated_diameter?.kilometers?.estimated_diameter_max,
        estimated: nasaData.estimated_diameter?.kilometers?.estimated_diameter_max
          ? (nasaData.estimated_diameter.kilometers.estimated_diameter_min +
              nasaData.estimated_diameter.kilometers.estimated_diameter_max) / 2
          : null
      },
      magnitude: nasaData.absolute_magnitude_h
    },
    closeApproaches: nasaData.close_approach_data?.map(approach => ({
      date: new Date(approach.close_approach_date),
      velocity: {
        kmPerSecond: parseFloat(approach.relative_velocity?.kilometers_per_second),
        kmPerHour: parseFloat(approach.relative_velocity?.kilometers_per_hour),
        milesPerHour: parseFloat(approach.relative_velocity?.miles_per_hour)
      },
      missDistance: {
        astronomical: parseFloat(approach.miss_distance?.astronomical),
        kilometers: parseFloat(approach.miss_distance?.kilometers),
        miles: parseFloat(approach.miss_distance?.miles),
        lunardDistances: parseFloat(approach.miss_distance?.lunar_distance)
      },
      relativeVelocity: parseFloat(approach.relative_velocity?.kilometers_per_second)
    })) || [],
    externalReferences: {
      jpl: nasaData.links?.self
    },
    lastUpdated: new Date(),
    dataSource: 'NASA_NEOWS'
  };
};


/**
 * Fetch asteroid feed from NASA API for a specific date range
 */
export const fetchAsteroidFeed = async (startDate, endDate) => {
  try {
    if (!NASA_API_KEY) {
      throw new Error('NASA_API_KEY not configured');
    }

    const params = {
      api_key: NASA_API_KEY,
      start_date: startDate.toISOString().split('T')[0],
      end_date: endDate.toISOString().split('T')[0]
    };

    console.log(`📡 Fetching asteroids from ${params.start_date} to ${params.end_date}`);

    const response = await axios.get(NASA_API_URL, { params });

    if (!response.data.near_earth_objects) {
      console.warn('⚠ No asteroid data in NASA response');
      return [];
    }

    const asteroids = [];
    for (const dateKey in response.data.near_earth_objects) {
      asteroids.push(...response.data.near_earth_objects[dateKey]);
    }

    console.log(`✓ Fetched ${asteroids.length} asteroids from NASA`);
    return asteroids;

  } catch (error) {
    console.error('✗ NASA API fetch error:', error.message);
    throw error;
  }
};


/**
 * Process and store asteroid data in database
 * FIXED VERSION — prevents _id update error
 */
export const processAndStoreAsteroids = async (nasaAsteroids) => {
  try {
    let createdCount = 0;
    let updatedCount = 0;

    for (const nasaAsteroid of nasaAsteroids) {

      const normalizedData = normalizeAsteroidData(nasaAsteroid);

      // Create model to calculate risk
      const asteroidModel = new Asteroid(normalizedData);
      asteroidModel.calculateRiskScore();

      // Convert to object
      const updatedData = asteroidModel.toObject();

      // ⭐ CRITICAL FIX — remove _id so Mongo never tries to modify it
      delete updatedData._id;

      const result = await Asteroid.updateOne(
        { nasaId: updatedData.nasaId },
        { $set: updatedData },
        { upsert: true }
      );

      if (result.upsertedCount > 0) {
        createdCount++;
      } else {
        updatedCount++;
      }
    }

    console.log(`✓ Stored asteroids: ${createdCount} created, ${updatedCount} updated`);
    return { createdCount, updatedCount };

  } catch (error) {
    console.error('✗ Error storing asteroids:', error.message);
    throw error;
  }
};


/**
 * Initialize daily NASA data feed synchronization
 */
export const initializeNASADataFeed = () => {

  const fetchData = async () => {
    try {
      const today = new Date();
      const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

      const nasaAsteroids = await fetchAsteroidFeed(today, tomorrow);
      await processAndStoreAsteroids(nasaAsteroids);

    } catch (error) {
      console.error('✗ Scheduled NASA data fetch failed:', error.message);
    }
  };

  fetchData();

  setInterval(fetchData, 6 * 60 * 60 * 1000);

  console.log('✓ NASA data feed scheduler initialized');
};


/**
 * Search for asteroids
 */
export const searchAsteroids = async (query, filters = {}) => {
  try {
    const searchQuery = {
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { designation: { $regex: query, $options: 'i' } },
        { nasaId: query }
      ]
    };

    if (filters.hazardous !== undefined) {
      searchQuery.hazardous = filters.hazardous;
    }

    if (filters.minRiskScore !== undefined) {
      searchQuery['riskScore.value'] = { $gte: filters.minRiskScore };
    }

    return await Asteroid.find(searchQuery)
      .limit(50)
      .sort({ 'riskScore.value': -1 });

  } catch (error) {
    console.error('✗ Search error:', error.message);
    throw error;
  }
};


/**
 * Get upcoming close approaches
 */
export const getUpcomingCloseApproaches = async (limit = 20) => {
  try {

    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const asteroids = await Asteroid.find({
      'closeApproaches.date': {
        $gte: now,
        $lte: thirtyDaysLater
      }
    })
      .sort({ 'riskScore.value': -1, 'closeApproaches.date': 1 })
      .limit(limit);

    const approaches = [];

    asteroids.forEach(asteroid => {
      asteroid.closeApproaches.forEach(approach => {

        if (approach.date >= now && approach.date <= thirtyDaysLater) {
          approaches.push({
            asteroidId: asteroid._id,
            asteroidName: asteroid.name,
            nasaId: asteroid.nasaId,
            hazardous: asteroid.hazardous,
            riskScore: asteroid.riskScore,
            ...approach.toObject()
          });
        }
      });
    });

    return approaches.sort((a, b) => a.date - b.date);

  } catch (error) {
    console.error('✗ Error fetching upcoming approaches:', error.message);
    throw error;
  }
};

export default {
  fetchAsteroidFeed,
  processAndStoreAsteroids,
  initializeNASADataFeed,
  searchAsteroids,
  getUpcomingCloseApproaches
};
