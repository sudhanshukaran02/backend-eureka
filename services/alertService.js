import cron from 'node-cron';
import Alert from '../models/Alert.js';
import Watchlist from '../models/Watchlist.js';
import Asteroid from '../models/Asteroid.js';

/**
 * Alert Service
 * Handles alert creation, scheduling, and delivery
 */

/**
 * Create and send alert to user via multiple channels
 */
export const createAndSendAlert = async (userId, asteroidData, alertType = 'close_approach', io) => {
  try {
    const alert = new Alert({
      userId,
      asteroidId: asteroidData._id,
      nasaId: asteroidData.nasaId,
      asteroidName: asteroidData.name,
      alertType,
      severity: determineSeverity(asteroidData),
      data: {
        approachDate: asteroidData.closeApproaches[0]?.date,
        missDistance: asteroidData.closeApproaches[0]?.missDistance.kilometers,
        velocity: asteroidData.closeApproaches[0]?.velocity.kmPerSecond,
        riskScore: asteroidData.riskScore.value,
        riskCategory: asteroidData.riskScore.category
      },
      message: generateAlertMessage(asteroidData, alertType),
      description: generateAlertDescription(asteroidData),
      isActionable: true,
      recommendedAction: getRecommendedAction(asteroidData),
      metadata: {
        source: 'scheduled',
        priority: asteroidData.riskScore.value,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      }
    });

    await alert.save();

    // Deliver alert through various channels
    await deliverAlert(alert, io);

    return alert;
  } catch (error) {
    console.error('✗ Error creating alert:', error.message);
    throw error;
  }
};

/**
 * Determine alert severity based on asteroid risk
 */
const determineSeverity = (asteroidData) => {
  const riskValue = asteroidData.riskScore?.value || 0;

  if (riskValue >= 75) return 'critical';
  if (riskValue >= 50) return 'warning';
  return 'info';
};

/**
 * Generate human-readable alert message
 */
const generateAlertMessage = (asteroidData, alertType) => {
  const name = asteroidData.name;
  const riskCategory = asteroidData.riskScore?.category || 'unknown';

  switch (alertType) {
    case 'close_approach':
      const distance = asteroidData.closeApproaches[0]?.missDistance.kilometers;
      return `${name} will have a close approach with Earth - Missing by ${(distance / 1000000).toFixed(2)}M km`;

    case 'risk_update':
      return `Risk assessment updated for ${name}: Now categorized as ${riskCategory.toUpperCase()}`;

    case 'discovery':
      return `New potentially hazardous asteroid discovered: ${name}`;

    case 'milestone':
      return `Important milestone reached for ${name}`;

    default:
      return `Alert for asteroid ${name}`;
  }
};

/**
 * Generate detailed alert description
 */
const generateAlertDescription = (asteroidData) => {
  const approach = asteroidData.closeApproaches[0];
  if (!approach) return 'No close approach data available';

  const date = approach.date.toLocaleDateString();
  const distance = (approach.missDistance.kilometers / 1000000).toFixed(2);
  const velocity = approach.velocity.kmPerSecond.toFixed(2);
  const diameter = asteroidData.physicalData?.diameter?.estimated?.toFixed(2) || 'Unknown';

  return `Asteroid ${asteroidData.name} will pass Earth on ${date} at a distance of ${distance}M km. ` +
    `Velocity: ${velocity} km/s. Estimated diameter: ${diameter} km. ` +
    `Risk Category: ${asteroidData.riskScore?.category?.toUpperCase() || 'UNKNOWN'}.`;
};

/**
 * Get recommended action based on asteroid threat level
 */
const getRecommendedAction = (asteroidData) => {
  const riskValue = asteroidData.riskScore?.value || 0;

  if (riskValue >= 75) {
    return 'Monitor closely and consider contacting space agencies';
  }
  if (riskValue >= 50) {
    return 'Review close approach details and consider sharing with scientific community';
  }
  return 'Review asteroid data for research purposes';
};

/**
 * Deliver alert through configured channels
 */
