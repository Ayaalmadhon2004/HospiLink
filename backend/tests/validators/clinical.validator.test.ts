import { updateLabTestSchema } from '../../src/validators/clinical.validator';

describe('updateLabTestSchema', () => {
  it('keeps null (clear the limit) apart from a missing key (keep it)', () => {
    expect(updateLabTestSchema.parse({ refLow: null })).toEqual({ refLow: null });
    expect(updateLabTestSchema.parse({ name: 'Na' })).not.toHaveProperty('refLow', null);
  });
});
