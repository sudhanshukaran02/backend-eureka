import Alert from '../models/Alert.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import express from 'express';

const router = express.Router();

/**
 * GET /api/alerts
 * Get user's alerts with optional filtering
 */
export const getAlerts = async (req, res) => {
  try {
    const { limit = 20, offset = 0, isRead, type } = req.query;

    const query = { userId: req.userId };

    if (isRead !== undefined) {
      query.isRead = isRead === 'true';
    }

    if (type) {
      query.alertType = type;
    }

    const alerts = await Alert.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(offset));

    const totalCount = await Alert.countDocuments(query);
    const unreadCount = await Alert.countDocuments({ userId: req.userId, isRead: false });

    res.status(200).json({
      alerts,
      totalCount,
      unreadCount,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Get alerts error:', error);
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
};

/**
 * GET /api/alerts/:alertId
 * Get single alert details
 */
export const getAlertById = async (req, res) => {
  try {
    const alert = await Alert.findById(req.params.alertId);

    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    if (alert.userId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    res.status(200).json({ alert: alert.formatForDisplay() });
  } catch (error) {
    console.error('Get alert error:', error);
    res.status(500).json({ error: 'Failed to fetch alert' });
  }
};

/**
 * PUT /api/alerts/:alertId/read
 * Mark alert as read
 */
export const markAsRead = async (req, res) => {
  try {
    const alert = await Alert.findById(req.params.alertId);

    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    if (alert.userId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await alert.markAsRead();

    res.status(200).json({ message: 'Alert marked as read' });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ error: 'Failed to mark alert as read' });
  }
};

/**
 * PUT /api/alerts/read-all
 * Mark all alerts as read for user
 */
export const markAllAsRead = async (req, res) => {
  try {
    await Alert.updateMany(
      { userId: req.userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    res.status(200).json({ message: 'All alerts marked as read' });
  } catch (error) {
    console.error('Mark all as read error:', error);
    res.status(500).json({ error: 'Failed to mark alerts as read' });
  }
};

/**
 * DELETE /api/alerts/:alertId
 * Delete a single alert
 */
export const deleteAlert = async (req, res) => {
  try {
    const alert = await Alert.findById(req.params.alertId);

    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }

    if (alert.userId.toString() !== req.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await Alert.deleteOne({ _id: req.params.alertId });

    res.status(200).json({ message: 'Alert deleted' });
  } catch (error) {
    console.error('Delete alert error:', error);
    res.status(500).json({ error: 'Failed to delete alert' });
  }
};

/**
 * GET /api/alerts/stats
 * Get alert statistics
 */
export const getAlertStats = async (req, res) => {
  try {
    const total = await Alert.countDocuments({ userId: req.userId });
    const unread = await Alert.countDocuments({ userId: req.userId, isRead: false });
    const critical = await Alert.countDocuments({ userId: req.userId, severity: 'critical' });
    const warning = await Alert.countDocuments({ userId: req.userId, severity: 'warning' });

    res.status(200).json({
      stats: {
        total,
        unread,
        critical,
        warning,
        info: total - critical - warning
      }
    });
  } catch (error) {
    console.error('Alert stats error:', error);
    res.status(500).json({ error: 'Failed to fetch alert statistics' });
  }
};

router.get('/', verifyToken, getAlerts);
router.get('/stats', verifyToken, getAlertStats);
router.get('/:alertId', verifyToken, getAlertById);
router.put('/:alertId/read', verifyToken, markAsRead);
router.put('/read-all', verifyToken, markAllAsRead);
router.delete('/:alertId', verifyToken, deleteAlert);

export default router;
