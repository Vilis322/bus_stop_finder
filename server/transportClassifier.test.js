/**
 * Unit tests for transportClassifier module
 */

import {
  classifyTransportType,
  getRegionDisplayName,
  matchesTransportFilter,
  getConfig
} from './transportClassifier.js';

describe('classifyTransportType', () => {
  describe('City transport classification', () => {
    test('should classify Narva LV as city transport', () => {
      expect(classifyTransportType('Narva LV')).toBe('city');
    });

    test('should classify Tartu LV as city transport', () => {
      expect(classifyTransportType('Tartu LV')).toBe('city');
    });

    test('should classify Tallinna TA as city transport', () => {
      expect(classifyTransportType('Tallinna TA')).toBe('city');
    });

    test('should classify Pärnu LV as city transport', () => {
      expect(classifyTransportType('Pärnu LV')).toBe('city');
    });

    test('should classify Kohtla-Järve LV as city transport', () => {
      expect(classifyTransportType('Kohtla-Järve LV')).toBe('city');
    });
  });

  describe('Regional transport classification', () => {
    test('should classify Harjumaa ÜTK as regional transport', () => {
      expect(classifyTransportType('Harjumaa ÜTK')).toBe('regional');
    });

    test('should classify Hiiu MV as regional transport', () => {
      expect(classifyTransportType('Hiiu MV')).toBe('regional');
    });

    test('should classify Ida-Viru MV as regional transport', () => {
      expect(classifyTransportType('Ida-Viru MV')).toBe('regional');
    });

    test('should classify Põlva MV as regional transport', () => {
      expect(classifyTransportType('Põlva MV')).toBe('regional');
    });

    test('should classify MKM as regional transport', () => {
      expect(classifyTransportType('MKM')).toBe('regional');
    });
  });

  describe('Corrupted name handling', () => {
    test('should fix Saareõ to Saare MV and classify as regional', () => {
      expect(classifyTransportType('Saareõ')).toBe('regional');
    });
  });

  describe('Fallback patterns', () => {
    test('should classify unknown LV suffix as city', () => {
      expect(classifyTransportType('Unknown City LV')).toBe('city');
    });

    test('should classify unknown TA suffix as city', () => {
      expect(classifyTransportType('Unknown TA')).toBe('city');
    });

    test('should classify unknown MV suffix as regional', () => {
      expect(classifyTransportType('Unknown County MV')).toBe('regional');
    });

    test('should classify unknown ÜTK suffix as regional', () => {
      expect(classifyTransportType('Unknown ÜTK')).toBe('regional');
    });
  });

  describe('Unknown classification', () => {
    test('should classify null as unknown', () => {
      expect(classifyTransportType(null)).toBe('unknown');
    });

    test('should classify undefined as unknown', () => {
      expect(classifyTransportType(undefined)).toBe('unknown');
    });

    test('should classify empty string as unknown', () => {
      expect(classifyTransportType('')).toBe('unknown');
    });

    test('should classify completely unknown region as unknown', () => {
      expect(classifyTransportType('Mars Transport')).toBe('unknown');
    });
  });
});

describe('getRegionDisplayName', () => {
  describe('City transport display names', () => {
    test('should display Narva LV as Narva', () => {
      expect(getRegionDisplayName('Narva LV')).toBe('Narva');
    });

    test('should display Tartu LV as Tartu', () => {
      expect(getRegionDisplayName('Tartu LV')).toBe('Tartu');
    });

    test('should display Tallinna TA as Tallinn', () => {
      expect(getRegionDisplayName('Tallinna TA')).toBe('Tallinn');
    });

    test('should display Pärnu LV as Pärnu', () => {
      expect(getRegionDisplayName('Pärnu LV')).toBe('Pärnu');
    });
  });

  describe('Regional transport display names', () => {
    test('should display Harjumaa ÜTK as Harju County', () => {
      expect(getRegionDisplayName('Harjumaa ÜTK')).toBe('Harju County');
    });

    test('should display Hiiu MV as Hiiu County', () => {
      expect(getRegionDisplayName('Hiiu MV')).toBe('Hiiu County');
    });

    test('should display Põlva MV as Põlva County', () => {
      expect(getRegionDisplayName('Põlva MV')).toBe('Põlva County');
    });

    test('should display MKM as National Routes', () => {
      expect(getRegionDisplayName('MKM')).toBe('National Routes');
    });
  });

  describe('Corrupted name fixing', () => {
    test('should fix and display Saareõ as Saare County', () => {
      expect(getRegionDisplayName('Saareõ')).toBe('Saare County');
    });
  });

  describe('Fallback display names', () => {
    test('should strip LV suffix from unknown regions', () => {
      expect(getRegionDisplayName('Unknown City LV')).toBe('Unknown City');
    });

    test('should convert MV suffix to County', () => {
      expect(getRegionDisplayName('Unknown Region MV')).toBe('Unknown Region County');
    });

    test('should convert ÜTK suffix to County', () => {
      expect(getRegionDisplayName('Unknown ÜTK')).toBe('Unknown County');
    });

    test('should strip TA suffix', () => {
      expect(getRegionDisplayName('Unknown TA')).toBe('Unknown');
    });
  });

  describe('Edge cases', () => {
    test('should handle null gracefully', () => {
      expect(getRegionDisplayName(null)).toBe('Unknown Region');
    });

    test('should handle undefined gracefully', () => {
      expect(getRegionDisplayName(undefined)).toBe('Unknown Region');
    });

    test('should handle empty string gracefully', () => {
      expect(getRegionDisplayName('')).toBe('Unknown Region');
    });
  });
});

