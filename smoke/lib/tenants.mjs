import fs from 'node:fs';

// Browser options every script shares. Staging sites sit behind HTTP basic auth;
// Cloudflare challenges the runner unless a skip rule matches a header it sends.
export function contextOptions() {
  const { HYKU_BASIC_AUTH_USER: username, HYKU_BASIC_AUTH_PASSWORD: password, SMOKE_EXTRA_HEADERS: headers } = process.env;
  return {
    ignoreHTTPSErrors: process.env.SMOKE_IGNORE_HTTPS_ERRORS === 'true',
    ...(username ? { httpCredentials: { username, password: password || '' } } : {}),
    ...(headers ? { extraHTTPHeaders: JSON.parse(headers) } : {}),
  };
}

// The tenants to check, as base URLs. SMOKE_TENANTS takes a comma-separated
// list, or a path to the JSON file `npm run tenants` writes.
export function tenants() {
  const value = process.env.SMOKE_TENANTS || 'tenants.json';
  const list = fs.existsSync(value) ? JSON.parse(fs.readFileSync(value, 'utf8')) : value.split(',');
  const urls = list.map((url) => url.trim().replace(/\/+$/, '')).filter(Boolean);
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
