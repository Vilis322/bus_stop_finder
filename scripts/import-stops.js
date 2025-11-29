/**
 * GTFS Stops Import Script
 *
 * Imports all columns from GTFS stops.txt into the kyrylo_pryiomyshev_stops MySQL table.
 * Database credentials are loaded from environment variables (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME).
 *
 * Usage: npm run import:stops path/to/stops.txt
 */

import fs from 'fs';
import { parse } from 'csv-parse';
import { pool } from '../server/db.js';

// Get file path from command line arguments
const filePath = process.argv[2];

if (!filePath) {
  console.error('Error: Please provide a path to stops.txt file');
  console.error('Usage: node scripts/import-stops.js path/to/stops.txt');
  process.exit(1);
}

// Check if file exists
if (!fs.existsSync(filePath)) {
  console.error(`Error: File not found: ${filePath}`);
  process.exit(1);
}

async function importStops() {
  let importedCount = 0;

  try {
    console.log(`Reading stops from: ${filePath}`);

    // Parse CSV file
    const records = [];
    const parser = fs
      .createReadStream(filePath)
      .pipe(parse({
        columns: true,
        skip_empty_lines: true,
        trim: true
      }));

    for await (const record of parser) {
      records.push(record);
    }

    console.log(`Found ${records.length} stops to import`);

    // Truncate existing data to avoid duplicates
    console.log('Clearing existing data from table...');
    await pool.query('TRUNCATE TABLE kyrylo_pryiomyshev_stops');
    console.log('✓ Table cleared\n');

    // Prepare insert statement for all GTFS columns
    const insertSQL = `
      INSERT INTO kyrylo_pryiomyshev_stops
      (stop_id, stop_code, stop_name, stop_lat, stop_lon, zone_id, alias, stop_area, stop_desc, lest_x, lest_y, zone_name, authority, region)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    // Use batch insert for better performance
    const BATCH_SIZE = 500;

    for (let i = 0; i < records.length; i += BATCH_SIZE) {
      const batch = records.slice(i, i + BATCH_SIZE);

      // Insert each record in the batch
      for (const record of batch) {
        // Map all CSV columns to database fields
        const values = [
          record.stop_id || null,
          record.stop_code || null,
          record.stop_name || null,
          record.stop_lat || null,
          record.stop_lon || null,
          record.zone_id || null,
          record.alias || null,
          record.stop_area || null,
          record.stop_desc || null,
          record.lest_x || null,
          record.lest_y || null,
          record.zone_name || null,
          record.authority || null,
          record.authority || null  // region = authority for consistency
        ];

        await pool.query(insertSQL, values);
        importedCount++;
      }

      // Log progress every batch
      console.log(`Imported ${importedCount} stops...`);
    }

    console.log(`\n✓ Successfully imported ${importedCount} stops`);

    // Verify by selecting first 10 rows
    console.log('\nFirst 10 stops in database:');
    const [rows] = await pool.query('SELECT * FROM kyrylo_pryiomyshev_stops LIMIT 10');
    console.table(rows);

  } catch (error) {
    console.error('Import failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

importStops();
