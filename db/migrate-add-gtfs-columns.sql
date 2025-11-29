-- Migration: Add all GTFS columns to kyrylo_pryiomyshev_stops table
-- This script adds missing columns from the GTFS stops.txt format

-- Add stop_code column
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS stop_code VARCHAR(64);

-- Add zone_id column
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS zone_id VARCHAR(64);

-- Add alias column
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS alias VARCHAR(255);

-- Add stop_area column
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS stop_area VARCHAR(255);

-- Add stop_desc column
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS stop_desc VARCHAR(255);

-- Add lest_x column (Estonian coordinate system X)
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS lest_x DECIMAL(12,2);

-- Add lest_y column (Estonian coordinate system Y)
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS lest_y DECIMAL(12,2);

-- Add zone_name column
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS zone_name VARCHAR(255);

-- Add authority column
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS authority VARCHAR(255);

-- Modify region column to match the size of authority
ALTER TABLE kyrylo_pryiomyshev_stops
MODIFY COLUMN region VARCHAR(255);

-- Update precision for lat/lon to match GTFS format
ALTER TABLE kyrylo_pryiomyshev_stops
MODIFY COLUMN stop_lat DECIMAL(10,8) NOT NULL;

ALTER TABLE kyrylo_pryiomyshev_stops
MODIFY COLUMN stop_lon DECIMAL(11,8) NOT NULL;
