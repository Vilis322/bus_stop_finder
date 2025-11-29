# FROM/TO Route Selection System - Implementation Status

## ✅ COMPLETED - Backend Implementation

### Step 1: Database Functions (`/server/db.js`)

**✅ `getReachableStops(fromStopId, transportFilter)`**
- Queries GTFS to find all stops reachable from FROM stop
- Uses `stop_sequence` to ensure correct ordering (TO comes AFTER FROM in trip)
- Filters by `is_active = 1` for both FROM and TO stops
- Applies transport type filtering
- Returns array of destination stops with classification

**SQL Logic:**
```sql
SELECT DISTINCT dest_stop.*
FROM stop_times st_from
JOIN stop_times st_to ON st_from.trip_id = st_to.trip_id
WHERE st_from.stop_id = FROM
  AND st_to.stop_id != FROM
  AND st_to.stop_sequence > st_from.stop_sequence
  AND dest_stop.is_active = 1
```

**✅ `getRoutesBetween(fromStopId, toStopId, transportFilter)`**
- Finds all routes where trips contain both FROM and TO in correct order
- Groups by (route_id, direction_id) for unique routes
- Applies is_active and transport filters
- Returns routes with classification

**SQL Logic:**
```sql
SELECT DISTINCT r.route_id, r.route_short_name, ...
FROM stop_times st_from
JOIN stop_times st_to ON st_from.trip_id = st_to.trip_id
JOIN trips t ON st_from.trip_id = t.trip_id
JOIN routes r ON t.route_id = r.route_id
WHERE st_from.stop_id = FROM
  AND st_to.stop_id = TO
  AND st_to.stop_sequence > st_from.stop_sequence
  AND both stops is_active = 1
GROUP BY route_id, direction_id
```

**✅ `getArrivalsBetween(fromStopId, toStopId, routeId)`**
- Gets next 5 arrival times at FROM stop for trips going to TO stop
- Filters by specific route
- Only returns future arrivals (arrival_time > current_time)
- Handles GTFS times >= 24:00:00

**SQL Logic:**
```sql
SELECT st_from.arrival_time
FROM stop_times st_from
JOIN stop_times st_to ON st_from.trip_id = st_to.trip_id
WHERE st_from.stop_id = FROM
  AND st_to.stop_id = TO
  AND route_id = ROUTE
  AND st_to.stop_sequence > st_from.stop_sequence
  AND st_from.arrival_time > NOW()
  AND both stops is_active = 1
ORDER BY arrival_time ASC
LIMIT 5
```

### Step 2: API Endpoints (`/server/index.js`)

**✅ GET /reachable-stops?from=STOP_ID&transport=city|regional|both**
- Returns reachable destination stops from FROM stop
- Parameters: `from` (required), `transport` (optional)
- Response: `{ stops: [...] }`

**✅ GET /routes-between?from=FROM_ID&to=TO_ID&transport=city|regional|both**
- Returns routes operating between FROM and TO
- Parameters: `from` (required), `to` (required), `transport` (optional)
- Response: `{ routes: [...] }`

**✅ GET /arrivals-between?from=FROM_ID&to=TO_ID&route=ROUTE_ID**
- Returns next arrivals for trips going FROM → TO on specific route
- Parameters: `from` (required), `to` (required), `route` (required)
- Response: `{ arrivals: [...] }`

---

## 🚧 IN PROGRESS - Frontend Implementation

### Step 3: HTML Updates (`/client/index.html`)

**✅ Completed:**
- Added FROM Stop dropdown (`#from-stop-select`)
- Added TO Stop dropdown (`#to-stop-select`)
- Changed "Bus Lines" to "Available Routes" (`#routes-list`)
- Removed old Search button (no longer needed)

### Step 4: JavaScript Updates (`/client/js/main.js`)

**✅ Completed:**
- Updated state object: `selectedFromStopId`, `selectedToStopId`, `selectedRouteId`
- Updated DOM element references
- Added `loadFromStops(regionId)` function
- Added `loadToStops(fromStopId)` function

**⏳ TODO - Event Handlers:**

