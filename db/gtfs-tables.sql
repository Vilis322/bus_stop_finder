-- GTFS Additional Tables Schema
-- These complement the existing kyrylo_pryiomyshev_stops table with route/trip data

-- Routes table (stores bus/transit lines from routes.txt)
CREATE TABLE IF NOT EXISTS kyrylo_pryiomyshev_routes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_id VARCHAR(64) NOT NULL,
  route_short_name VARCHAR(64),
  route_long_name VARCHAR(255),
  route_type INT,
  route_color VARCHAR(16),
  route_text_color VARCHAR(16),
  agency_id VARCHAR(64),
  UNIQUE KEY idx_route_id (route_id),
  INDEX idx_route_short_name (route_short_name)
);

-- Trips table (each trip is one journey of a route from trips.txt)
CREATE TABLE IF NOT EXISTS kyrylo_pryiomyshev_trips (
  id INT AUTO_INCREMENT PRIMARY KEY,
  trip_id VARCHAR(128) NOT NULL,
  route_id VARCHAR(64) NOT NULL,
  service_id VARCHAR(64),
  trip_headsign VARCHAR(255),
  direction_id TINYINT,
  block_id VARCHAR(64),
  shape_id VARCHAR(64),
  wheelchair_accessible TINYINT,
  bikes_allowed TINYINT,
  UNIQUE KEY idx_trip_id (trip_id),
  INDEX idx_route_id (route_id)
);

-- Stop times table (links stops to trips with schedules from stop_times.txt)
CREATE TABLE IF NOT EXISTS kyrylo_pryiomyshev_stop_times (
  id INT AUTO_INCREMENT PRIMARY KEY,
  trip_id VARCHAR(128) NOT NULL,
  stop_id VARCHAR(64) NOT NULL,
  arrival_time VARCHAR(16),
  departure_time VARCHAR(16),
  stop_sequence INT NOT NULL,
  stop_headsign VARCHAR(255),
  pickup_type TINYINT,
  drop_off_type TINYINT,
  shape_dist_traveled DECIMAL(10,2),
  INDEX idx_trip_id (trip_id),
  INDEX idx_stop_id (stop_id),
  INDEX idx_trip_stop (trip_id, stop_id)
);
