# HospiLink frontend

React 19, Vite 8, TypeScript and Tailwind CSS 4. The project overview and backend setup are in the [main README](../README.md).

## Running it

```bash
npm install
cp .env.example .env     # VITE_API_URL is required
npm run dev              # http://localhost:5173
```

## Checks

```bash
npm run lint
npm run build
npm test
npm run test:e2e         # browser tests with a mocked API
```

`npm run test:e2e:real` runs the browser tests against the real backend. It needs a throwaway database, see [docs/E2E_REAL.md](../docs/E2E_REAL.md).

## Where things are

- `src/pages` has one component per route.
- `src/components` holds the interface pieces, grouped by area.
- `src/hooks` and `src/services` handle state and API calls.
- `src/i18n` has the English and Arabic texts.
- `src/index.css` defines the colours, corners and dark theme.
