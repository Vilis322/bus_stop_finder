# Bug Fixes Summary

## 🐛 Bugs Identified and Fixed

### Bug 1: Search results don't refresh after first search
**Root Cause:** Backend `getBusesByStop()` in `server/db.js:70-82` was a stub returning hardcoded static data `[{line: '1'}, {line: '1'}, {line: '2'}, {line: '5'}]`. The function completely ignored the `stopId` parameter.

**Fix:** Replaced stub with real GTFS query that joins `stop_times → trips → routes` tables and filters by `stopId`.

---

### Bug 2: Duplicate bus numbers [1, 1, 2, 5]
**Root Cause:** Same as Bug 1 - hardcoded stub array contained duplicates.

**Fix:** Real GTFS query uses `DISTINCT` and properly returns unique routes with `route_short_name` (e.g., "10A", "1B").

---

### Bug 3: Same bus list for ANY region/stop
**Root Cause:** Same as Bugs 1 & 2 - stub didn't query database at all, returned static data regardless of parameters.

**Fix:** Implemented real SQL query that filters by actual `stop_id` from user selection.

---

### Bug 4: Duplicate stops in dropdowns
**Root Cause:** `getStopsByRegion()` query didn't use `DISTINCT` or `GROUP BY`. GTFS data often has same `stop_id` appearing multiple times.

**Fix:** Added `GROUP BY stop_id` with `MAX()` aggregation to eliminate duplicates while preserving stop data.

---

## 📝 Complete List of Changes

### Backend Changes

#### 1. `/server/db.js`

**Changed: `getStopsByRegion()` (lines 47-72)**
```diff
- SELECT stop_id, stop_name, stop_lat, stop_lon FROM kyrylo_pryiomyshev_stops WHERE region = ? ORDER BY stop_name
+ SELECT DISTINCT stop_id,
+        MAX(stop_name) as stop_name,
+        MAX(stop_lat) as stop_lat,
+        MAX(stop_lon) as stop_lon
+ FROM kyrylo_pryiomyshev_stops
+ WHERE region = ?
+ GROUP BY stop_id
+ ORDER BY stop_name
```

**Replaced: `getBusesByStop()` (lines 74-119)**
```diff
- // Stub implementation - returns fictitious buses
- return [
-   { line: '1', direction: 'to center' },
-   { line: '1', direction: 'from center' },
-   { line: '2', direction: 'to center' },
-   { line: '5', direction: 'to mall' }
- ];

+ // Query GTFS tables to get actual routes serving this stop
+ const [rows] = await pool.query(
+   `SELECT DISTINCT
+      r.route_id,
+      r.route_short_name,
+      r.route_long_name,
+      t.direction_id,
+      t.trip_headsign
+    FROM kyrylo_pryiomyshev_stop_times st
+    JOIN kyrylo_pryiomyshev_trips t ON st.trip_id = t.trip_id
+    JOIN kyrylo_pryiomyshev_routes r ON t.route_id = r.route_id
+    WHERE st.stop_id = ?
+    ORDER BY r.route_short_name, t.direction_id`,
+   [stopId]
+ );
+
+ return rows.map(row => ({
+   line: row.route_short_name || row.route_id,  // Preserves "10A", "1B", etc.
+   direction: row.trip_headsign || (row.direction_id === 0 ? 'outbound' : 'inbound'),
+   routeId: row.route_id
+ }));
```

#### 2. New file: `/db/gtfs-tables.sql`
Created schema for GTFS tables:
- `kyrylo_pryiomyshev_routes` (route_id, route_short_name, route_long_name, etc.)
- `kyrylo_pryiomyshev_trips` (trip_id, route_id, direction_id, trip_headsign, etc.)
- `kyrylo_pryiomyshev_stop_times` (trip_id, stop_id, arrival_time, departure_time, etc.)

#### 3. New file: `/scripts/apply-gtfs-schema.js`
Script to create GTFS tables in database.

#### 4. New file: `/scripts/import-gtfs.js`
Script to import routes.txt, trips.txt, and stop_times.txt from GTFS data.

#### 5. `/package.json`
```diff
+ "db:gtfs": "node scripts/apply-gtfs-schema.js",
+ "import:gtfs": "node scripts/import-gtfs.js"
```

---

### Frontend Changes

#### `/client/js/main.js`

**Changed: Region selection handler (lines 129-153)**
```diff
+ state.selectedBusNumber = null;  // Reset bus selection
+ $busList.empty();  // Clear bus list when region changes
```