```javascript
// 1. Transport type change handler - UPDATE
$('input[name="transport-type"]').on('change', function() {
  // Clear FROM, TO, routes, arrivals
  // Reload regions with new filter
});

// 2. Region change handler - UPDATE
$regionSelect.on('change', function() {
  const regionId = $(this).val();

  if (!regionId) {
    // Reset everything
    state.selectedRegionId = null;
    state.selectedFromStopId = null;
    state.selectedToStopId = null;
    $fromStopSelect.prop('disabled', true).empty().append('<option value="">-- First select a region --</option>');
    $toStopSelect.prop('disabled', true).empty().append('<option value="">-- First select FROM stop --</option>');
    $routesList.empty();
    $arrivalsList.empty();
    clearMessages();
    return;
  }

  // Save and load FROM stops
  state.selectedRegionId = regionId;
  state.selectedFromStopId = null;
  state.selectedToStopId = null;
  $toStopSelect.prop('disabled', true).empty().append('<option value="">-- First select FROM stop --</option>');
  $routesList.empty();
  $arrivalsList.empty();
  loadFromStops(regionId);
});

// 3. FROM stop change handler - NEW
$fromStopSelect.on('change', function() {
  const fromStopId = $(this).val();

  if (!fromStopId) {
    state.selectedFromStopId = null;
    state.selectedToStopId = null;
    $toStopSelect.prop('disabled', true).empty().append('<option value="">-- First select FROM stop --</option>');
    $routesList.empty();
    $arrivalsList.empty();
    return;
  }

  state.selectedFromStopId = fromStopId;
  state.selectedToStopId = null;
  $routesList.empty();
  $arrivalsList.empty();
  console.log('FROM stop selected:', fromStopId);

  // Load reachable TO stops
  loadToStops(fromStopId);
});

// 4. TO stop change handler - NEW
$toStopSelect.on('change', function() {
  const toStopId = $(this).val();

  if (!toStopId) {
    state.selectedToStopId = null;
    $routesList.empty();
    $arrivalsList.empty();
    return;
  }

  state.selectedToStopId = toStopId;
  $arrivalsList.empty();
  console.log('TO stop selected:', toStopId);

  // Load routes between FROM and TO
  loadRoutesBetween(state.selectedFromStopId, toStopId);
});
```

**⏳ TODO - New Functions:**

```javascript
/**
 * Load routes operating between FROM and TO stops
 */
async function loadRoutesBetween(fromStopId, toStopId) {
  try {
    $routesList.html('<p class="text-muted">Loading routes...</p>');

    const url = `/routes-between?from=${encodeURIComponent(fromStopId)}&to=${encodeURIComponent(toStopId)}&transport=${encodeURIComponent(state.transportFilter)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load routes');
    }

    if (!data.routes || data.routes.length === 0) {
      $routesList.html('<p class="text-muted">No routes operate between these stops</p>');
      return;
    }

    // Sort routes naturally
    const sortedRoutes = sortBuses(data.routes);  // Reuse existing sort function

    // Render route buttons with badges
    let html = '<div class="d-flex flex-wrap gap-2">';
    sortedRoutes.forEach(route => {
      const badgeClass = route.transportType === 'city' ? 'bg-primary' : 'bg-success';
      const badgeText = route.transportType === 'city' ? 'CITY' : 'REGIONAL';

      html += `
        <button class="btn btn-outline-primary btn-sm route-btn"
                data-route-id="${route.routeId}"
                data-line="${route.line}"
                data-transport-type="${route.transportType}">
          ${route.line}
          <span class="badge ${badgeClass} ms-1" style="font-size: 0.6em;">${badgeText}</span>
        </button>
      `;
    });
    html += '</div>';

    $routesList.html(html);
    console.log('Routes loaded:', sortedRoutes.length);

  } catch (error) {
    console.error('Error loading routes:', error);
    $routesList.html(`<p class="text-danger">Failed to load routes: ${error.message}</p>`);
  }
}

/**
 * Load arrivals for trips going from FROM to TO on selected route
 */
