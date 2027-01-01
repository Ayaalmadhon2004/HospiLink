import fs from 'fs';
import path from 'path';
import en from '../../frontend/src/i18n/locales/en.json';
import ar from '../../frontend/src/i18n/locales/ar.json';

// Every code the API can send must have a sentence in both languages: an Arabic user never falls back to English.
describe('error codes are translated', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/utils/apiResponse.ts'), 'utf8');
  const union = source.slice(source.indexOf('export type ErrorCode'), source.indexOf('export interface ApiErrorBody'));
  const codes = [...union.matchAll(/'([A-Z0-9_]+)'/g)].map((m) => m[1]!);

  it.each([
    ['en', en.errors.codes],
    ['ar', ar.errors.codes],
  ])('has a %s sentence for each code', (_lang, translated) => {
    expect(codes.filter((code) => !(code in translated))).toEqual([]);
  });
});
