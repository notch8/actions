import fs from 'node:fs';

const certsDir = new URL('../certs/', import.meta.url);

// Browser options every script shares. Staging sites sit behind HTTP basic auth;
// Cloudflare challenges the runner unless it presents the smoke client cert.
export function contextOptions() {
  const { HYKU_BASIC_AUTH_USER: username, HYKU_BASIC_AUTH_PASSWORD: password, SMOKE_EXTRA_HEADERS: headers } = process.env;
  const certificates = clientCertificates();
  return {
    ignoreHTTPSErrors: process.env.SMOKE_IGNORE_HTTPS_ERRORS === 'true',
    ...(username ? { httpCredentials: { username, password: password || '' } } : {}),
    ...(headers ? { extraHTTPHeaders: JSON.parse(headers) } : {}),
    ...(certificates.length ? { clientCertificates: certificates } : {}),
  };
}

// certs/<zone>.pem is the zone's smoke cert (notch8-ops terraform/cloudflare/mtls.tf); it covers subdomains, not the apex.
function clientCertificates() {
  const key = process.env.SMOKE_MTLS_KEY;
  if (!key) return [];
  const zones = fs.readdirSync(certsDir).filter((file) => file.endsWith('.pem')).map((file) => file.slice(0, -4));
  return origins().flatMap((origin) => {
    const zone = zones.find((name) => new URL(origin).hostname.endsWith(`.${name}`));
    return zone ? [{ origin, cert: fs.readFileSync(new URL(`${zone}.pem`, certsDir)), key: Buffer.from(key) }] : [];
  });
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
