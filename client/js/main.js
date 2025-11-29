console.log("client loaded");

// Application state
const state = {
  selectedRegionId: null,
  selectedFromStopId: null,
  selectedToStopId: null,
  selectedRouteId: null,
  transportFilter: 'both'  // Default to show all transport
};

// DOM Elements
const $messages = $('#messages');
const $geoBtn = $('#geo-btn');
const $clearBtn = $('#clear-btn');
const $regionInput = $('#region-input');
const $fromStopInput = $('#from-stop-input');
const $toStopInput = $('#to-stop-input');
const $routesList = $('#routes-list');
const $arrivalsList = $('#arrivals-list');

// Data storage for autocomplete
let regionsData = [];
let fromStopsData = [];
let toStopsData = [];

/**
 * Display a message to the user
 * @param {string} message - The message text
 * @param {string} type - Bootstrap alert type (info, success, danger, warning)
 */
function showMessage(message, type = 'info') {
  $messages.html(`
    <div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>
  `);
}

/**
 * Clear all messages
 */
function clearMessages() {
  $messages.empty();
}

/**
 * Format stop label for display with consistent en dash separator
 * Format: stop_name – [content] where content varies based on available fields
 * The en dash (–) is ALWAYS used as separator after stop_name when any other field exists
 *
 * @param {Object} stop - Stop object with name, desc, area, code properties
 * @returns {string} Formatted label
 *
 * Examples:
 *   All fields:           "Aarna – Ahja suunas, Põlva vald (6500002-1)"
 *   No desc, has area:    "Aarna – Põlva vald (6500002-1)"
 *   No desc/area:         "Aarna – (6500002-1)"
 *   Only name + desc:     "Aarna – Ahja suunas"
 *   Name only:            "Aarna"
 */
function formatStopLabel(stop) {
  // Helper to check if value is non-empty
  const hasValue = (val) => val && typeof val === 'string' && val.trim().length > 0;

  // Start with stop name (always present)
  const name = stop.name || 'Unknown';

  // Build the content after the en dash
  const parts = [];

  // Add description first if present
  if (hasValue(stop.desc)) {
    parts.push(stop.desc.trim());
  }

  // Add area (with comma if desc exists)
  if (hasValue(stop.area)) {
    if (parts.length > 0) {
      // If we have desc, add comma before area
      parts.push(`, ${stop.area.trim()}`);
    } else {
      // If no desc, area comes first (no comma)
      parts.push(stop.area.trim());
    }
  }

  // Add code in parentheses if present
  if (hasValue(stop.code)) {
    parts.push(` (${stop.code.trim()})`);
  }

  // If we have any content after the name, add it with en dash separator
  if (parts.length > 0) {
    return `${name} – ${parts.join('')}`;
  }

  // Otherwise just return the name
  return name;
}

/**
 * Load regions from the API and initialize autocomplete
 */
