import type { LabOrder, LabResultDraft, LabTest } from '../types/clinical';

const same = (a: string | null, b: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const text = (n: number | null) => (n === null ? '' : String(n));

/** The catalogue entry for an order: by code first, then by name. */
export const findLabTest = (tests: LabTest[], order: Pick<LabOrder, 'testName' | 'testCode'>): LabTest | undefined =>
  tests.find((t) => same(t.code, order.testCode)) ?? tests.find((t) => same(t.name, order.testName));

/** First result row of an order, with the catalogue's unit and limits when the test is listed. */
export const firstResultRow = (tests: LabTest[], order: Pick<LabOrder, 'testName' | 'testCode'>): LabResultDraft => {
  const test = findLabTest(tests, order);
  return {
    analyte: order.testName, value: '', unit: test?.unit ?? '',
    refLow: text(test?.refLow ?? null), refHigh: text(test?.refHigh ?? null),
    criticalLow: text(test?.criticalLow ?? null), criticalHigh: text(test?.criticalHigh ?? null),
  };
};
