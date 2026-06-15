require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { sequelize } = require('./models');
const errorHandler = require('./middleware/errorHandler');
const authenticate = require('./middleware/authenticate');
const checkSubscription = require('./middleware/checkSubscription');

const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map((o) => o.trim());

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
}));
app.use(cookieParser());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/superadmin', require('./routes/superadmin'));
app.use('/api/suppliers', authenticate, checkSubscription, require('./routes/suppliers'));
app.use('/api/products', authenticate, checkSubscription, require('./routes/products'));
app.use('/api/purchase-orders', authenticate, checkSubscription, require('./routes/purchaseOrders'));
app.use('/api/invoices', authenticate, checkSubscription, require('./routes/invoices'));
app.use('/api/stock-receipts', authenticate, checkSubscription, require('./routes/stockReceipts'));
app.use('/api/stock-batches', authenticate, checkSubscription, require('./routes/stockBatches'));
app.use('/api/reports', authenticate, checkSubscription, require('./routes/reports'));
app.use('/api/settings', authenticate, checkSubscription, require('./routes/settings'));
app.use('/api/users', require('./routes/users'));

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

sequelize.authenticate()
  .then(() => {
    console.log('Database connected.');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('DB connection failed:', err.message);
    process.exit(1);
  });
