-- Database schema for bus stop finder application

-- Create stops table
CREATE TABLE IF NOT EXISTS kyrylo_pryiomyshev_stops (
  id INT AUTO_INCREMENT PRIMARY KEY,
  stop_id VARCHAR(64) NOT NULL,
  stop_name VARCHAR(255) NOT NULL,
  stop_lat DECIMAL(9,6) NOT NULL,
  stop_lon DECIMAL(9,6) NOT NULL,
  region VARCHAR(128) NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_stop_id ON kyrylo_pryiomyshev_stops(stop_id);
CREATE INDEX IF NOT EXISTS idx_region ON kyrylo_pryiomyshev_stops(region);
