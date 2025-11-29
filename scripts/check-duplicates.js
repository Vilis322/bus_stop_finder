/**
 * Diagnostic script to check for duplicate stops
 */

import { pool } from '../server/db.js';

async function checkDuplicates() {
  try {
    console.log('Checking for duplicate stops...\n');

    // Get all regions
    const [regions] = await pool.query(
      'SELECT DISTINCT region FROM kyrylo_pryiomyshev_stops WHERE region IS NOT NULL ORDER BY region LIMIT 3'
    );

    for (const regionRow of regions) {
      const region = regionRow.region;
      console.log(`\nRegion: ${region}`);
      console.log('='.repeat(60));

      // Check for duplicates in this region
      const [duplicates] = await pool.query(
        `SELECT stop_id, stop_name, COUNT(*) as count
         FROM kyrylo_pryiomyshev_stops
         WHERE region = ?
         GROUP BY stop_id
         HAVING count > 1
         ORDER BY count DESC
         LIMIT 10`,
        [region]
      );

      if (duplicates.length === 0) {
        console.log('✓ No duplicates found');
      } else {
        console.log(`Found ${duplicates.length} stops with duplicates:`);
        console.table(duplicates);

        // Show details of first duplicate
        if (duplicates.length > 0) {
          const stopId = duplicates[0].stop_id;
          console.log(`\nDetails for stop_id "${stopId}":`);
          const [details] = await pool.query(
            'SELECT * FROM kyrylo_pryiomyshev_stops WHERE stop_id = ? AND region = ?',
            [stopId, region]
          );
          console.table(details);
        }
      }
    }

    // Test the actual query used in getStopsByRegion
    console.log('\n' + '='.repeat(60));
    console.log('Testing getStopsByRegion query for first region...');
    console.log('='.repeat(60));

    if (regions.length > 0) {
      const testRegion = regions[0].region;
      const [stops] = await pool.query(
        `SELECT
           stop_id,
           MIN(stop_name) as stop_name,
           MIN(stop_lat) as stop_lat,
           MIN(stop_lon) as stop_lon
         FROM kyrylo_pryiomyshev_stops
         WHERE region = ?
         GROUP BY stop_id
         ORDER BY stop_name
         LIMIT 20`,
        [testRegion]
      );

      console.log(`\nFirst 20 stops for region "${testRegion}":`);
      console.table(stops);

      // Check if there are any duplicates in the result
      const stopIds = stops.map(s => s.stop_id);
      const uniqueStopIds = [...new Set(stopIds)];

      if (stopIds.length === uniqueStopIds.length) {
        console.log(`\n✓ Query returns ${stops.length} unique stops (no duplicates)`);
      } else {
        console.log(`\n✗ WARNING: Query returned duplicates!`);
        console.log(`  Total: ${stopIds.length}, Unique: ${uniqueStopIds.length}`);
      }
    }

  } catch (error) {
    console.error('Error:', error.message);
    console.error(error);
  } finally {
    await pool.end();
  }
}

checkDuplicates();
