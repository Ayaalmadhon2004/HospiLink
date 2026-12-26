import { describe, it, expect } from 'vitest';
import { firstResultRow } from './labCatalog';
import type { LabTest } from '../types/clinical';

const potassium: LabTest = { id: '1', name: 'Potassium', code: 'K', unit: 'mmol/L', refLow: 1, refHigh: 2, criticalLow: 0, criticalHigh: null, active: true };

describe('firstResultRow', () => {
  it('fills unit and limits by code or name', () => {
    expect(firstResultRow([potassium], { testName: 'other', testCode: 'k' })).toMatchObject({ unit: 'mmol/L', refLow: '1', criticalLow: '0', criticalHigh: '' });
    expect(firstResultRow([potassium], { testName: ' potassium ', testCode: null }).refHigh).toBe('2');
  });
  it('leaves limits empty for an unlisted test', () => {
    expect(firstResultRow([potassium], { testName: 'Sodium', testCode: null })).toMatchObject({ analyte: 'Sodium', unit: '', refLow: '' });
  });
});
