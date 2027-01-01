import { describe, it, expect } from 'vitest';
import i18n from '..';

// The test setup loads English only, like a visitor whose browser is set to English.
describe('lazy locales', () => {
  it('downloads the other language only when it is chosen, and shows no raw key', async () => {
    expect(i18n.hasResourceBundle('ar', 'translation')).toBe(false);

    await i18n.changeLanguage('ar');

    expect(i18n.hasResourceBundle('ar', 'translation')).toBe(true);
    expect(i18n.t('errors.forbidden')).not.toBe('errors.forbidden');
    expect(document.documentElement.dir).toBe('rtl');
  });
});