async function loadRegions() {
  try {
    showMessage('Loading regions...', 'info');

    const url = `/regions?transport=${encodeURIComponent(state.transportFilter)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load regions');
    }

    if (!data.regions || data.regions.length === 0) {
      showMessage('No regions found for selected transport type', 'warning');
      regionsData = [];
      $regionInput.autocomplete('option', 'source', []);
      return;
    }

    // Store regions data for autocomplete
    regionsData = data.regions.map(region => ({
      label: region.displayName,  // What user sees
      value: region.displayName,  // What gets inserted
      id: region.id               // Region ID for backend
    }));

    // Initialize or update autocomplete source
    $regionInput.autocomplete('option', 'source', regionsData);

    clearMessages();
    console.log('Regions loaded:', data.regions.length);

  } catch (error) {
    console.error('Error loading regions:', error);
    showMessage('Failed to load regions: ' + error.message, 'danger');
  }
}

/**
 * Load FROM stops for a selected region
 * @param {string} regionId - The region identifier
 */
async function loadFromStops(regionId) {
  try {
    showMessage('Loading stops...', 'info');

    // Disable FROM stop input while loading
    $fromStopInput.prop('disabled', true).attr('placeholder', 'Loading...');

    const response = await fetch(`/stops?region=${encodeURIComponent(regionId)}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load stops');
    }

    if (!data.stops || data.stops.length === 0) {
      showMessage('No active stops found for this region', 'warning');
      fromStopsData = [];
      $fromStopInput.autocomplete('option', 'source', []);
      $fromStopInput.attr('placeholder', 'No active stops available');
      return;
    }

    // Store FROM stops data for autocomplete
    fromStopsData = data.stops.map(stop => ({
      label: formatStopLabel(stop),  // What user sees
      value: formatStopLabel(stop),  // What gets inserted
      id: stop.id                    // Stop ID for backend
    }));

    // Initialize or update autocomplete source
    $fromStopInput.autocomplete('option', 'source', fromStopsData);
    $fromStopInput.prop('disabled', false).attr('placeholder', 'Start typing to search stops...');

    clearMessages();
    console.log('FROM stops loaded:', data.stops.length);

  } catch (error) {
    console.error('Error loading FROM stops:', error);
    showMessage('Failed to load stops: ' + error.message, 'danger');
    fromStopsData = [];
    $fromStopInput.autocomplete('option', 'source', []);
    $fromStopInput.attr('placeholder', 'Error loading stops');
  }
}

/**
 * Load TO stops (reachable from FROM stop)
 * @param {string} fromStopId - The FROM stop identifier
 */
