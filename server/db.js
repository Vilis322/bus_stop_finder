import mysql from 'mysql2/promise';
import { dbConfig } from './config.js';
import { classifyTransportType, getRegionDisplayName, matchesTransportFilter } from './transportClassifier.js';

// Create connection pool
export const pool = mysql.createPool(dbConfig);

// Test database connection
export async function testConnection() {
  try {
    console.log('Testing database connection...');
    console.log('Connecting to:', dbConfig.host);
    const [rows] = await pool.query('SELECT 1 AS ok');
    console.log('Database connection successful:', rows);
    return true;
  } catch (error) {
    console.error('Database connection failed:', error.message);
    console.error('Error code:', error.code);
    console.error('Full error:', error);
    return false;
  }
}

/**
 * Get list of all regions with transport classification
 * @param {string} transportFilter - Optional filter: "city", "regional", "both"
 * @returns {Promise<Array<{id: string, name: string, displayName: string, transportType: string}>>} Array of region objects
 */
export async function getRegions(transportFilter = null) {
  try {
    const [rows] = await pool.query(
      'SELECT DISTINCT region FROM kyrylo_pryiomyshev_stops WHERE region IS NOT NULL ORDER BY region'
    );

    const regions = rows.map(row => ({
      id: row.region,
      name: row.region,  // Keep raw name for internal use
      displayName: getRegionDisplayName(row.region),
      transportType: classifyTransportType(row.region)
    }));

    // Apply transport filter if provided
    if (transportFilter) {
      return regions.filter(region => matchesTransportFilter(region.transportType, transportFilter));
    }

    return regions;
  } catch (error) {
    throw new Error(`Failed to fetch regions: ${error.message}`);
  }
}

/**
 * Get stops by region (GROUP BY stop_id ensures each stop appears once)
 * Only returns active stops (is_active = 1)
 * @param {string} regionId - The region identifier
 * @returns {Promise<Array<{id: string, name: string, code: string, desc: string, area: string, lat: number, lon: number, transportType: string}>>} Array of stops
 */
export async function getStopsByRegion(regionId) {
  try {
    // GROUP BY stop_id: Each stop_id is unique and represents one physical location
    // Note: Multiple stops may have the same name (e.g., opposite sides of street)
    // but different stop_ids and coordinates - this is correct GTFS behavior
    // Filter: is_active = 1 excludes inactive/invalid GTFS stops
    const [rows] = await pool.query(
      `SELECT
         stop_id,
         MIN(stop_name) as stop_name,
         MIN(stop_code) as stop_code,
         MIN(stop_desc) as stop_desc,
         MIN(stop_area) as stop_area,
         MIN(stop_lat) as stop_lat,
         MIN(stop_lon) as stop_lon,
         MIN(region) as region
       FROM kyrylo_pryiomyshev_stops
       WHERE region = ?
         AND is_active = 1
       GROUP BY stop_id
       ORDER BY stop_name, stop_id`,
      [regionId]
    );

    return rows.map(row => ({
      id: row.stop_id,
      name: row.stop_name || '',
      code: row.stop_code || '',
      desc: row.stop_desc || '',
      area: row.stop_area || '',
      lat: parseFloat(row.stop_lat),
      lon: parseFloat(row.stop_lon),
      transportType: classifyTransportType(row.region)
    }));
  } catch (error) {
    throw new Error(`Failed to fetch stops for region ${regionId}: ${error.message}`);
  }
}

/**
 * Get buses for a specific stop (real GTFS implementation)
 * Only returns buses for active stops (is_active = 1)
 * @param {string} stopId - The stop identifier
 * @param {string} transportFilter - Optional filter: "city", "regional", "both"
 * @returns {Promise<Array<{line: string, direction: string, routeId: string, directionId: number, transportType: string}>>} Array of bus lines
 */
