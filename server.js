const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/offers', require('./routes/offers'));
app.use('/api/orders', require('./routes/orders'));

app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', service: 'PureGold Oils PostgreSQL API' });
});

app.listen(PORT, () => {
  console.log(`PureGold Oils Backend running at http://localhost:${PORT}`);
});
