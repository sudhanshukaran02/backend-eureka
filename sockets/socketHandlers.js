import Alert from '../models/Alert.js';

/**
 * Socket.io event handlers for real-time communication
 * Manages user connections, alerts, and live notifications
 */

export const setupSocketHandlers = (io) => {
  io.on('connection', (socket) => {
    console.log(`✓ User connected: ${socket.id}`);

    /**
     * Event: user-join
     * User joins their personal room for receiving alerts
     */
    socket.on('user-join', (userId) => {
      socket.join(`user_${userId}`);
      console.log(`📍 User ${userId} joined personal room`);
    });

    /**
     * Event: subscribe-asteroid
     * User subscribes to real-time updates for specific asteroid
     */
    socket.on('subscribe-asteroid', (asteroidId) => {
      socket.join(`asteroid_${asteroidId}`);
      socket.emit('subscribed', {
        asteroidId,
        message: `Subscribed to ${asteroidId} updates`
      });
      console.log(`📍 Socket ${socket.id} subscribed to asteroid ${asteroidId}`);
    });

    /**
     * Event: unsubscribe-asteroid
     * User unsubscribes from asteroid updates
     */
    socket.on('unsubscribe-asteroid', (asteroidId) => {
      socket.leave(`asteroid_${asteroidId}`);
      console.log(`📍 Socket ${socket.id} unsubscribed from asteroid ${asteroidId}`);
    });

    /**
     * Event: get-live-alerts
     * Request live alerts for a specific user
     */
    socket.on('get-live-alerts', async (userId) => {
      try {
        const recentAlerts = await Alert.find({ userId })
          .sort({ createdAt: -1 })
          .limit(10);

        socket.emit('live-alerts', {
          alerts: recentAlerts.map(a => a.formatForDisplay())
        });
      } catch (error) {
        console.error('Error fetching live alerts:', error);
        socket.emit('error', { message: 'Failed to fetch alerts' });
      }
    });

    /**
     * Event: alert-read
     * User marks an alert as read
     */
    socket.on('alert-read', async (alertId) => {
      try {
        const alert = await Alert.findById(alertId);
        if (alert) {
          await alert.markAsRead();
          io.emit('alert-status-updated', {
            alertId,
            isRead: true,
            readAt: alert.readAt
          });
        }
      } catch (error) {
        console.error('Error marking alert as read:', error);
      }
    });

    /**
     * Event: health-check
     * Periodic health check from client
     */
    socket.on('health-check', () => {
      socket.emit('health-check-response', {
        timestamp: new Date(),
        status: 'ok'
      });
    });

    /**
     * Event: disconnect
     * Clean up when user disconnects
     */
    socket.on('disconnect', () => {
      console.log(`✗ User disconnected: ${socket.id}`);
    });

    /**
     * Error handling
     */
    socket.on('error', (error) => {
      console.error(`Socket error for ${socket.id}:`, error);
    });
  });

  console.log('✓ Socket.io handlers initialized');
};

/**
 * Broadcast new alert to specific user in real-time
 */
export const broadcastAlert = (io, userId, alert) => {
  io.to(`user_${userId}`).emit('new-alert', {
    id: alert._id,
    type: alert.alertType,
    severity: alert.severity,
    message: alert.message,
    timestamp: alert.createdAt,
    icon: alert.getIconForType()
  });
};

/**
 * Broadcast asteroid update to all subscribers
 */
export const broadcastAsteroidUpdate = (io, asteroidId, updateData) => {
  io.to(`asteroid_${asteroidId}`).emit('asteroid-update', {
    asteroidId,
    ...updateData,
    timestamp: new Date()
  });
};

/**
 * Broadcast global alert to all connected users
 */
export const broadcastGlobalAlert = (io, alertData) => {
  io.emit('global-alert', {
    ...alertData,
    timestamp: new Date()
  });
};

export default setupSocketHandlers;