export async function getBusesByStop(stopId, transportFilter = null) {
  try {
    // Query GTFS tables to get actual routes serving this stop
    // Join: stop_times -> trips -> routes -> stops (to get region)
    // GROUP BY (route_short_name, direction_id) ensures each unique bus line appears once
    // Filter: s.is_active = 1 ensures only active stops are considered
    const [rows] = await pool.query(
      `SELECT
         r.route_short_name,
         t.direction_id,
         MIN(t.trip_headsign) as trip_headsign,
         r.route_id,
         MIN(s.region) as region
       FROM kyrylo_pryiomyshev_stop_times st
       JOIN kyrylo_pryiomyshev_trips t ON st.trip_id = t.trip_id
       JOIN kyrylo_pryiomyshev_routes r ON t.route_id = r.route_id
       JOIN kyrylo_pryiomyshev_stops s ON st.stop_id = s.stop_id
       WHERE st.stop_id = ?
         AND s.is_active = 1
       GROUP BY r.route_short_name, t.direction_id, r.route_id
       ORDER BY r.route_short_name, t.direction_id`,
      [stopId]
    );

    // If no GTFS data available, return empty array (not hardcoded stub)
    if (!rows || rows.length === 0) {
      console.warn(`No routes found for stop ${stopId} in GTFS tables`);
      return [];
    }

    // Map to frontend format - includes directionId and transportType
    const buses = rows.map(row => ({
      line: row.route_short_name || row.route_id,  // Use route_short_name (e.g., "10A")
      direction: row.trip_headsign || (row.direction_id === 0 ? 'outbound' : 'inbound'),
      routeId: row.route_id,
      directionId: row.direction_id,  // Add direction_id for filtering arrivals
      transportType: classifyTransportType(row.region)
    }));

    // Apply transport filter if provided
    if (transportFilter) {
      return buses.filter(bus => matchesTransportFilter(bus.transportType, transportFilter));
    }

    return buses;
  } catch (error) {
    // Check if error is because tables don't exist
    if (error.code === 'ER_NO_SUCH_TABLE') {
      console.error('GTFS tables not found. Please import routes, trips, and stop_times data.');
      throw new Error('Bus route data not available. Please contact administrator.');
    }
    throw new Error(`Failed to fetch buses for stop ${stopId}: ${error.message}`);
  }
}

/**
 * Get reachable destination stops from a given FROM stop
 * Returns all stops that can be reached from the FROM stop via any valid trip
 * @param {string} fromStopId - The origin stop identifier
 * @param {string} transportFilter - Optional filter: "city", "regional", "both"
 * @returns {Promise<Array<{id: string, name: string, code: string, desc: string, area: string, transportType: string}>>} Array of reachable stops
 */
export async function getReachableStops(fromStopId, transportFilter = null) {
  try {
    // Query to find all stops that come AFTER fromStopId in any trip
    // Uses stop_sequence to ensure correct ordering
    const [rows] = await pool.query(
      `SELECT DISTINCT
         dest_stop.stop_id,
         dest_stop.stop_name,
         dest_stop.stop_code,
         dest_stop.stop_desc,
         dest_stop.stop_area,
         dest_stop.region
       FROM kyrylo_pryiomyshev_stop_times st_from
       JOIN kyrylo_pryiomyshev_stop_times st_to ON st_from.trip_id = st_to.trip_id
       JOIN kyrylo_pryiomyshev_stops dest_stop ON st_to.stop_id = dest_stop.stop_id
       JOIN kyrylo_pryiomyshev_stops from_stop ON st_from.stop_id = from_stop.stop_id
       WHERE st_from.stop_id = ?
         AND st_to.stop_id != ?
         AND st_to.stop_sequence > st_from.stop_sequence
         AND dest_stop.is_active = 1
         AND from_stop.is_active = 1
       ORDER BY dest_stop.stop_name`,
      [fromStopId, fromStopId]
    );

    // Map to frontend format with transport type classification
    const stops = rows.map(row => ({
      id: row.stop_id,
      name: row.stop_name || '',
      code: row.stop_code || '',
      desc: row.stop_desc || '',
      area: row.stop_area || '',
      transportType: classifyTransportType(row.region)
    }));

    // Apply transport filter if provided
    if (transportFilter) {
      return stops.filter(stop => matchesTransportFilter(stop.transportType, transportFilter));
    }

    return stops;
  } catch (error) {
    throw new Error(`Failed to fetch reachable stops from ${fromStopId}: ${error.message}`);
  }
}