const deliverAlert = async (alert, io) => {
  try {
    // 1. Dashboard delivery (immediate)
    alert.deliveryStatus.dashboard = 'delivered';
    alert.deliveryTimestamps.dashboard = new Date();

    // 2. WebSocket delivery (real-time to connected clients)
    if (io) {
      io.to(`user_${alert.userId}`).emit('alert', {
        id: alert._id,
        type: alert.alertType,
        message: alert.message,
        severity: alert.severity,
        timestamp: alert.createdAt
      });
      alert.deliveryStatus.websocket = 'delivered';
      alert.deliveryTimestamps.websocket = new Date();
    }

    // 3. Email delivery (implement based on your email service)
    // Example: await sendEmailNotification(user.email, alert);
    // alert.deliveryStatus.email = 'delivered';
    // alert.deliveryTimestamps.email = new Date();

    // 4. SMS delivery (implement based on your SMS service)
    // Example: await sendSMSNotification(user.phone, alert);

    await alert.save();
    console.log(`✓ Alert delivered for asteroid ${alert.asteroidName}`);
  } catch (error) {
    console.error('✗ Error delivering alert:', error.message);
    alert.deliveryStatus.dashboard = 'failed';
  }
};

/**
 * Check watched asteroids for close approaches and trigger alerts
 */
const checkWatchedAsteroidsForAlerts = async (io) => {
  try {
    const now = new Date();
    const upcoming24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // Find all active watchlist entries
    const watchedAsteroids = await Watchlist.find({ isActive: true }).populate('asteroidId');

    for (const watch of watchedAsteroids) {
      const asteroid = watch.asteroidId;
      if (!asteroid) continue;

      // Check for upcoming close approaches
      const upcomingApproach = asteroid.closeApproaches.find(
        approach => approach.date >= now && approach.date <= upcoming24Hours
      );

      if (upcomingApproach && watch.alertSettings.approachAlert) {
        // Check if alert should trigger based on custom thresholds
        if (watch.shouldTriggerAlert({
          missDistance: upcomingApproach.missDistance.kilometers,
          velocity: upcomingApproach.velocity.kmPerSecond,
          riskScore: asteroid.riskScore
        })) {
          // Create alert
          await createAndSendAlert(watch.userId, asteroid, 'close_approach', io);

          // Update watchlist metrics
          watch.trackingMetrics.alertsTriggered++;
          watch.trackingMetrics.lastAlertDate = new Date();
          await watch.save();
        }
      }
    }

    console.log('✓ Watched asteroids alert check completed');
  } catch (error) {
    console.error('✗ Error checking watched asteroids:', error.message);
  }
};

/**
 * Create scheduled alerts for hazardous asteroids
 */
const createHazardousAsteroidAlerts = async (io) => {
  try {
    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Find hazardous asteroids with upcoming close approaches
    const hazardousAsteroids = await Asteroid.find({
      hazardous: true,
      'closeApproaches.date': {
        $gte: now,
        $lte: thirtyDaysLater
      },
      'riskScore.value': { $gte: 50 }
    }).limit(100);

    console.log(`📊 Found ${hazardousAsteroids.length} hazardous asteroids with close approaches`);

    for (const asteroid of hazardousAsteroids) {
      // Check if alert already exists for this asteroid
      const existingAlert = await Alert.findOne({
        nasaId: asteroid.nasaId,
        alertType: 'risk_update',
        createdAt: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) }
      });

      if (!existingAlert) {
        // Create a global alert that can be picked up by interested users
        const alert = new Alert({
          userId: null, // Global alert
          asteroidId: asteroid._id,
          nasaId: asteroid.nasaId,
          asteroidName: asteroid.name,
          alertType: 'risk_update',
          severity: determineSeverity(asteroid),
          data: {
            approachDate: asteroid.closeApproaches[0]?.date,
            missDistance: asteroid.closeApproaches[0]?.missDistance.kilometers,
            riskScore: asteroid.riskScore.value,
            riskCategory: asteroid.riskScore.category
          },
          message: generateAlertMessage(asteroid, 'risk_update'),
          metadata: {
            source: 'realtime',
            priority: asteroid.riskScore.value
          }
        });

        await alert.save();

        // Broadcast to all connected users
        if (io) {
          io.emit('global_alert', {
            asteroidName: asteroid.name,
            riskCategory: asteroid.riskScore.category,
            message: alert.message
          });
        }
      }
    }
  } catch (error) {
    console.error('✗ Error creating hazardous asteroid alerts:', error.message);
  }
};

/**
 * Initialize the alert scheduler
 * Runs periodic checks and alert generation
 */
export const initializeAlertScheduler = (io) => {
  // Run checks every hour
  cron.schedule('0 * * * *', () => {
    console.log('⏰ Running scheduled alert checks');
    checkWatchedAsteroidsForAlerts(io);
    createHazardousAsteroidAlerts(io);
  });

  // Run immediately on startup
  checkWatchedAsteroidsForAlerts(io);
  createHazardousAsteroidAlerts(io);

  console.log('✓ Alert scheduler initialized');
};

export default {
  createAndSendAlert,
  initializeAlertScheduler
};
