/**
 * Database Functions Test Script
 *
 * Tests all data access functions in /server/db.js
 * Demonstrates getRegions(), getStopsByRegion(), getBusesByStop(), and getArrivals()
 */

import { pool, getRegions, getStopsByRegion, getBusesByStop, getArrivals } from '../server/db.js';

async function testDatabaseFunctions() {
  try {
    console.log('='.repeat(60));
    console.log('Testing Database Access Functions');
    console.log('='.repeat(60));
    console.log();

    // Test 1: Get all regions
    console.log('1. Testing getRegions()...');
    const regions = await getRegions();
    console.log(`   Found ${regions.length} regions:`);
    console.table(regions.slice(0, 10)); // Show first 10 regions
    console.log();

    // Test 2: Get stops by region (use first available region)
    if (regions.length > 0) {
      const testRegionId = regions[0].id;
      console.log(`2. Testing getStopsByRegion("${testRegionId}")...`);
      const stops = await getStopsByRegion(testRegionId);
      console.log(`   Found ${stops.length} stops in region "${testRegionId}":`);
      console.table(stops.slice(0, 10)); // Show first 10 stops
      console.log();

      // Test 3: Get buses by stop (use first available stop)
      if (stops.length > 0) {
        const testStopId = stops[0].id;
        console.log(`3. Testing getBusesByStop("${testStopId}")...`);
        const buses = await getBusesByStop(testStopId);
        console.log(`   Found ${buses.length} bus lines at stop "${testStopId}":`);
        console.table(buses);
        console.log();

        // Test 4: Get arrivals for a bus at this stop
        if (buses.length > 0) {
          const testBusNumber = buses[0].line;
          console.log(`4. Testing getArrivals("${testStopId}", "${testBusNumber}")...`);
          const arrivals = await getArrivals(testStopId, testBusNumber);
          console.log(`   Found ${arrivals.length} upcoming arrivals for bus ${testBusNumber}:`);
          console.table(arrivals);
          console.log();
        }
      }
    }

    console.log('='.repeat(60));
    console.log('✓ All tests completed successfully!');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('Test failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  } finally {
    // Close the database connection pool
    await pool.end();
  }
}

testDatabaseFunctions();
