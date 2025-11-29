import express from 'express';
import { config } from './config.js';
import {
  testConnection,
  getRegions,
  getStopsByRegion,
  getBusesByStop,
  getArrivals,
  getReachableStops,
  getRoutesBetween,
  getArrivalsBetween,
  getNearestActiveStop
} from './db.js';

const app = express();
const PORT = config.port;

// Middleware
app.use(express.json());
app.use(express.static('client'));

// Health check route
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// API Routes

// GET /regions?transport=city|regional|both - Get all regions (optionally filtered by transport type)
app.get('/regions', async (req, res) => {
  try {
    const { transport } = req.query;
    const regions = await getRegions(transport);
    res.json({ regions });
  } catch (error) {
    console.error('Error fetching regions:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /stops?region=REGION_ID - Get stops by region
app.get('/stops', async (req, res) => {
  try {
    const { region } = req.query;

    if (!region) {
      return res.status(400).json({ error: 'region is required' });
    }

    const stops = await getStopsByRegion(region);
    res.json({ stops });
  } catch (error) {
    console.error('Error fetching stops:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /buses?stop=STOP_ID&transport=city|regional|both - Get buses for a stop (optionally filtered by transport type)
app.get('/buses', async (req, res) => {
  try {
    const { stop, transport } = req.query;

    if (!stop) {
      return res.status(400).json({ error: 'stop is required' });
    }

    const buses = await getBusesByStop(stop, transport);
    res.json({ buses });
  } catch (error) {
    console.error('Error fetching buses:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /arrivals?stop=STOP_ID&bus=BUS_NUMBER&direction=DIRECTION_ID - Get arrivals for a stop and bus
app.get('/arrivals', async (req, res) => {
  try {
    const { stop, bus, direction } = req.query;

    if (!stop) {
      return res.status(400).json({ error: 'stop is required' });
    }

    if (!bus) {
      return res.status(400).json({ error: 'bus is required' });
    }

    // Parse direction as integer if provided, otherwise null
    const directionId = direction !== undefined ? parseInt(direction, 10) : null;

    const arrivals = await getArrivals(stop, bus, directionId);
    res.json({ arrivals });
  } catch (error) {
    console.error('Error fetching arrivals:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /reachable-stops?from=FROM_STOP_ID&transport=city|regional|both - Get reachable destination stops from a FROM stop
app.get('/reachable-stops', async (req, res) => {
  try {
    const { from, transport } = req.query;

    if (!from) {
      return res.status(400).json({ error: 'from parameter is required' });
    }

    const stops = await getReachableStops(from, transport);
    res.json({ stops });
  } catch (error) {
    console.error('Error fetching reachable stops:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /routes-between?from=FROM_STOP_ID&to=TO_STOP_ID&transport=city|regional|both - Get routes operating between two stops
app.get('/routes-between', async (req, res) => {
  try {
    const { from, to, transport } = req.query;

    if (!from) {
      return res.status(400).json({ error: 'from parameter is required' });
    }

    if (!to) {
      return res.status(400).json({ error: 'to parameter is required' });
    }

    const routes = await getRoutesBetween(from, to, transport);
    res.json({ routes });
  } catch (error) {
    console.error('Error fetching routes between stops:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /arrivals-between?from=FROM_STOP_ID&to=TO_STOP_ID&route=ROUTE_ID - Get arrivals for trips going from FROM to TO
app.get('/arrivals-between', async (req, res) => {
  try {
    const { from, to, route } = req.query;

    if (!from) {
      return res.status(400).json({ error: 'from parameter is required' });
    }

    if (!to) {
      return res.status(400).json({ error: 'to parameter is required' });
    }

    if (!route) {
      return res.status(400).json({ error: 'route parameter is required' });
    }

    const arrivals = await getArrivalsBetween(from, to, route);
    res.json({ arrivals });
  } catch (error) {
    console.error('Error fetching arrivals between stops:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET /nearest-stop?lat=...&lon=...&transport=city|regional|both - Get nearest active stop to coordinates
app.get('/nearest-stop', async (req, res) => {
  try {
    const { lat, lon, transport } = req.query;

    // Validate latitude and longitude
    if (!lat || !lon) {
      return res.status(400).json({ error: 'lat and lon parameters are required' });
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);

    // Validate that lat and lon are valid numbers
    if (isNaN(latitude) || isNaN(longitude)) {
      return res.status(400).json({ error: 'lat and lon must be valid numbers' });
    }

    // Validate latitude range (-90 to 90)
    if (latitude < -90 || latitude > 90) {
      return res.status(400).json({ error: 'lat must be between -90 and 90' });
    }

    // Validate longitude range (-180 to 180)
    if (longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'lon must be between -180 and 180' });
    }

    const stop = await getNearestActiveStop(latitude, longitude, transport || 'both');

    if (!stop) {
      return res.status(404).json({ error: 'No active stops found nearby' });
    }

    res.json({ stop });
  } catch (error) {
    console.error('Error fetching nearest stop:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);

  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start server
app.listen(PORT, async () => {
  console.log(`Server is running on http://localhost:${PORT}`);

  // Test database connection
  await testConnection();
});