async function loadToStops(fromStopId) {
  try {
    $toStopInput.prop('disabled', true).attr('placeholder', 'Loading reachable stops...');

    const url = `/reachable-stops?from=${encodeURIComponent(fromStopId)}&transport=${encodeURIComponent(state.transportFilter)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to load reachable stops');
    }

    if (!data.stops || data.stops.length === 0) {
      showMessage('No destinations reachable from this stop', 'warning');
      toStopsData = [];
      $toStopInput.autocomplete('option', 'source', []);
      $toStopInput.attr('placeholder', 'No reachable stops');
      return;
    }

    // Store TO stops data for autocomplete
    toStopsData = data.stops.map(stop => ({
      label: formatStopLabel(stop),  // What user sees
      value: formatStopLabel(stop),  // What gets inserted
      id: stop.id                    // Stop ID for backend
    }));

    // Initialize or update autocomplete source
    $toStopInput.autocomplete('option', 'source', toStopsData);
    $toStopInput.prop('disabled', false).attr('placeholder', 'Start typing to search stops...');

    console.log('TO stops loaded:', data.stops.length);

  } catch (error) {
    console.error('Error loading TO stops:', error);
    showMessage('Failed to load reachable stops: ' + error.message, 'danger');
    toStopsData = [];
    $toStopInput.autocomplete('option', 'source', []);
    $toStopInput.attr('placeholder', 'Error loading reachable stops');
  }
}

/**
 * Handle transport type change
 */
$('input[name="transport-type"]').on('change', function() {
  const transportType = $(this).val();
  console.log('Transport type changed to:', transportType);

  // Update state
  state.transportFilter = transportType;
  state.selectedRegionId = null;
  state.selectedFromStopId = null;
  state.selectedToStopId = null;
  state.selectedRouteId = null;

  // Reset UI
  $regionInput.val('');
  $fromStopInput.val('').prop('disabled', true).attr('placeholder', 'First select a region...');
  $toStopInput.val('').prop('disabled', true).attr('placeholder', 'First select FROM stop...');
  fromStopsData = [];
  toStopsData = [];
  $routesList.empty();
  $arrivalsList.empty();
  clearMessages();

  // Reload regions with new filter
  loadRegions();
});

/**
 * Initialize region autocomplete
 */
$regionInput.autocomplete({
  minLength: 0,
  source: regionsData,
  select: function(event, ui) {
    // Find the full region object by display name
    const selectedRegion = regionsData.find(r => r.id === ui.item.id);

    if (selectedRegion) {
      // Save selected region and load FROM stops
      state.selectedRegionId = selectedRegion.id;
      state.selectedFromStopId = null;
      state.selectedToStopId = null;
      state.selectedRouteId = null;

      // Clear FROM and TO inputs
      $fromStopInput.val('').prop('disabled', true).attr('placeholder', 'Loading...');
      $toStopInput.val('').prop('disabled', true).attr('placeholder', 'First select FROM stop...');
      fromStopsData = [];
      toStopsData = [];
      $routesList.empty();
      $arrivalsList.empty();

      console.log('Region selected:', selectedRegion.id);
      loadFromStops(selectedRegion.id);
    }
  }
}).on('focus', function() {
  // Show all options when focused
  $(this).autocomplete('search', '');
});

/**
 * Initialize FROM stop autocomplete
 */
$fromStopInput.autocomplete({
  minLength: 0,
  source: fromStopsData,
  select: function(event, ui) {
    // Find the full stop object
    const selectedStop = fromStopsData.find(s => s.id === ui.item.id);

    if (selectedStop) {
      // Save selected FROM stop and load reachable TO stops
      state.selectedFromStopId = selectedStop.id;
      state.selectedToStopId = null;
      state.selectedRouteId = null;

      // Clear TO input
      $toStopInput.val('').prop('disabled', true).attr('placeholder', 'Loading...');
      toStopsData = [];
      $routesList.empty();
      $arrivalsList.empty();

      console.log('FROM stop selected:', selectedStop.id);
      loadToStops(selectedStop.id);
    }
  }
}).on('focus', function() {
  if (!$(this).prop('disabled')) {
    $(this).autocomplete('search', '');
  }
});

/**
 * Initialize TO stop autocomplete
 */
$toStopInput.autocomplete({
  minLength: 0,
  source: toStopsData,
  select: function(event, ui) {
    // Find the full stop object
    const selectedStop = toStopsData.find(s => s.id === ui.item.id);

    if (selectedStop) {
      // Save selected TO stop and load routes between FROM and TO
      state.selectedToStopId = selectedStop.id;
      state.selectedRouteId = null;
      $arrivalsList.empty();

      console.log('TO stop selected:', selectedStop.id);
      loadRoutesBetween(state.selectedFromStopId, selectedStop.id);
    }
  }
}).on('focus', function() {
  if (!$(this).prop('disabled')) {
    $(this).autocomplete('search', '');
  }
});

/**
 * Sort bus lines with natural sorting (numeric part first, then letter suffix)
 * Examples: 1, 2, 10, 10A, 11
 * @param {Array} buses - Array of bus objects with 'line' property
 * @returns {Array} Sorted array of buses
 */
function sortBuses(buses) {
  return buses.sort((a, b) => {
    const lineA = a.line;
    const lineB = b.line;

    // Extract numeric and letter parts
    const matchA = lineA.match(/^(\d+)([A-Za-z]*)$/);
    const matchB = lineB.match(/^(\d+)([A-Za-z]*)$/);

    if (!matchA || !matchB) {
      // Fallback to string comparison if pattern doesn't match
      return lineA.localeCompare(lineB);
    }

    const numA = parseInt(matchA[1], 10);
    const numB = parseInt(matchB[1], 10);
    const suffixA = matchA[2];
    const suffixB = matchB[2];

    // Compare numeric part first
    if (numA !== numB) {
      return numA - numB;
    }

    // If numeric parts are equal, compare letter suffix
    return suffixA.localeCompare(suffixB);
  });
}

/**
 * Load routes operating between FROM and TO stops
 * @param {string} fromStopId - The FROM stop identifier
 * @param {string} toStopId - The TO stop identifier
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

    // Sort routes naturally (1, 2, 10, 10A, 11)
    const sortedRoutes = sortBuses(data.routes);  // Reuse sort function

    // Render route buttons with transport type badge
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
 * @param {string} fromStopId - The FROM stop identifier
 * @param {string} toStopId - The TO stop identifier
 * @param {string} routeId - The route identifier
 */
async function loadArrivalsBetween(fromStopId, toStopId, routeId) {
  try {
    // Show loading state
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

    // Render arrivals (backend already limits to 5)
    let html = '';
    data.arrivals.forEach(arrival => {
      // Convert ISO time to local time format (HH:MM)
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

/**
 * Handle route button clicks
 */
$(document).on('click', '.route-btn', function() {
  const routeId = $(this).data('route-id');

  // Update state
  state.selectedRouteId = routeId;

  // Highlight selected route button by switching to solid primary style
  $('.route-btn').removeClass('btn-primary').addClass('btn-outline-primary');
  $(this).removeClass('btn-outline-primary').addClass('btn-primary');

  console.log('Route selected:', routeId);

  // Load arrivals between FROM and TO for this route
  loadArrivalsBetween(state.selectedFromStopId, state.selectedToStopId, routeId);
});

/**
 * Handle geolocation button click
 */
$geoBtn.on('click', async function() {
  // Check if geolocation is supported
  if (!navigator.geolocation) {
    showMessage('Geolocation is not supported by your browser', 'danger');
    return;
  }

  // Disable button and show loading state
  $geoBtn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>Getting location...');

  try {
    // Get user's current position
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      });
    });

    const { latitude, longitude } = position.coords;
    console.log(`User location: ${latitude}, ${longitude}`);

    showMessage('Finding nearest stop...', 'info');

    // Request nearest stop from backend
    const url = `/nearest-stop?lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&transport=${encodeURIComponent(state.transportFilter)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to find nearest stop');
    }

    if (!data.stop) {
      showMessage('No active stops found nearby', 'warning');
      return;
    }

    const stop = data.stop;
    console.log('Nearest stop:', stop);

    // Auto-fill region input
    $regionInput.val(stop.region_display);

    // Update state with region
    state.selectedRegionId = stop.region;
    state.selectedFromStopId = stop.stop_id;
    state.selectedToStopId = null;
    state.selectedRouteId = null;

    // Load FROM stops for this region
    await loadFromStops(stop.region);

    // Auto-fill FROM stop input with formatted stop label
    const stopLabel = formatStopLabel({
      name: stop.stop_name,
      code: stop.stop_code,
      desc: stop.stop_desc,
      area: stop.stop_area
    });
    $fromStopInput.val(stopLabel);

    // Load reachable TO stops from this FROM stop
    await loadToStops(stop.stop_id);

    // Clear TO stop, routes, and arrivals
    $toStopInput.val('');
    $routesList.empty();
    $arrivalsList.empty();

    showMessage(`Using nearest stop: ${stop.stop_name}`, 'success');

  } catch (error) {
    console.error('Geolocation error:', error);

    if (error.code === 1) {
      showMessage('Location permission denied. Please enable location access.', 'danger');
    } else if (error.code === 2) {
      showMessage('Location unavailable. Please try again.', 'danger');
    } else if (error.code === 3) {
      showMessage('Location request timed out. Please try again.', 'danger');
    } else {
      showMessage('Failed to get location: ' + error.message, 'danger');
    }
  } finally {
    // Re-enable button and restore original text
    $geoBtn.prop('disabled', false).html('<i class="bi bi-geo-alt-fill"></i> Use My Location');
  }
});

/**
 * Handle Clear All button click
 */
$clearBtn.on('click', function() {
  console.log('Clear All clicked');

  // Clear all state variables
  state.selectedRegionId = null;
  state.selectedFromStopId = null;
  state.selectedToStopId = null;
  state.selectedRouteId = null;
  // Keep transportFilter as-is (preserve user's transport type selection)

  // Clear all input fields
  $regionInput.val('');
  $fromStopInput.val('').prop('disabled', true).attr('placeholder', 'First select a region...');
  $toStopInput.val('').prop('disabled', true).attr('placeholder', 'First select FROM stop...');

  // Clear autocomplete data arrays
  fromStopsData = [];
  toStopsData = [];

  // Clear route buttons and arrivals
  $routesList.empty();
  $arrivalsList.empty();

  // Clear any messages (including "Using nearest stop" banner)
  clearMessages();

  console.log('All fields cleared');
});

/**
 * Initialize the application
 */
$(document).ready(function() {
  console.log('Bus Stop Finder initialized');
  loadRegions();
});