describe('matchesTransportFilter', () => {
  describe('No filter / both filter', () => {
    test('should include city transport when filter is null', () => {
      expect(matchesTransportFilter('city', null)).toBe(true);
    });

    test('should include regional transport when filter is null', () => {
      expect(matchesTransportFilter('regional', null)).toBe(true);
    });

    test('should exclude unknown transport when filter is null', () => {
      expect(matchesTransportFilter('unknown', null)).toBe(false);
    });

    test('should include city transport when filter is both', () => {
      expect(matchesTransportFilter('city', 'both')).toBe(true);
    });

    test('should include regional transport when filter is both', () => {
      expect(matchesTransportFilter('regional', 'both')).toBe(true);
    });

    test('should exclude unknown transport when filter is both', () => {
      expect(matchesTransportFilter('unknown', 'both')).toBe(false);
    });
  });

  describe('City filter', () => {
    test('should include city transport when filter is city', () => {
      expect(matchesTransportFilter('city', 'city')).toBe(true);
    });

    test('should exclude regional transport when filter is city', () => {
      expect(matchesTransportFilter('regional', 'city')).toBe(false);
    });

    test('should exclude unknown transport when filter is city', () => {
      expect(matchesTransportFilter('unknown', 'city')).toBe(false);
    });
  });

  describe('Regional filter', () => {
    test('should exclude city transport when filter is regional', () => {
      expect(matchesTransportFilter('city', 'regional')).toBe(false);
    });

    test('should include regional transport when filter is regional', () => {
      expect(matchesTransportFilter('regional', 'regional')).toBe(true);
    });

    test('should exclude unknown transport when filter is regional', () => {
      expect(matchesTransportFilter('unknown', 'regional')).toBe(false);
    });
  });
});

describe('getConfig', () => {
  test('should return configuration object', () => {
    const config = getConfig();
    expect(config).toBeDefined();
    expect(config.cityOperators).toBeDefined();
    expect(config.regionalOperators).toBeDefined();
    expect(config.displayNames).toBeDefined();
    expect(config.defaultTransportType).toBe('unknown');
  });

  test('should have Narva LV in city operators', () => {
    const config = getConfig();
    expect(config.cityOperators).toContain('Narva LV');
  });

  test('should have Harjumaa ÜTK in regional operators', () => {
    const config = getConfig();
    expect(config.regionalOperators).toContain('Harjumaa ÜTK');
  });

  test('should have corrupted name mapping for Saareõ', () => {
    const config = getConfig();
    expect(config.corruptedNames['Saareõ']).toBe('Saare MV');
  });
});

describe('Integration tests', () => {
  test('should correctly classify and display all configured city regions', () => {
    const config = getConfig();
    config.cityOperators.forEach(region => {
      expect(classifyTransportType(region)).toBe('city');
      const displayName = getRegionDisplayName(region);
      expect(displayName).not.toContain(' LV');
      expect(displayName).not.toContain(' TA');
    });
  });

  test('should correctly classify and display all configured regional regions', () => {
    const config = getConfig();
    config.regionalOperators.forEach(region => {
      if (region !== 'MKM') {  // MKM is special case
        expect(classifyTransportType(region)).toBe('regional');
        const displayName = getRegionDisplayName(region);
        expect(displayName).not.toContain(' MV');
        expect(displayName).not.toContain(' ÜTK');
      }
    });
  });

  test('should handle complete workflow: corrupted name -> classification -> display', () => {
    const corruptedRegion = 'Saareõ';

    // Classification should fix the name internally
    const transportType = classifyTransportType(corruptedRegion);
    expect(transportType).toBe('regional');

    // Display name should be clean
    const displayName = getRegionDisplayName(corruptedRegion);
    expect(displayName).toBe('Saare County');

    // Filtering should work correctly
    expect(matchesTransportFilter(transportType, 'regional')).toBe(true);
    expect(matchesTransportFilter(transportType, 'city')).toBe(false);
  });
});
