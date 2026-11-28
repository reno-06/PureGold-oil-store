const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// READ STORE-WIDE THRESHOLD OFFER (Logged-in Customers & Owner)
router.get('/', requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM store_offers WHERE id = 1');
    res.json(rows[0] || { min_order_amount: 1500, flat_discount: 200, is_active: true });
  } catch (err) {
    console.error('Fetch offer error:', err);
    res.status(500).json({ error: 'Unable to fetch store offer.' });
  }
});

// UPDATE STORE-WIDE THRESHOLD OFFER (Owner Only)
router.put('/', requireRole('owner'), async (req, res) => {
  try {
    const { min_order_amount, flat_discount, is_active } = req.body;
    const { rows } = await pool.query(
      `UPDATE store_offers
       SET min_order_amount = COALESCE($1, min_order_amount),
           flat_discount = COALESCE($2, flat_discount),
           is_active = COALESCE($3, is_active)
       WHERE id = 1
       RETURNING *`,
      [
        min_order_amount !== undefined ? Number(min_order_amount) : null,
        flat_discount !== undefined ? Number(flat_discount) : null,
        is_active !== undefined ? Boolean(is_active) : null
      ]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error('Update offer error:', err);
    res.status(500).json({ error: 'Failed to update store threshold offer.' });
  }
});

module.exports = router;
