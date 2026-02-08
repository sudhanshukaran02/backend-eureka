/**
 * Database Seeding Script
 * Populates MongoDB with sample asteroid data for development/testing
 * 
 * Usage: node scripts/seedDb.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Asteroid from '../models/Asteroid.js';

dotenv.config();

const SAMPLE_ASTEROIDS = [
  {
    nasaId: '2099942',
    name: '99942 Apophis',
    designation: '2004 MN4',
    hazardous: true,
    physicalData: {
      diameter: { min: 0.31, max: 0.69, estimated: 0.375 },
      magnitude: 19.7
    },
    closeApproaches: [
      {
        date: new Date('2029-04-13'),
        velocity: { kmPerSecond: 7.35, kmPerHour: 26460, milesPerHour: 16439 },
        missDistance: { astronomical: 0.00026, kilometers: 38900, miles: 24160, lunardDistances: 0.101 },
        relativeVelocity: 7.35
      },
      {
        date: new Date('2036-04-13'),
        velocity: { kmPerSecond: 5.88, kmPerHour: 21168, milesPerHour: 13154 },
        missDistance: { astronomical: 0.00023, kilometers: 34400, miles: 21376, lunardDistances: 0.089 },
        relativeVelocity: 5.88
      }
    ]
  },
  {
    nasaId: '2101955',
    name: '101955 Bennu',
    designation: '1999 RQ36',
    hazardous: true,
    physicalData: {
      diameter: { min: 0.26, max: 0.58, estimated: 0.46 },
      magnitude: 20.64
    },
    closeApproaches: [
      {
        date: new Date('2182-09-24'),
        velocity: { kmPerSecond: 24.47, kmPerHour: 88092, milesPerHour: 54756 },
        missDistance: { astronomical: 0.001993, kilometers: 298000, miles: 185000, lunardDistances: 0.776 },
        relativeVelocity: 24.47
      }
    ]
  },
  {
    nasaId: '2142019',
    name: '2022 AP7',
    designation: 'n/a',
    hazardous: false,
    physicalData: {
      diameter: { min: 0.1, max: 0.22, estimated: 0.16 },
      magnitude: 22.0
    },
    closeApproaches: [
      {
        date: new Date('2024-03-15'),
        velocity: { kmPerSecond: 18.5, kmPerHour: 66600, milesPerHour: 41376 },
        missDistance: { astronomical: 0.15, kilometers: 22500000, miles: 13975000, lunardDistances: 58.5 },
        relativeVelocity: 18.5
      }
    ]
  },
  {
    nasaId: '2433',
    name: '433 Eros',
    designation: '1898 DQ',
    hazardous: false,
    physicalData: {
      diameter: { min: 7.4, max: 8.4, estimated: 8.1 },
      magnitude: 10.8
    },
    closeApproaches: [
      {
        date: new Date('2026-01-29'),
        velocity: { kmPerSecond: 13.54, kmPerHour: 48744, milesPerHour: 30297 },
        missDistance: { astronomical: 0.179, kilometers: 26800000, miles: 16650000, lunardDistances: 69.7 },
        relativeVelocity: 13.54
      }
    ]
  }
];

async function seedDatabase() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ Connected to MongoDB');

    // Clear existing data (optional)
    // await Asteroid.deleteMany({});
    // console.log('✓ Cleared existing asteroids');

    // Insert sample data
    for (const asteroidData of SAMPLE_ASTEROIDS) {
      const asteroid = new Asteroid(asteroidData);
      asteroid.calculateRiskScore();
      
      await Asteroid.updateOne(
        { nasaId: asteroidData.nasaId },
        asteroid.toObject(),
        { upsert: true }
      );
      
      console.log(`✓ Seeded: ${asteroidData.name}`);
    }

    console.log('\n✅ Database seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('✗ Seeding error:', error.message);
    process.exit(1);
  }
}

seedDatabase();
