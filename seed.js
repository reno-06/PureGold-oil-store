const bcrypt = require('bcryptjs');
const pool = require('./db');

const INITIAL_PRODUCTS = [
  { name: 'Fortune Sunlite Refined Sunflower Oil', category: 'Refined Sunflower Oil', volume: '1 L', mrp: 145, discount_pct: 10, stock: 25, image_url: '' },
  { name: 'Saffola Gold Multisource Edible Oil', category: 'Blended / Multisource Oil', volume: '1 L', mrp: 195, discount_pct: 12, stock: 18, image_url: '' },
  { name: 'Dhara Kachi Ghani Mustard Oil', category: 'Cold-Pressed Mustard Oil', volume: '1 L', mrp: 168, discount_pct: 8, stock: 0, image_url: '' },
  { name: 'Figaro Extra Virgin Olive Oil', category: 'Extra Virgin Olive Oil', volume: '500 ml', mrp: 540, discount_pct: 15, stock: 14, image_url: '' },
  { name: 'Freedom Refined Sunflower Oil', category: 'Refined Sunflower Oil', volume: '1 L', mrp: 142, discount_pct: 7, stock: 30, image_url: '' },
  { name: 'Gold Winner Refined Sunflower Oil', category: 'Sunflower Oil', volume: '1 L', mrp: 148, discount_pct: 9, stock: 22, image_url: '' },
  { name: 'Idhayam Gingelly Sesame Oil', category: 'Sesame / Gingelly Oil', volume: '1 L', mrp: 310, discount_pct: 10, stock: 16, image_url: '' },
  { name: 'Parachute 100% Pure Coconut Edible Oil', category: 'Coconut Oil', volume: '1 L', mrp: 185, discount_pct: 5, stock: 28, image_url: '' },
  { name: 'Borges Extra Light Olive Oil', category: 'Olive Oil', volume: '1 L', mrp: 780, discount_pct: 14, stock: 11, image_url: '' },
  { name: 'Mr. Gold Refined Groundnut Oil', category: 'Groundnut Oil', volume: '1 L', mrp: 210, discount_pct: 11, stock: 19, image_url: '' }
];

async function seed() {
  try {
    const ownerHash = await bcrypt.hash('admin123', 10);
    const custHash = await bcrypt.hash('customer123', 10);

    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'owner')
       ON CONFLICT (email) DO NOTHING`,
      ['Store Owner', 'admin@puregold.in', ownerHash]
    );

    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer')
       ON CONFLICT (email) DO NOTHING`,
      ['Reno C R', 'reno@example.com', custHash]
    );

    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer')
       ON CONFLICT (email) DO NOTHING`,
      ['Arjun K', 'arjun@example.com', custHash]
    );

    const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM products');
    if (rows[0].count === 0) {
      for (const p of INITIAL_PRODUCTS) {
        await pool.query(
          `INSERT INTO products (name, category, volume, mrp, discount_pct, stock, image_url)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [p.name, p.category, p.volume, p.mrp, p.discount_pct, p.stock, p.image_url]
        );
      }
      console.log('Seeded 10 edible oil catalog items.');
    } else {
      console.log('Products table already populated; skipping product seed.');
    }

    console.log('Seed completed successfully.');
    console.log('Owner Login: admin@puregold.in / admin123');
    console.log('Customer Login: reno@example.com / customer123');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

seed();
