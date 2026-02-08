import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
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
    nasaId: String,
    asteroidName: String,
    alertType: {
      type: String,
      enum: ['close_approach', 'risk_update', 'milestone', 'discovery', 'custom'],
      default: 'close_approach',
      index: true
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'info'
    },
    data: {
      approachDate: Date,
      missDistance: Number, // in km
      velocity: Number, // in km/s
      riskScore: Number,
      riskCategory: String
    },
    message: String,
    description: String,
    isRead: { type: Boolean, default: false },
    readAt: Date,
    isActionable: Boolean,
    recommendedAction: String,
    deliveryStatus: {
      dashboard: { type: String, enum: ['pending', 'delivered', 'failed'], default: 'pending' },
      email: { type: String, enum: ['pending', 'delivered', 'failed', 'skipped'], default: 'skipped' },
      sms: { type: String, enum: ['pending', 'delivered', 'failed', 'skipped'], default: 'skipped' },
      websocket: { type: String, enum: ['pending', 'delivered', 'failed'], default: 'pending' }
    },
    deliveryTimestamps: {
      dashboard: Date,
      email: Date,
      sms: Date,
      websocket: Date
    },
    metadata: {
      source: String, // 'scheduled', 'realtime', 'manual'
      priority: { type: Number, default: 0 }, // for sorting/ordering
      expiresAt: Date,
      tags: [String]
    },
    createdAt: { type: Date, default: Date.now, index: true },
    scheduledFor: Date // If alert is scheduled for future delivery
  },
  { timestamps: true }
);

// Indexes for efficient queries
alertSchema.index({ userId: 1, isRead: 1 });
alertSchema.index({ userId: 1, createdAt: -1 });
alertSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 }); // Auto-delete after 30 days

// Method to mark alert as read
alertSchema.methods.markAsRead = async function () {
  this.isRead = true;
  this.readAt = new Date();
  return this.save();
};

// Method to check if alert is expired
alertSchema.methods.isExpired = function () {
  if (this.metadata?.expiresAt) {
    return new Date() > this.metadata.expiresAt;
  }
  // Default expiration: 30 days
  return new Date() - this.createdAt > 30 * 24 * 60 * 60 * 1000;
};

// Method to format alert for user display
alertSchema.methods.formatForDisplay = function () {
  return {
    id: this._id,
    type: this.alertType,
    severity: this.severity,
    title: `${this.asteroidName} - ${this.alertType.replace(/_/g, ' ').toUpperCase()}`,
    message: this.message,
    description: this.description,
    data: this.data,
    isRead: this.isRead,
    createdAt: this.createdAt,
    icon: this.getIconForType()
  };
};

// Helper method to determine icon based on alert type
alertSchema.methods.getIconForType = function () {
  const iconMap = {
    close_approach: '⚠️',
    risk_update: '📊',
    milestone: '🎯',
    discovery: '🔍',
    custom: '📌'
  };
  return iconMap[this.alertType] || '🔔';
};

export default mongoose.model('Alert', alertSchema);
