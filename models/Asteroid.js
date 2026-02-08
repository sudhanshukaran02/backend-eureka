import mongoose from 'mongoose';

const asteroidSchema = new mongoose.Schema(
  {
    nasaId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      index: true
    },
    designation: String,
    physicalData: {
      diameter: {
        min: Number,
        max: Number,
        estimated: Number, // in km
        confidence: Number // 0-100%
      },
      albedo: Number, // brightness property
      magnitude: Number, // absolute magnitude
      mass: Number // in kg
    },
    orbital: {
      semiMajorAxis: Number,
      eccentricity: Number,
      inclinationAngle: Number,
      meanAnomaly: Number,
      argumentOfPerihelion: Number,
      timeAtPerihelion: Date
    },
    closeApproaches: [
      {
        date: Date,
        velocity: {
          kmPerSecond: Number,
          kmPerHour: Number,
          milesPerHour: Number
        },
        missDistance: {
          astronomical: Number, // in AU
          kilometers: Number,
          miles: Number,
          lunardDistances: Number
        },
        relativeVelocity: Number,
        isClosest: Boolean
      }
    ],
    hazardous: {
      type: Boolean,
      default: false,
      index: true
    },
    riskScore: {
      value: { type: Number, default: 0 },
      category: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'low' },
      lastCalculated: Date,
      reasoning: String
    },
    discoveryDate: Date,
    discoverer: String,
    firstObservationDate: Date,
    lastObservationDate: Date,
    observationCount: Number,
    isPotentiallyHazardous: Boolean,
    pha: Boolean, // Potentially Hazardous Asteroid flag
    trackingStatus: {
      type: String,
      enum: ['active', 'inactive', 'lost', 'recovered'],
      default: 'active'
    },
    lastUpdated: { type: Date, default: Date.now },
    externalReferences: {
      jpl: String,
      cneos: String,
      wikipedia: String
    },
    dataSource: {
      type: String,
      default: 'NASA_NEOWS',
      enum: ['NASA_NEOWS', 'ESA', 'JAXA']
    }
  },
  { timestamps: true }
);

// Index for efficient querying
asteroidSchema.index({ hazardous: 1, 'riskScore.value': -1 });
asteroidSchema.index({ 'closeApproaches.date': 1 });

// Method to determine risk level based on multiple factors
asteroidSchema.methods.calculateRiskScore = function () {
  let score = 0;
  let reasoning = [];

  // Factor 1: Hazardous flag (base 30 points)
  if (this.hazardous) {
    score += 30;
    reasoning.push('Flagged as potentially hazardous');
  }

  // Factor 2: Diameter size (max 25 points)
  if (this.physicalData?.estimated) {
    const diameter = this.physicalData.estimated;
    if (diameter > 1) {
      score += 25;
      reasoning.push(`Large diameter: ${diameter}km`);
    } else if (diameter > 0.5) {
      score += 15;
    } else if (diameter > 0.1) {
      score += 5;
    }
  }

  // Factor 3: Closest approach distance (max 30 points)
  if (this.closeApproaches?.length > 0) {
    const closestMiss = Math.min(...this.closeApproaches.map(ca => ca.missDistance.kilometers || Infinity));
    if (closestMiss < 1000000) { // Less than 1 million km
      score += Math.max(0, 30 - (closestMiss / 100000));
      reasoning.push(`Close approach: ${closestMiss.toLocaleString()}km`);
    }
  }

  // Factor 4: Velocity (max 15 points)
  if (this.closeApproaches?.length > 0) {
    const maxVelocity = Math.max(...this.closeApproaches.map(ca => ca.velocity.kmPerSecond || 0));
    if (maxVelocity > 30) {
      score += Math.min(15, maxVelocity / 10);
      reasoning.push(`High velocity: ${maxVelocity.toFixed(2)}km/s`);
    }
  }

  // Cap score at 100
  score = Math.min(100, score);

  // Determine category
  let category = 'low';
  if (score >= 75) category = 'critical';
  else if (score >= 50) category = 'high';
  else if (score >= 25) category = 'medium';

  this.riskScore = {
    value: Math.round(score),
    category,
    lastCalculated: new Date(),
    reasoning: reasoning.join('; ')
  };

  return this.riskScore;
};

export default mongoose.model('Asteroid', asteroidSchema);