/**
 * Get routes that operate between two stops (FROM → TO)
 * @param {string} fromStopId - The origin stop identifier
 * @param {string} toStopId - The destination stop identifier
 * @param {string} transportFilter - Optional filter: "city", "regional", "both"
 * @returns {Promise<Array<{routeId: string, line: string, longName: string, transportType: string, direction: string}>>} Array of routes
 */
export async function getRoutesBetween(fromStopId, toStopId, transportFilter = null) {
  try {
    // Find all routes where a trip contains both FROM and TO stops in correct order
    const [rows] = await pool.query(
      `SELECT DISTINCT
         r.route_id,
         r.route_short_name,
         r.route_long_name,
         MIN(t.trip_headsign) as trip_headsign,
         t.direction_id,
         MIN(s.region) as region
       FROM kyrylo_pryiomyshev_stop_times st_from
       JOIN kyrylo_pryiomyshev_stop_times st_to
         ON st_from.trip_id = st_to.trip_id
       JOIN kyrylo_pryiomyshev_trips t ON st_from.trip_id = t.trip_id
       JOIN kyrylo_pryiomyshev_routes r ON t.route_id = r.route_id
       JOIN kyrylo_pryiomyshev_stops s ON st_from.stop_id = s.stop_id
       JOIN kyrylo_pryiomyshev_stops s_to ON st_to.stop_id = s_to.stop_id
       WHERE st_from.stop_id = ?
         AND st_to.stop_id = ?
         AND st_to.stop_sequence > st_from.stop_sequence
         AND s.is_active = 1
         AND s_to.is_active = 1
       GROUP BY r.route_id, r.route_short_name, r.route_long_name, t.direction_id
       ORDER BY r.route_short_name`,
      [fromStopId, toStopId]
    );

    // Map to frontend format
    const routes = rows.map(row => ({
      routeId: row.route_id,
      line: row.route_short_name || row.route_id,
      longName: row.route_long_name || '',
      transportType: classifyTransportType(row.region),
      direction: row.trip_headsign || 'forward',
      directionId: row.direction_id
    }));

    // Apply transport filter if provided
    if (transportFilter) {
      return routes.filter(route => matchesTransportFilter(route.transportType, transportFilter));
    }

    return routes;
  } catch (error) {
    throw new Error(`Failed to fetch routes between ${fromStopId} and ${toStopId}: ${error.message}`);
  }
}

/**
 * Get arrival times for a specific stop and bus line (real GTFS implementation)
 * @param {string} stopId - The stop identifier
 * @param {string} busNumber - The bus line number (route_short_name)
 * @param {number|null} directionId - The direction identifier (0 or 1, optional)
 * @returns {Promise<Array<{time: string}>>} Array of arrival times in ISO format
 */
