import fs from 'node:fs';

// Browser options every script shares. Staging sites sit behind HTTP basic auth;
// Cloudflare challenges the runner unless it presents the smoke client cert.
export function contextOptions() {
  const { SMOKE_EXTRA_HEADERS: headers } = process.env;
  // Hyku's own defaults (ApplicationController); only sent to a site that asks for a login.
  const username = process.env.HYKU_BASIC_AUTH_USER || 'samvera';
  const password = process.env.HYKU_BASIC_AUTH_PASSWORD || 'hyku';
  const certificates = clientCertificates();
  return {
    ignoreHTTPSErrors: process.env.SMOKE_IGNORE_HTTPS_ERRORS === 'true',
    httpCredentials: { username, password },
    ...(headers ? { extraHTTPHeaders: JSON.parse(headers) } : {}),
    ...(certificates.length ? { clientCertificates: certificates } : {}),
  };
}

// SMOKE_MTLS_PEM is the zone's smoke client cert plus its key (notch8-ops terraform/cloudflare/mtls.tf); hosts without mTLS never ask for it.
function clientCertificates() {
  const pem = process.env.SMOKE_MTLS_PEM;
  if (!pem) return [];
  const cert = pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)?.[0];
  const key = pem.match(/-----BEGIN ((?:EC |RSA )?PRIVATE KEY)-----[\s\S]+?-----END \1-----/)?.[0];
  if (!cert || !key) throw new Error('SMOKE_MTLS_PEM needs a CERTIFICATE block and a PRIVATE KEY block.');
  return origins().map((origin) => ({ origin, cert: Buffer.from(cert), key: Buffer.from(key) }));
}

function origins() {
  const urls = [process.env.SMOKE_ROOT_URL, ...tenantList()].filter(Boolean);
  return [...new Set(urls.map((url) => new URL(url).origin))];
}

function tenantList() {
  const value = process.env.SMOKE_TENANTS || 'tenants.json';
  const list = fs.existsSync(value) ? JSON.parse(fs.readFileSync(value, 'utf8')) : value.split(',');
  return list.map((url) => url.trim().replace(/\/+$/, '')).filter((url) => url && url !== 'tenants.json');
}

// The tenants to check, as base URLs. SMOKE_TENANTS takes a comma-separated
// list, or a path to the JSON file `npm run tenants` writes.
export function tenants() {
  const urls = tenantList();
  if (urls.length === 0) {
    throw new Error('No tenants to check: set SMOKE_TENANTS, or run `npm run tenants` with SMOKE_ROOT_URL set.');
  }
  return urls;
}

// Words in the header, navigation and footer that are exactly `false` or
// `nil`: a setting or translation that rendered its raw value.
export async function literalsInChrome(page) {
  return page.evaluate(() => {
    const nodes = document.querySelectorAll('header, nav, footer, .navbar, title');
    const words = [...nodes].flatMap((node) => (node.innerText || node.textContent || '').split(/\s+/));
    return [...new Set(words.filter((word) => word === 'false' || word === 'nil'))];
  });
}
