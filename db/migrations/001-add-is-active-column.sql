-- Migration: Add is_active column to filter out inactive GTFS stops
-- This migration marks stops as inactive based on specific markers in stop_name or stop_desc
-- Inactive markers: "peatus puudub", "likvideerit", "ei ole kasutusel", "persp"
-- These represent: missing stops, liquidated stops, unused stops, planned/future stops

-- Step 1: Add is_active column (default = 1 for active)
ALTER TABLE kyrylo_pryiomyshev_stops
ADD COLUMN IF NOT EXISTS is_active TINYINT(1) NOT NULL DEFAULT 1
COMMENT 'Flag indicating if stop is active and usable (1=active, 0=inactive)';

-- Step 2: Mark stops as inactive based on markers in stop_name or stop_desc
-- Using LOWER() and COALESCE() for safe case-insensitive matching

UPDATE kyrylo_pryiomyshev_stops
SET is_active = 0
WHERE
  -- "peatus puudub" = stop missing
  LOWER(COALESCE(stop_name, '')) LIKE '%peatus puudub%'
  OR LOWER(COALESCE(stop_desc, '')) LIKE '%peatus puudub%'

  -- "likvideerit" = liquidated (covers "likvideeritud")
  OR LOWER(COALESCE(stop_name, '')) LIKE '%likvideerit%'
  OR LOWER(COALESCE(stop_desc, '')) LIKE '%likvideerit%'

  -- "ei ole kasutusel" = not in use
  OR LOWER(COALESCE(stop_name, '')) LIKE '%ei ole kasutusel%'
  OR LOWER(COALESCE(stop_desc, '')) LIKE '%ei ole kasutusel%'

  -- "persp" = perspective/planned (covers "persp." and "perspektiivne")
  OR LOWER(COALESCE(stop_name, '')) LIKE '%persp%'
  OR LOWER(COALESCE(stop_desc, '')) LIKE '%persp%';

-- Step 3: Add index on is_active for efficient filtering
CREATE INDEX IF NOT EXISTS idx_is_active
ON kyrylo_pryiomyshev_stops(is_active);

-- Step 4: Create composite index for common query pattern (region + is_active)
CREATE INDEX IF NOT EXISTS idx_region_active
ON kyrylo_pryiomyshev_stops(region, is_active);

-- Verification queries (for checking migration results)
-- SELECT COUNT(*) as total_stops FROM kyrylo_pryiomyshev_stops;
-- SELECT COUNT(*) as active_stops FROM kyrylo_pryiomyshev_stops WHERE is_active = 1;
-- SELECT COUNT(*) as inactive_stops FROM kyrylo_pryiomyshev_stops WHERE is_active = 0;
-- SELECT stop_id, stop_name, stop_desc, is_active FROM kyrylo_pryiomyshev_stops WHERE is_active = 0 LIMIT 10;