export async function getArrivals(stopId, busNumber, directionId = null) {
  try {
    // Get current time in HH:MM:SS format for comparison
    const now = new Date();
    const currentTime = now.toTimeString().split(' ')[0]; // "HH:MM:SS"

    console.log(`Fetching arrivals for stop ${stopId}, bus ${busNumber}, direction ${directionId} after ${currentTime}`);

    // Build query with optional direction_id filter
    // Only consider active stops (is_active = 1)
    let query = `
      SELECT
         st.arrival_time,
         st.departure_time,
         t.trip_headsign,
         r.route_short_name,
         t.direction_id
       FROM kyrylo_pryiomyshev_stop_times st
       JOIN kyrylo_pryiomyshev_trips t ON st.trip_id = t.trip_id
       JOIN kyrylo_pryiomyshev_routes r ON t.route_id = r.route_id
       JOIN kyrylo_pryiomyshev_stops s ON st.stop_id = s.stop_id
       WHERE st.stop_id = ?
         AND r.route_short_name = ?
         AND st.arrival_time > ?
         AND s.is_active = 1`;

    const params = [stopId, busNumber, currentTime];

    // Add direction_id filter if provided
    if (directionId !== null && directionId !== undefined) {
      query += ` AND t.direction_id = ?`;
      params.push(directionId);
    }

    // GROUP BY arrival_time to deduplicate same times from different trips
    query += `
       GROUP BY st.arrival_time, t.direction_id, t.trip_headsign
       ORDER BY st.arrival_time ASC
       LIMIT 5`;

    const [rows] = await pool.query(query, params);

    if (!rows || rows.length === 0) {
      console.log(`No upcoming arrivals found for stop ${stopId}, bus ${busNumber}, direction ${directionId}`);
      return [];
    }

    // Convert arrival times to ISO format for today's date
    const arrivals = rows.map(row => {
      const timeStr = row.arrival_time; // "HH:MM:SS" format from GTFS

      // Create a Date object for today with the arrival time
      const arrivalDate = new Date();
      const [hours, minutes, seconds] = timeStr.split(':').map(Number);

      // Handle times >= 24:00:00 (next day in GTFS)
      if (hours >= 24) {
        arrivalDate.setDate(arrivalDate.getDate() + 1);
        arrivalDate.setHours(hours - 24, minutes, seconds || 0);
      } else {
        arrivalDate.setHours(hours, minutes, seconds || 0);
      }

      return {
        time: arrivalDate.toISOString()
      };
    });

    console.log(`Found ${arrivals.length} upcoming arrivals`);
    return arrivals;

  } catch (error) {
    // Check if error is because tables don't exist
    if (error.code === 'ER_NO_SUCH_TABLE') {
      console.error('GTFS tables not found for arrivals.');
      throw new Error('Schedule data not available. Please contact administrator.');
    }
    throw new Error(`Failed to fetch arrivals for stop ${stopId}, bus ${busNumber}: ${error.message}`);
  }
}

/**
 * Get arrival times for trips that go from FROM stop to TO stop on a specific route
 * @param {string} fromStopId - The origin stop identifier
 * @param {string} toStopId - The destination stop identifier
 * @param {string} routeId - The route identifier
 * @returns {Promise<Array<{time: string, tripId: string}>>} Array of arrival times at FROM stop
 */
