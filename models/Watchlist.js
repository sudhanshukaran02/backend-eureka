import mongoose from 'mongoose';

const watchlistSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    asteroidId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asteroid',
      required: true
    },
    nasaId: {
      type: String,
      required: true
    },
    asteroidName: String,
    tags: [String], // Custom tags like 'dangerous', 'interesting', 'research'
    notes: String,
    alertSettings: {
      enabled: { type: Boolean, default: true },
      approachAlert: { type: Boolean, default: true }, // Alert on close approach
      riskScoreThreshold: { type: String, default: 'medium' }, // low, medium, high, critical
      minDistance: Number, // in km
      maxDistance: Number, // in km
      notificationMethods: {
        dashboard: { type: Boolean, default: true },
        email: { type: Boolean, default: false },
        sms: { type: Boolean, default: false }
      }
    },
    trackingMetrics: {
      daysSinceAdded: { type: Number, default: 0 },
      alertsTriggered: { type: Number, default: 0 },
      lastAlertDate: Date,
      viewCount: { type: Number, default: 0 },
      lastViewedDate: Date
    },
    customThresholds: {
      diameterMin: Number, // in km
      velocityMax: Number, // in km/s
      approachDateRange: {
        start: Date,
        end: Date
      }
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },
    isActive: { type: Boolean, default: true },
    addedAt: { type: Date, default: Date.now },
    remindersSent: [
      {
        date: Date,
        type: String, // 'initial', '1week', '24hours', '1hour', 'closest'
        status: String // 'sent', 'failed', 'pending'
      }
    ]
  },
  { timestamps: true }
);

// Compound index for efficient user watchlist queries
watchlistSchema.index({ userId: 1, asteroidId: 1 }, { unique: true });
watchlistSchema.index({ userId: 1, isActive: 1 });

// Method to check if alert should trigger
watchlistSchema.methods.shouldTriggerAlert = function (asteroidData) {
  if (!this.alertSettings.enabled) return false;

  const { missDistance, velocity } = asteroidData;
  const { minDistance, maxDistance, riskScoreThreshold } = this.alertSettings;

  // Check distance constraints
  if (minDistance && missDistance < minDistance) return false;
  if (maxDistance && missDistance > maxDistance) return true;

  // Check risk score threshold
  if (riskScoreThreshold && asteroidData.riskScore) {
    const thresholdMap = { low: 25, medium: 50, high: 75, critical: 100 };
    if (asteroidData.riskScore.value >= thresholdMap[riskScoreThreshold]) {
      return true;
    }
  }

  return false;
};

export default mongoose.model('Watchlist', watchlistSchema);
