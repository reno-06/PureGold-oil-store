const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../db');
const { optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const storage = multer.diskStorage({
  destination: path.join(__dirname, '..', 'uploads'),
  filename: (_, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `oil_${Date.now()}_${Math.round(Math.random() * 1e5)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

// READ ALL: Public / Guest sees MRP + stock status; Authenticated users also see member discounts
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products ORDER BY id ASC');
    const isAuthenticated = Boolean(req.user);

    const catalog = rows.map((p) => {
      const mrp = Number(p.mrp);
      const memberPrice = Number((mrp * (1 - p.discount_pct / 100)).toFixed(2));
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        volume: p.volume,
        mrp,
        stock: p.stock,
        in_stock: p.stock > 0,
        image_url: p.image_url,
        discount_pct: isAuthenticated ? p.discount_pct : null,
        member_price: isAuthenticated ? memberPrice : null
      };
    });

    res.json(catalog);
  } catch (err) {
    console.error('Fetch products error:', err);
    res.status(500).json({ error: 'Unable to fetch edible oil catalog.' });
  }
});

// CREATE PRODUCT (Owner Only)
router.post('/', requireRole('owner'), upload.single('image'), async (req, res) => {
  try {
    const { name, category, volume, mrp, discount_pct, stock, image_url } = req.body;
    if (!name || !category || mrp === undefined) {
      return res.status(400).json({ error: 'Product name, category, and MRP are required.' });
    }

    const finalImageUrl = req.file ? `/uploads/${req.file.filename}` : (image_url || '');
    const { rows } = await pool.query(
      `INSERT INTO products (name, category, volume, mrp, discount_pct, stock, image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        name.trim(),
        category.trim(),
        (volume || '1 L').trim(),
        Number(mrp),
        Number(discount_pct || 0),
        Math.max(0, Number(stock || 0)),
        finalImageUrl
      ]
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ error: 'Failed to add product.' });
  }
});

// UPDATE PRODUCT PRICE / OFFER / STOCK / IMAGE (Owner Only)
router.put('/:id', requireRole('owner'), upload.single('image'), async (req, res) => {
  try {
    const { name, category, volume, mrp, discount_pct, stock, image_url } = req.body;
    const finalImageUrl = req.file ? `/uploads/${req.file.filename}` : (image_url !== undefined ? image_url : null);

    const { rows } = await pool.query(
      `UPDATE products
       SET name = COALESCE($1, name),
           category = COALESCE($2, category),
           volume = COALESCE($3, volume),
           mrp = COALESCE($4, mrp),
           discount_pct = COALESCE($5, discount_pct),
           stock = COALESCE($6, stock),
           image_url = COALESCE($7, image_url),
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [
        name ? name.trim() : null,
        category ? category.trim() : null,
        volume ? volume.trim() : null,
        mrp !== undefined ? Number(mrp) : null,
        discount_pct !== undefined ? Number(discount_pct) : null,
        stock !== undefined ? Math.max(0, Number(stock)) : null,
        finalImageUrl,
        req.params.id
      ]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

// DELETE PRODUCT (Owner Only)
router.delete('/:id', requireRole('owner'), async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1', [req.params.id]);
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ message: 'Product removed from catalog.' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ error: 'Cannot delete product (it may be referenced in existing orders).' });
  }
});

module.exports = router;
