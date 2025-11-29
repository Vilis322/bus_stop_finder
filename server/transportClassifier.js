/**
 * Transport Classification Module
 *
 * Classifies transport services as CITY or REGIONAL based on region strings.
 * Removes confusing operator codes (LV/MV/ÜTK/TA/MKM) from the UI.
 */

/**
 * Classification configuration
 * Maps region patterns to transport types
 */
const config = {
  // City transport operators (LV = Linnaveod / City Transport)
  cityOperators: [
    'Narva LV',
    'Tartu LV',
    'Tallinna TA',       // Tallinn City Transport Authority
    'Pärnu LV',
    'Kohtla-Järve LV'
  ],

  // Regional transport operators (MV = Maakonnaveod / County Transport, ÜTK = Ühistranspordikeskus / Public Transport Center)
  regionalOperators: [
    'Harjumaa ÜTK',
    'Hiiu MV',
    'Ida-Viru MV',
    'Järvamaa ÜTK',
    'Jõgeva ÜTK',
    'Lääne MV',
    'Lääne-Viru MV',
    'Pärnu MV',
    'Põlva MV',
    'Rapla MV',
    'Saare MV',
    'Tartu MV',
    'Valga MV',
    'Viljandi MV',
    'Võru MV',
    'MKM'                // Ministry of Economic Affairs and Communications (national routes)
  ],

  // Corrupted names that need fixing
  corruptedNames: {
    'Saareõ': 'Saare MV'
  },

  // Region display names (cleaned up for UI)
  displayNames: {
    'Narva LV': 'Narva',
    'Tartu LV': 'Tartu',
    'Tallinna TA': 'Tallinn',
    'Pärnu LV': 'Pärnu',
    'Kohtla-Järve LV': 'Kohtla-Järve',
    'Harjumaa ÜTK': 'Harju County',
    'Hiiu MV': 'Hiiu County',
    'Ida-Viru MV': 'Ida-Viru County',
    'Järvamaa ÜTK': 'Järva County',
    'Jõgeva ÜTK': 'Jõgeva County',
    'Lääne MV': 'Lääne County',
    'Lääne-Viru MV': 'Lääne-Viru County',
    'Pärnu MV': 'Pärnu County',
    'Põlva MV': 'Põlva County',
    'Rapla MV': 'Rapla County',
    'Saare MV': 'Saare County',
    'Tartu MV': 'Tartu County',
    'Valga MV': 'Valga County',
    'Viljandi MV': 'Viljandi County',
    'Võru MV': 'Võru County',
    'MKM': 'National Routes'
  },

  defaultTransportType: 'unknown'
};

/**
 * Fix corrupted region names
 * @param {string} regionString - Raw region string from database
 * @returns {string} Fixed region string
 */
function fixCorruptedName(regionString) {
  if (!regionString) return regionString;

  // Check if it's a known corrupted name
  if (config.corruptedNames[regionString]) {
    return config.corruptedNames[regionString];
  }

  return regionString;
}

/**
 * Classify a region/route as city or regional transport
 * @param {string} regionString - Region string from stops table (e.g., "Narva LV", "Harjumaa ÜTK")
 * @returns {string} Transport type: "city", "regional", or "unknown"
 */
export function classifyTransportType(regionString) {
  if (!regionString) {
    return config.defaultTransportType;
  }

  // Fix corrupted names first
  const fixedRegion = fixCorruptedName(regionString);

  // Check if it's a city operator
  if (config.cityOperators.includes(fixedRegion)) {
    return 'city';
  }

  // Check if it's a regional operator
  if (config.regionalOperators.includes(fixedRegion)) {
    return 'regional';
  }

  // Fallback: try to classify by suffix patterns
  if (fixedRegion.endsWith(' LV') || fixedRegion.endsWith(' TA')) {
    return 'city';
  }

  if (fixedRegion.endsWith(' MV') || fixedRegion.endsWith(' ÜTK') || fixedRegion === 'MKM') {
    return 'regional';
  }

  // Unknown
  return config.defaultTransportType;
}

/**
 * Get display name for a region (removes operator codes)
 * @param {string} regionString - Raw region string from database
 * @returns {string} Clean display name for UI
 */
export function getRegionDisplayName(regionString) {
  if (!regionString) {
    return 'Unknown Region';
  }

  // Fix corrupted names first
  const fixedRegion = fixCorruptedName(regionString);

  // Check if we have a configured display name
  if (config.displayNames[fixedRegion]) {
    return config.displayNames[fixedRegion];
  }

  // Fallback: strip operator codes manually
  return fixedRegion
    .replace(/ LV$/, '')
    .replace(/ MV$/, ' County')
    .replace(/ ÜTK$/, ' County')
    .replace(/ TA$/, '')
    .replace(/^MKM$/, 'National Routes');
}

/**
 * Check if a transport type should be included based on filter
 * @param {string} transportType - The transport type ("city", "regional", "unknown")
 * @param {string} filter - The filter value ("city", "regional", "both", or null)
 * @returns {boolean} True if should be included, false otherwise
 */
export function matchesTransportFilter(transportType, filter) {
  // No filter or "both" = include everything except unknown
  if (!filter || filter === 'both') {
    return transportType !== 'unknown';
  }

  // Specific filter: must match exactly
  return transportType === filter;
}

/**
 * Get all configuration (for testing purposes)
 * @returns {object} The full configuration object
 */
export function getConfig() {
  return config;
}
