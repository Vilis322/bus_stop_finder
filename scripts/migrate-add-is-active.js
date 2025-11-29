import mysql from 'mysql2/promise';
import { dbConfig } from '../server/config.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function applyMigration() {
  const connection = await mysql.createConnection(dbConfig);

  try {
    console.log('Starting migration: Add is_active column to filter inactive stops\n');

    // Step 1: Add is_active column
    console.log('[1/4] Adding is_active column...');
    try {
      await connection.query(`
        ALTER TABLE kyrylo_pryiomyshev_stops
        ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1
        COMMENT 'Flag indicating if stop is active and usable (1=active, 0=inactive)'
      `);
      console.log('  ✓ Column added successfully\n');
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME') {
        console.log('  ⚠ Column already exists, skipping\n');
      } else {
        throw err;
      }
    }

    // Step 2: Mark inactive stops
    console.log('[2/4] Marking inactive stops...');
    const [updateResult] = await connection.query(`
      UPDATE kyrylo_pryiomyshev_stops
      SET is_active = 0
      WHERE
        LOWER(COALESCE(stop_name, '')) LIKE '%peatus puudub%'
        OR LOWER(COALESCE(stop_desc, '')) LIKE '%peatus puudub%'
        OR LOWER(COALESCE(stop_name, '')) LIKE '%likvideerit%'
        OR LOWER(COALESCE(stop_desc, '')) LIKE '%likvideerit%'
        OR LOWER(COALESCE(stop_name, '')) LIKE '%ei ole kasutusel%'
        OR LOWER(COALESCE(stop_desc, '')) LIKE '%ei ole kasutusel%'
        OR LOWER(COALESCE(stop_name, '')) LIKE '%persp%'
        OR LOWER(COALESCE(stop_desc, '')) LIKE '%persp%'
    `);
    console.log(`  ✓ Marked ${updateResult.affectedRows} stops as inactive\n`);

    // Step 3: Add index on is_active
    console.log('[3/4] Adding index on is_active...');
    try {
      await connection.query(`
        CREATE INDEX idx_is_active
        ON kyrylo_pryiomyshev_stops(is_active)
      `);
      console.log('  ✓ Index created successfully\n');
    } catch (err) {
      if (err.code === 'ER_DUP_KEYNAME') {
        console.log('  ⚠ Index already exists, skipping\n');
      } else {
        throw err;
      }
    }

    // Step 4: Add composite index for region + is_active
    console.log('[4/4] Adding composite index on region + is_active...');
    try {
      await connection.query(`
        CREATE INDEX idx_region_active
        ON kyrylo_pryiomyshev_stops(region, is_active)
      `);
      console.log('  ✓ Composite index created successfully\n');
    } catch (err) {
      if (err.code === 'ER_DUP_KEYNAME') {
        console.log('  ⚠ Composite index already exists, skipping\n');
      } else {
        throw err;
      }
    }

    // Verification
    console.log('Migration completed! Running verification...\n');

    const [totalCount] = await connection.query(
      'SELECT COUNT(*) as count FROM kyrylo_pryiomyshev_stops'
    );
    console.log(`Total stops: ${totalCount[0].count}`);

    const [activeCount] = await connection.query(
      'SELECT COUNT(*) as count FROM kyrylo_pryiomyshev_stops WHERE is_active = 1'
    );
    console.log(`Active stops: ${activeCount[0].count}`);

    const [inactiveCount] = await connection.query(
      'SELECT COUNT(*) as count FROM kyrylo_pryiomyshev_stops WHERE is_active = 0'
    );
    console.log(`Inactive stops: ${inactiveCount[0].count}`);

    console.log('\n✅ Migration successful!');
    console.log(`${inactiveCount[0].count} stops have been marked as inactive and will be hidden from the UI.`);

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

applyMigration();
