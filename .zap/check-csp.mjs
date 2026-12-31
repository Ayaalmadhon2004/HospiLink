// Static guard for the SPA's Content-Security-Policy: ZAP can only filter alerts by rule id, so the web scan reports
// rule 10055 as a warning (see rules-web.tsv) and the parts that must never loosen are asserted here instead.
// usage (from the repository root): node .zap/check-csp.mjs
import { readFileSync } from 'node:fs';

const vercel = JSON.parse(readFileSync('frontend/vercel.json', 'utf8'));
const vercelCsp = vercel.headers.flatMap((r) => r.headers).find((h) => h.key === 'Content-Security-Policy')?.value;
const nginxCsp = /Content-Security-Policy "([^"]+)"/.exec(readFileSync('frontend/nginx.security-headers.conf', 'utf8'))?.[1];

const parse = (csp) =>
  Object.fromEntries(
    (csp ?? '').split(';').map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([name, ...values]) => [name, values]),
  );
const failures = [];
const policies = { 'vercel.json': parse(vercelCsp), 'nginx.security-headers.conf': parse(nginxCsp) };

for (const [file, csp] of Object.entries(policies)) {
  for (const directive of ['default-src', 'script-src', 'base-uri', 'form-action', 'frame-ancestors']) {
    const values = csp[directive];
    if (!values) failures.push(`${file}: ${directive} is missing`);
    else if (values.some((v) => v.includes('*') || v.startsWith("'unsafe-") || v === 'data:' || v === 'https:' || v === 'http:')) {
      failures.push(`${file}: ${directive} is too permissive: ${values.join(' ')}`);
    }
  }
}

// Only connect-src differs on purpose (each host talks to its own API).
const [a, b] = Object.values(policies);
for (const directive of new Set([...Object.keys(a), ...Object.keys(b)])) {
  if (directive !== 'connect-src' && String(a[directive]) !== String(b[directive])) {
    failures.push(`${directive} differs between vercel.json and nginx.security-headers.conf`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('CSP check passed');