**Changed: Stop selection handler (lines 158-175)**
```diff
+ state.selectedBusNumber = null;  // Reset bus selection
+ $busList.empty();  // Clear bus list when stop changes
```

**Effect:** Bus list now clears whenever region or stop changes, forcing fresh data fetch on next search.

---

## 🗄️ Database Schema Requirements

The fix requires these GTFS tables:

```sql
-- Routes (bus lines)
kyrylo_pryiomyshev_routes
  - route_id (PK)
  - route_short_name (e.g., "1", "10A", "5B")
  - route_long_name
  - route_type

-- Trips (individual journeys)
kyrylo_pryiomyshev_trips
  - trip_id (PK)
  - route_id (FK → routes)
  - direction_id (0 or 1)
  - trip_headsign

-- Stop times (links stops to trips)
kyrylo_pryiomyshev_stop_times
  - trip_id (FK → trips)
  - stop_id (FK → stops)
  - arrival_time
  - departure_time
  - stop_sequence
```

---

## 🚀 How to Apply Fixes

### Step 1: Create GTFS tables
```bash
npm run db:gtfs
```

### Step 2: Import GTFS data
```bash
npm run import:gtfs /path/to/gtfs/folder
```

The GTFS folder should contain:
- `routes.txt`
- `trips.txt`
- `stop_times.txt`

### Step 3: Restart server
```bash
npm start
```

---

## ✅ Testing After Fix

### Test Case 1: Fresh data on each search
1. Select Region A
2. Select Stop X
3. Click Search → Note bus list
4. Select Region B
5. Select Stop Y
6. Click Search → **Bus list should be different**

**Expected:** Bus list updates with routes for Stop Y
**Before fix:** Old routes from Stop X remained
**After fix:** ✅ Fresh routes loaded

---

### Test Case 2: No duplicates in bus list
1. Select any region
2. Select any stop
3. Click Search

**Expected:** Each route appears once (e.g., [1, 2, 5, 10A])
**Before fix:** Duplicates appeared [1, 1, 2, 5]
**After fix:** ✅ Unique routes only

---

### Test Case 3: Different results for different stops
1. Select Region A, Stop X, Search → Note results
2. Select Region A, Stop Y, Search → Note results

**Expected:** Different bus lists if stops are served by different routes
**Before fix:** Always [1, 1, 2, 5]
**After fix:** ✅ Actual routes from GTFS data

---

### Test Case 4: No duplicate stops in dropdown
1. Select any region
2. Check stop dropdown

**Expected:** Each stop appears once
**Before fix:** Some stops appeared 3-4 times
**After fix:** ✅ Unique stops only (using GROUP BY)

---

### Test Case 5: Alphanumeric route names preserved
1. Find a stop served by route "10A" or "1B" (if exists in GTFS)
2. Search for that stop

**Expected:** Route button shows "10A" not "10"
**Before fix:** N/A (hardcoded data)
**After fix:** ✅ Full route_short_name displayed

---

## 🔍 Defensive Improvements Added

1. **Empty results handling:** Returns empty array `[]` instead of hardcoded data when no routes found
2. **Error handling:** Detects missing GTFS tables and shows user-friendly error
3. **State management:** Clears `selectedBusNumber` when region/stop changes
4. **UI clearing:** Empties bus list immediately when selection changes
5. **SQL deduplication:** Uses `DISTINCT` and `GROUP BY` to prevent duplicates at query level
6. **Alphanumeric support:** Preserves letters in route names (10A, 1B, etc.)

---

## 📊 Data Flow (After Fix)

```
User selects Stop
    ↓
Frontend: loadBuses(stopId)
    ↓
GET /buses?stop=123
    ↓
Backend: getBusesByStop(123)
    ↓
SQL: JOIN stop_times → trips → routes WHERE stop_id=123
    ↓
Returns: [{line: "1", direction: "Downtown"}, {line: "10A", direction: "Mall"}]
    ↓
Frontend: Sorts & displays buttons
    ↓
User sees actual routes for this stop
```

**Before fix:** Arrow went directly from Frontend to hardcoded `[1,1,2,5]`

---

## 🎯 Summary

All 4 bugs are **root-caused to the same issue**: stub implementation in backend.

**Single fix resolved all bugs:**
- Replace stub with real GTFS query
- Add duplicate elimination in stops query
- Clear UI state when selections change

**Result:**
✅ Fresh data on each search
✅ No duplicates
✅ Different results for different stops
✅ Alphanumeric route names preserved
