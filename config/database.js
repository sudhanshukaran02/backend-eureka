import mongoose from 'mongoose';

/**
 * Initialize MongoDB connection with retry logic
 * Handles connection failures and automatic reconnection attempts
 */
export const connectDB = async (retries = 5) => {
  try {
    await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
    });
    console.log('✓ MongoDB connection established');
    return mongoose.connection;
  } catch (error) {
    if (retries > 0) {
      console.log(`Retrying MongoDB connection... (${retries} attempts left)`);
      await new Promise(resolve => setTimeout(resolve, 5000));
      return connectDB(retries - 1);
    } else {
      console.error('✗ Failed to connect to MongoDB:', error.message);
      throw error;
    }
  }
};

// Handle connection events
mongoose.connection.on('disconnected', () => {
  console.warn('⚠ MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB error:', err);
});

export default mongoose;
