# Bus Stop Finder

A web application for finding public transportation routes and arrival times in Estonia. Plan your journey by selecting FROM and TO stops, view available routes, and get real-time arrival information.

## Overview

Bus Stop Finder helps users navigate Estonia's public transportation network by providing:
- Route planning between two stops
- Real-time arrival information
- Geolocation-based nearest stop detection
- Smart filtering by transport type (city/regional)
- Active stop validation ensuring only operational stops are displayed

The application uses GTFS (General Transit Feed Specification) data to provide accurate transit information across Estonia's major cities and counties.

## Features

### FROM → TO Route Planning
- Select a departure (FROM) stop and destination (TO) stop
- System automatically determines which stops are reachable from your selected FROM stop
- View all available routes operating between the two stops
- Get next arrival times for your selected route

### Transport Type Filtering
Filter results by transport category:
- **All Transport**: Show both city and regional routes
- **City Transport**: Tallinn, Tartu, and other urban transit systems
- **Regional Transport**: Inter-city and county bus services

### Active Stop Filtering
All displayed stops and routes respect the `is_active = 1` filter, ensuring:
- No historical or removed stops appear in searches
- No planned/future stops that aren't yet operational
- Only currently active transit infrastructure is shown

### Geolocation Support
- "Use My Location" button automatically finds the nearest active stop
- Auto-fills region and FROM stop fields
- Respects current transport type filter
- Works on all modern browsers with location services

### Modern UI
- Responsive Bootstrap 5 layout
- Three-column design for easy navigation
- jQuery UI autocomplete for fast stop selection
- Real-time status messages and error handling

## Tech Stack

**Frontend:**
- HTML5 + CSS3
- Bootstrap 5.3.2 (responsive UI framework)
- jQuery 3.7.1 + jQuery UI 1.13.2 (autocomplete, DOM manipulation)
- Vanilla JavaScript (ES6 modules)

**Backend:**
- Node.js (ES modules)
- Express.js (REST API server)
- MySQL 2 (promise-based database driver)

**Data:**
- GTFS (General Transit Feed Specification) format
- MySQL database with indexed GTFS tables

## Setup

### Prerequisites
- Node.js 16+ and npm
- MySQL 8.0+
- GTFS data loaded into database

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd bus_stop_finder
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file in the root directory:
```env
DB_HOST=your-mysql-host
DB_USER=your-mysql-username
DB_PASSWORD=your-mysql-password
DB_NAME=your-database-name
PORT=3000
```

4. Load GTFS data into MySQL:
- Import GTFS tables: `stops`, `routes`, `trips`, `stop_times`, `calendar`
- Ensure tables have the prefix defined in `db.js` (default: `kyrylo_pryiomyshev_`)

5. Run database migration to add `is_active` column:
```bash
node scripts/migrate-add-is-active.js
```

## Running Locally

Start the development server:
```bash
npm start
```

The application will be available at `http://localhost:3000`

## API Documentation

### GET `/regions`
Get all available regions with transport type classification.

**Query Parameters:**
- `transport` (optional): Filter by transport type (`city`, `regional`, or `both`)

**Response:**
```json
{
  "regions": [
    {
      "id": "Tallinna TA",
      "name": "Tallinna TA",
      "displayName": "Tallinn",
      "transportType": "city"
    }
  ]
}
```

### GET `/stops`
Get all active stops in a region.

**Query Parameters:**
- `region` (required): Region identifier
- `transport` (optional): Filter by transport type

**Response:**
```json
{
  "stops": [
    {
      "id": "1324",
      "name": "Vabaduse väljak",
      "code": "12403-1",
      "desc": null,
      "area": "Kesklinn",
      "lat": 59.43396285,
      "lon": 24.74633015,
      "transportType": "city"
    }
  ]
}
```

### GET `/reachable-stops`
Get all stops reachable from a specific FROM stop.

**Query Parameters:**
- `from` (required): FROM stop ID
- `transport` (optional): Filter by transport type

**Response:**
```json
{
  "stops": [
    {
      "id": "5005",
      "name": "Kasemetsa",
      "code": "23257-1",
      "desc": "",
      "area": "Saku vald",
      "transportType": "regional"
    }
  ]
}
```

### GET `/routes-between`
Get all routes operating between FROM and TO stops.

**Query Parameters:**
- `from` (required): FROM stop ID
- `to` (required): TO stop ID
- `transport` (optional): Filter by transport type

**Response:**
```json
{
  "routes": [
    {
      "routeId": "7d5673682a28406e6385c0f373ecfd6f",
      "line": "SV11",
      "longName": "Saku - Kajamaa - Kiisa - Kurtna",
      "transportType": "regional",
      "direction": "Saku algkool",
      "directionId": null
    }
  ]
}
```

### GET `/arrivals-between`
Get next arrival times for trips from FROM to TO on a specific route.

**Query Parameters:**
- `from` (required): FROM stop ID
- `to` (required): TO stop ID
- `route` (required): Route ID

**Response:**
```json
{
  "arrivals": [
    {
      "time": "2025-11-29T13:03:00.166Z",
      "tripId": "2092573"
    },
    {
      "time": "2025-11-29T13:47:00.166Z",
      "tripId": "2092574"
    }
  ]
}
```

### GET `/nearest-stop`
Find the nearest active stop to given coordinates.

**Query Parameters:**
- `lat` (required): Latitude (-90 to 90)
- `lon` (required): Longitude (-180 to 180)
- `transport` (optional): Filter by transport type

**Response:**
```json
{
  "stop": {
    "stop_id": "1324",
    "stop_name": "Vabaduse väljak",
    "stop_code": "12403-1",
    "stop_desc": null,
    "stop_area": "Kesklinn",
    "stop_lat": "59.43396285",
    "stop_lon": "24.74633015",
    "region": "Tallinna TA",
    "region_display": "Tallinn",
    "distance": 0.003315656668746027
  }
}
```

## Deployment

### Environment Configuration
The application uses environment variables for database configuration. The `.env` file contains sensitive credentials and **must never be committed to version control**.

**Security Warning:**
- Add `.env` to `.gitignore` (already configured)
- Use environment-specific `.env` files for different deployments
- Never hardcode credentials in source code

### Production Deployment
For production deployment:
1. Set `NODE_ENV=production` in environment
2. Use a process manager like PM2 or systemd
3. Configure reverse proxy (nginx/Apache) for SSL/TLS
4. Set appropriate MySQL connection pool limits
5. Enable logging and monitoring
6. Consider using connection pooling for scalability

## Project Structure

```
bus_stop_finder/
├── client/               # Frontend files
│   ├── index.html       # Main HTML file
│   └── js/
│       └── main.js      # Client-side JavaScript
├── server/              # Backend files
│   ├── index.js         # Express server
│   ├── db.js           # Database queries
│   ├── config.js       # Server configuration
│   └── transportClassifier.js  # Transport type logic
├── scripts/            # Utility scripts
│   └── migrate-add-is-active.js
├── db/migrations/      # Database migrations
│   └── 001-add-is-active-column.sql
├── .env               # Environment variables (not in git)
├── .gitignore
├── package.json
└── README.md
```

## License

This project is for educational purposes.
