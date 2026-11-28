<<<<<<< HEAD
# PureGold-oil-store
=======
# PureGold Oils — Node.js + Express + PostgreSQL Backend

## Quick Start

1. **Create PostgreSQL Database & Tables**
   ```bash
   psql -U postgres -c "CREATE DATABASE puregold_oils;"
   psql -U postgres -d puregold_oils -f schema.sql
   ```

2. **Configure Environment Variables**
   ```bash
   cp .env.example .env
   # Edit .env with your PostgreSQL password
   ```

3. **Install Dependencies & Seed Initial Data**
   ```bash
   npm install
   npm run seed
   ```

4. **Start the Server**
   ```bash
   npm start
   ```
   Open `http://localhost:5000` in your browser.
>>>>>>> development