async function loadArrivalsBetween(fromStopId, toStopId, routeId) {
  try {
    $arrivalsList.html('<li class="list-group-item text-muted">Loading arrivals...</li>');

    const url = `/arrivals-between?from=${encodeURIComponent(fromStopId)}&to=${encodeURIComponent(toStopId)}&route=${encodeURIComponent(routeId)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load arrivals');
    }

    if (!data.arrivals || data.arrivals.length === 0) {
      $arrivalsList.html('<li class="list-group-item text-muted">No upcoming arrivals</li>');
      return;
    }

    // Render arrivals
    let html = '';
    data.arrivals.forEach(arrival => {
      const arrivalTime = new Date(arrival.time).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      });
      html += `<li class="list-group-item">${arrivalTime}</li>`;
    });

    $arrivalsList.html(html);
    console.log('Arrivals loaded:', data.arrivals.length);

  } catch (error) {
    console.error('Error loading arrivals:', error);
    $arrivalsList.html(`<li class="list-group-item text-danger">Failed to load arrivals: ${error.message}</li>`);
  }
}

// Route button click handler
$(document).on('click', '.route-btn', function() {
  const routeId = $(this).data('route-id');

  // Update state
  state.selectedRouteId = routeId;

  // Highlight selected route
  $('.route-btn').removeClass('btn-primary').addClass('btn-outline-primary');
  $(this).removeClass('btn-outline-primary').addClass('btn-primary');

  console.log('Route selected:', routeId);

  // Load arrivals between FROM and TO for this route
  loadArrivalsBetween(state.selectedFromStopId, state.selectedToStopId, routeId);
});
```

**⏳ TODO - Remove Old Functions:**
- Remove `loadBuses()` function
- Remove old `$stopSelect` event handler
- Remove old `$searchBtn` event handler
- Remove bus button click handler (replaced with route button handler)

---

## 📋 Reactive Update Flow

The system updates reactively based on user selections:

```
1. TRANSPORT TYPE CHANGE
   → Clear all selections
   → Reload regions (filtered)
   → Clear FROM, TO, routes, arrivals

2. REGION CHANGE
   → Clear FROM, TO, routes, arrivals
   → Load FROM stops for region

3. FROM STOP CHANGE
   → Clear TO, routes, arrivals
   → Load TO stops (reachable from FROM)

4. TO STOP CHANGE
   → Clear routes, arrivals
   → Load routes between FROM and TO

5. ROUTE SELECT
   → Clear arrivals
   → Load arrivals for FROM→TO on that route
```

---

## ✅ Requirements Checklist

**Backend:**
- ✅ Reachable stops query with is_active filtering
- ✅ Routes-between query with sequence ordering
- ✅ Arrivals-between query with route filtering
- ✅ Transport type classification applied
- ✅ All endpoints respect is_active = 1

**Frontend (Completed):**
- ✅ FROM/TO dropdowns in HTML
- ✅ State management updated
- ✅ loadFromStops() function
- ✅ loadToStops() function

**Frontend (TODO):**
- ⏳ Update all event handlers
- ⏳ Implement loadRoutesBetween()
- ⏳ Implement loadArrivalsBetween()
- ⏳ Add route button click handler
- ⏳ Remove old single-stop logic
- ⏳ Add UX messages for edge cases

**UX Messages Needed:**
- ✅ "No destinations reachable from this stop"
- ⏳ "No routes operate between these stops"
- ⏳ "No upcoming arrivals"

---

## 🧪 Testing Plan

1. **Reachable Stops:**
   - Select region → Select FROM stop → Verify TO dropdown populates
   - Change transport filter → Verify TO list updates

2. **Routes Between:**
   - Select FROM + TO → Verify route buttons appear
   - Verify badges show correct transport type

3. **Arrivals:**
   - Select route → Verify next 5 arrivals shown
   - Verify times are for FROM stop, trips going to TO

4. **Reactive Updates:**
   - Change region → Verify FROM/TO/routes clear
   - Change FROM → Verify TO/routes/arrivals clear
   - Change transport type → Verify everything reloads

5. **Edge Cases:**
   - FROM with no reachable stops → Show message
   - FROM/TO with no routes → Show message
   - Route with no arrivals → Show message
