import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Please provide a username'],
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: [/^[a-zA-Z0-9_-]+$/, 'Username can only contain alphanumeric characters, underscores, and hyphens']
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      match: [
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
        'Please provide a valid email'
      ]
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: 6,
      select: false // Don't return password by default in queries
    },
    profile: {
      firstName: String,
      lastName: String,
      profilePicture: String,
      bio: String
    },
    preferences: {
      alertsEnabled: { type: Boolean, default: true },
      riskThreshold: { type: String, default: 'medium' }, // low, medium, high, critical
      emailNotifications: { type: Boolean, default: true },
      notificationFrequency: { type: String, default: 'instant' }, // instant, daily, weekly
      theme: { type: String, default: 'dark' }
    },
    subscription: {
      tier: { type: String, enum: ['free', 'pro', 'enterprise'], default: 'free' },
      startDate: Date,
      endDate: Date,
      isActive: { type: Boolean, default: true }
    },
    statistics: {
      asteroidsWatched: { type: Number, default: 0 },
      alertsReceived: { type: Number, default: 0 },
      closestApproach: Number // in km
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare passwords for login
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Method to get public profile (exclude sensitive fields)
userSchema.methods.getPublicProfile = function () {
  const { password, ...publicProfile } = this.toObject();
  return publicProfile;
};

export default mongoose.model('User', userSchema);
