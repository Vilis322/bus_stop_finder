/**
 * GTFS Full Import Script
 *
 * Imports routes, trips, and stop_times from GTFS files into MySQL.
 * Database credentials are loaded from environment variables.
 *
 * Usage: npm run import:gtfs path/to/gtfs/folder
 */

import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse';
import { pool } from '../server/db.js';

// Get folder path from command line arguments
const gtfsFolder = process.argv[2];

if (!gtfsFolder) {
  console.error('Error: Please provide a path to GTFS folder');
  console.error('Usage: node scripts/import-gtfs.js path/to/gtfs/folder');
  process.exit(1);
}

// Check if folder exists
if (!fs.existsSync(gtfsFolder)) {
  console.error(`Error: Folder not found: ${gtfsFolder}`);
  process.exit(1);
}

/**
 * Import a GTFS CSV file into a table
 */
async function importGTFSFile(fileName, tableName, fieldMapping) {
  const filePath = path.join(gtfsFolder, fileName);

  if (!fs.existsSync(filePath)) {
    console.warn(`⚠ File not found: ${fileName}, skipping...`);
    return 0;
  }

  console.log(`\nImporting ${fileName} into ${tableName}...`);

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

  console.log(`Found ${records.length} records`);

  if (records.length === 0) {
    return 0;
  }

  // Delete existing data (use DELETE instead of TRUNCATE to avoid FK constraint issues)
  console.log(`Clearing existing data from ${tableName}...`);
  await pool.query(`DELETE FROM ${tableName}`);

  // Prepare insert statement
  const fields = Object.keys(fieldMapping);
  const placeholders = fields.map(() => '?').join(', ');
  const insertSQL = `INSERT INTO ${tableName} (${fields.join(', ')}) VALUES (${placeholders})`;

  let importedCount = 0;
  const BATCH_SIZE = 500;

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);

    for (const record of batch) {
      const values = fields.map(field => {
        const csvField = fieldMapping[field];
        return record[csvField] || null;
      });

      await pool.query(insertSQL, values);
      importedCount++;
    }

    console.log(`Imported ${importedCount} records...`);
  }

  return importedCount;
}

async function importGTFS() {
  try {
    console.log('='.repeat(60));
    console.log('GTFS Import Script');
    console.log('='.repeat(60));
    console.log(`Source folder: ${gtfsFolder}\n`);

    // Disable foreign key checks temporarily for faster import
    console.log('Disabling foreign key checks...');
    await pool.query('SET FOREIGN_KEY_CHECKS = 0');

    let totalImported = 0;

    // IMPORTANT: Import in correct order to satisfy foreign key constraints
    // Order: routes → trips → stop_times (routes must exist before trips reference them)

    // 1. Import routes FIRST (no dependencies)
    const routesCount = await importGTFSFile('routes.txt', 'kyrylo_pryiomyshev_routes', {
      route_id: 'route_id',
      route_short_name: 'route_short_name',
      route_long_name: 'route_long_name',
      route_type: 'route_type',
      route_color: 'route_color',
      route_text_color: 'route_text_color'
    });
    totalImported += routesCount;

    // 2. Import trips
    const tripsCount = await importGTFSFile('trips.txt', 'kyrylo_pryiomyshev_trips', {
      trip_id: 'trip_id',
      route_id: 'route_id',
      service_id: 'service_id',
      trip_headsign: 'trip_headsign',
      direction_id: 'direction_id',
      block_id: 'block_id',
      shape_id: 'shape_id'
    });
    totalImported += tripsCount;

    // 3. Import stop_times
    const stopTimesCount = await importGTFSFile('stop_times.txt', 'kyrylo_pryiomyshev_stop_times', {
      trip_id: 'trip_id',
      stop_id: 'stop_id',
      arrival_time: 'arrival_time',
      departure_time: 'departure_time',
      stop_sequence: 'stop_sequence',
      stop_headsign: 'stop_headsign',
      pickup_type: 'pickup_type',
      drop_off_type: 'drop_off_type'
    });
    totalImported += stopTimesCount;

    // Re-enable foreign key checks
    console.log('\nRe-enabling foreign key checks...');
    await pool.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('\n' + '='.repeat(60));
    console.log(`✓ GTFS import completed!`);
    console.log(`Total records imported: ${totalImported}`);
    console.log(`  - Routes: ${routesCount}`);
    console.log(`  - Trips: ${tripsCount}`);
    console.log(`  - Stop times: ${stopTimesCount}`);
    console.log('='.repeat(60));

  } catch (error) {
    // Re-enable foreign key checks even on error
    try {
      await pool.query('SET FOREIGN_KEY_CHECKS = 1');
    } catch (fkError) {
      console.error('Failed to re-enable foreign key checks:', fkError.message);
    }

    console.error('Import failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

importGTFS();
