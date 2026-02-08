// ⭐ MUST BE FIRST — Load environment variables
import 'dotenv/config';

import express from 'express';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';

// Routes
import authRoutes from './routes/authRoutes.js';
import asteroidRoutes from './routes/asteroidRoutes.js';
import watchlistRoutes from './routes/watchlistRoutes.js';
import alertRoutes from './routes/alertRoutes.js';

// Services
import { initializeNASADataFeed } from './services/nasaService.js';
import { initializeAlertScheduler } from './services/alertService.js';
import { setupSocketHandlers } from './sockets/socketHandlers.js';

//////////////////////////////////////////////////////////////
// ✅ FAIL FAST (Senior Practice)
//////////////////////////////////////////////////////////////

if (!process.env.NASA_API_KEY) {
  throw new Error("❌ NASA_API_KEY missing in .env");
}

if (!process.env.MONGO_URI && !process.env.MONGODB_URI) {
  throw new Error("❌ MongoDB URI missing in .env");
}

//////////////////////////////////////////////////////////////

const app = express();
const server = http.createServer(app);

//////////////////////////////////////////////////////////////
// ✅ CORS CONFIG (VERY IMPORTANT)
//////////////////////////////////////////////////////////////

const allowedOrigins = [
  'http://localhost:5173', // Vite
  'http://localhost:3000'  // CRA fallback
];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

//////////////////////////////////////////////////////////////
// ✅ SECURITY + MIDDLEWARE
//////////////////////////////////////////////////////////////

app.use(
  helmet({
    crossOriginResourcePolicy: false, // ⭐ Prevents socket blocking
  })
);

app.use(compression());
app.use(morgan('combined'));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

//////////////////////////////////////////////////////////////
// ✅ SOCKET.IO (MATCH CORS!)
//////////////////////////////////////////////////////////////

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

setupSocketHandlers(io);

//////////////////////////////////////////////////////////////
// ✅ DATABASE
//////////////////////////////////////////////////////////////

mongoose
  .connect(process.env.MONGO_URI || process.env.MONGODB_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch((err) => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });

//////////////////////////////////////////////////////////////
// ✅ ROUTES
//////////////////////////////////////////////////////////////

app.use('/api/auth', authRoutes);
app.use('/api/asteroids', asteroidRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/alerts', alertRoutes);

//////////////////////////////////////////////////////////////
// ✅ HEALTH CHECK (Recruiters LOVE this)
//////////////////////////////////////////////////////////////

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date()
  });
});

//////////////////////////////////////////////////////////////
// ✅ GLOBAL ERROR HANDLER
//////////////////////////////////////////////////////////////

app.use((err, req, res, next) => {
  console.error('🔥 Server Error:', err.stack);

  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

//////////////////////////////////////////////////////////////
// ✅ BACKGROUND SERVICES
//////////////////////////////////////////////////////////////

initializeNASADataFeed();
initializeAlertScheduler(io);

//////////////////////////////////////////////////////////////
// ✅ START SERVER
//////////////////////////////////////////////////////////////

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`🚀 Cosmic Watch Backend running on port ${PORT}`);
});

//////////////////////////////////////////////////////////////

export { app, io };
