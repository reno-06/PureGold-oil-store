const express = require('express');
const pool = require('../db');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// CONCURRENCY-SAFE ATOMIC CHECKOUT (Customer Only)
router.post('/checkout', requireRole('customer'), async (req, res) => {
  const { items } = req.body; // [{ product_id: 1, quantity: 2 }, ...]
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Deterministic sort order prevents deadlocks across concurrent buyers
    const sortedItems = [...items]
      .map((i) => ({ product_id: Number(i.product_id), quantity: Number(i.quantity) }))
      .filter((i) => i.quantity > 0)
      .sort((a, b) => a.product_id - b.product_id);

    if (sortedItems.length === 0) {
      throw new Error('No valid cart quantities provided.');
    }

    let subtotal = 0;
    const verifiedLines = [];

    for (const item of sortedItems) {
      // Row-level lock blocks concurrent buyers from reading stale stock
      const { rows } = await client.query(
        'SELECT id, name, mrp, discount_pct, stock FROM products WHERE id = $1 FOR UPDATE',
        [item.product_id]
      );

      if (rows.length === 0) {
        throw new Error(`Product ID ${item.product_id} no longer exists.`);
      }

      const product = rows[0];
      if (product.stock < item.quantity) {
        throw new Error(
          product.stock === 0
            ? `${product.name} just went Out of Stock!`
            : `Only ${product.stock} unit(s) left for ${product.name}.`
        );
      }

      const unitPrice = Number((Number(product.mrp) * (1 - product.discount_pct / 100)).toFixed(2));
      subtotal += unitPrice * item.quantity;

      await client.query(
        'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
        [item.quantity, product.id]
      );

      verifiedLines.push({
        product_id: product.id,
        name: product.name,
        quantity: item.quantity,
        unit_price_paid: unitPrice
      });
    }

    const offerRes = await client.query('SELECT * FROM store_offers WHERE id = 1');
    const offer = offerRes.rows[0];
    const thresholdDiscount =
      offer && offer.is_active && subtotal >= Number(offer.min_order_amount)
        ? Number(offer.flat_discount)
        : 0;

    const finalTotal = Math.max(0, Number((subtotal - thresholdDiscount).toFixed(2)));

    const orderRes = await client.query(
      `INSERT INTO orders (user_id, subtotal, threshold_discount, final_total)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [req.user.id, subtotal, thresholdDiscount, finalTotal]
    );
    const order = orderRes.rows[0];

    for (const line of verifiedLines) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price_paid)
         VALUES ($1, $2, $3, $4)`,
        [order.id, line.product_id, line.quantity, line.unit_price_paid]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Order placed successfully!',
      order: {
        id: order.id,
        subtotal,
        threshold_discount: thresholdDiscount,
        final_total: finalTotal,
        created_at: order.created_at,
        items: verifiedLines
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(409).json({ error: err.message });
  } finally {
    client.release();
  }
});

// CUSTOMER ORDER HISTORY
router.get('/my-orders', requireRole('customer'), async (req, res) => {
  try {
    const { rows: orders } = await pool.query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );

    for (const order of orders) {
      const { rows: items } = await pool.query(
        `SELECT oi.quantity, oi.unit_price_paid, p.name
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = $1`,
        [order.id]
      );
      order.items = items;
    }

    res.json(orders);
  } catch (err) {
    console.error('Fetch customer orders error:', err);
    res.status(500).json({ error: 'Unable to fetch order history.' });
  }
});

// OWNER ALL ORDERS & REVENUE SUMMARY
router.get('/all', requireRole('owner'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.id, o.subtotal, o.threshold_discount, o.final_total, o.created_at,
              u.name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('Fetch all orders error:', err);
    res.status(500).json({ error: 'Unable to fetch store orders.' });
  }
});

module.exports = router;
