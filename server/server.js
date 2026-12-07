require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { connectDB } = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const equipmentRoutes = require('./routes/equipmentRoutes');
const issueRoutes = require('./routes/issueRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount Routes
app.use('/api/equipment', equipmentRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'test') {
  connectDB().then(async () => {
    // Automatically seed initial data if database is empty (e.g. MemoryServer)
    const { Equipment } = require('./models/Equipment');
    const count = await Equipment.countDocuments();
    if (count === 0) {
      console.log('[Startup] Empty database detected, auto-seeding sample college gear and issues...');
      const seedData = require('./seed');
      await seedData();
    }

    app.listen(PORT, () => {
      console.log(`[EquipmentReturn Desk API] Server running on port ${PORT}`);
    });
  });
}

module.exports = app;
