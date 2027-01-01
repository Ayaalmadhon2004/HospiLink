import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import i18n, { i18nReady } from '../i18n';

await i18nReady;

// Tests assert English strings; reset language (and dir/lang) after each test.
beforeEach(async () => {
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
});
