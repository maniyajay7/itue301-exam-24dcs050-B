require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const connectDB = require('./config/db');
const Customer = require('./models/Customer');
const Hub = require('./models/Hub');
const Parcel = require('./models/Parcel');

const requestLogger = require('./middleware/requestLogger');
const notFoundHandler = require('./middleware/notFoundHandler');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const hubRoutes = require('./routes/hubRoutes');
const parcelRoutes = require('./routes/parcelRoutes');

// Register event-driven notification listener once at startup
require('./listeners/notificationListener');

if (!process.env.JWT_SECRET) {
  console.error('[STARTUP] Fatal: JWT_SECRET environment variable is required.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(helmet());

const allowedOrigins = (
  process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173'
)
  .split(',')
  .map((item) => item.trim());

// Middleware pipeline: requestLogger -> cors -> json parser -> routers -> 404 -> errorHandler
app.use(requestLogger);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    exposedHeaders: ['X-Cache'],
  })
);
app.use(express.json({ limit: '16kb' }));

app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({ success: true, service: 'SwiftParcel API v1' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/hubs', hubRoutes);
app.use('/api/v1/parcels', parcelRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDB(process.env.MONGO_URI);
    await Promise.all([Customer.init(), Hub.init(), Parcel.init()]);

    app.listen(PORT, () => {
      console.log(`[SERVER] SwiftParcel API listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[STARTUP] Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