export async function getArrivalsBetween(fromStopId, toStopId, routeId) {
  try {
    // Get current time in HH:MM:SS format for comparison
    const now = new Date();
    const currentTime = now.toTimeString().split(' ')[0]; // "HH:MM:SS"

    console.log(`Fetching arrivals for route ${routeId} from ${fromStopId} to ${toStopId} after ${currentTime}`);

    // Find trips that contain both FROM and TO stops in correct order
    // Then get arrival times at FROM stop for those trips
    const [rows] = await pool.query(
      `SELECT DISTINCT
         st_from.arrival_time,
         st_from.trip_id,
         r.route_short_name
       FROM kyrylo_pryiomyshev_stop_times st_from
       JOIN kyrylo_pryiomyshev_stop_times st_to
         ON st_from.trip_id = st_to.trip_id
       JOIN kyrylo_pryiomyshev_trips t ON st_from.trip_id = t.trip_id
       JOIN kyrylo_pryiomyshev_routes r ON t.route_id = r.route_id
       JOIN kyrylo_pryiomyshev_stops s_from ON st_from.stop_id = s_from.stop_id
       JOIN kyrylo_pryiomyshev_stops s_to ON st_to.stop_id = s_to.stop_id
       WHERE st_from.stop_id = ?
         AND st_to.stop_id = ?
         AND r.route_id = ?
         AND st_to.stop_sequence > st_from.stop_sequence
         AND st_from.arrival_time > ?
         AND s_from.is_active = 1
         AND s_to.is_active = 1
       ORDER BY st_from.arrival_time ASC
       LIMIT 5`,
      [fromStopId, toStopId, routeId, currentTime]
    );

    if (!rows || rows.length === 0) {
      console.log(`No upcoming arrivals found for route ${routeId} from ${fromStopId} to ${toStopId}`);
      return [];
    }

    // Convert arrival times to ISO format for today's date
    const arrivals = rows.map(row => {
      const timeStr = row.arrival_time; // "HH:MM:SS" format from GTFS

      // Create a Date object for today with the arrival time
      const arrivalDate = new Date();
      const [hours, minutes, seconds] = timeStr.split(':').map(Number);

      // Handle times >= 24:00:00 (next day in GTFS)
      if (hours >= 24) {
        arrivalDate.setDate(arrivalDate.getDate() + 1);
        arrivalDate.setHours(hours - 24, minutes, seconds || 0);
      } else {
        arrivalDate.setHours(hours, minutes, seconds || 0);
      }

      return {
        time: arrivalDate.toISOString(),
        tripId: row.trip_id
      };
    });

    console.log(`Found ${arrivals.length} upcoming arrivals`);
    return arrivals;

  } catch (error) {
    throw new Error(`Failed to fetch arrivals between ${fromStopId} and ${toStopId} for route ${routeId}: ${error.message}`);
  }
}

/**
 * Get the nearest active stop to given coordinates
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 * @param {string} transportFilter - Filter by transport type: 'city', 'regional', or 'both'
 * @returns {Promise<Object|null>} Nearest stop object or null if no stops found
 */
export async function getNearestActiveStop(lat, lon, transportFilter = 'both') {
  try {
    console.log(`Finding nearest active stop to coordinates (${lat}, ${lon}) with transport filter: ${transportFilter}`);

    // Build transport filter WHERE clause
    let transportWhereClause = '';
    if (transportFilter === 'city') {
      transportWhereClause = "AND s.region IN ('Tallinn LV', 'Tartu LV')";
    } else if (transportFilter === 'regional') {
      transportWhereClause = "AND s.region NOT IN ('Tallinn LV', 'Tartu LV')";
    }
    // For 'both', no additional filter needed

    // Query to find nearest active stop using approximate Euclidean distance
    // We use a simple distance formula: sqrt((lat1-lat2)^2 + (lon1-lon2)^2)
    const [rows] = await pool.query(
      `SELECT
         s.stop_id,
         s.stop_name,
         s.stop_lat,
         s.stop_lon,
         s.region,
         s.stop_code,
         s.stop_desc,
         s.stop_area,
         SQRT(POW(s.stop_lat - ?, 2) + POW(s.stop_lon - ?, 2)) AS distance
       FROM kyrylo_pryiomyshev_stops s
       WHERE s.is_active = 1
         ${transportWhereClause}
       ORDER BY distance ASC
       LIMIT 1`,
      [lat, lon]
    );

    if (!rows || rows.length === 0) {
      console.log('No active stops found');
      return null;
    }

    const stop = rows[0];

    // Use the same display name logic as getRegions
    const regionDisplay = getRegionDisplayName(stop.region);

    console.log(`Found nearest stop: ${stop.stop_name} (${stop.stop_id}) at distance ${stop.distance}`);

    return {
      stop_id: stop.stop_id,
      stop_name: stop.stop_name,
      stop_code: stop.stop_code,
      stop_desc: stop.stop_desc,
      stop_area: stop.stop_area,
      stop_lat: stop.stop_lat,
      stop_lon: stop.stop_lon,
      region: stop.region,
      region_display: regionDisplay,
      distance: stop.distance
    };

  } catch (error) {
    throw new Error(`Failed to find nearest stop: ${error.message}`);
  }
}
