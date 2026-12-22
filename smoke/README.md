# Post-deploy smoke checks (draft, phase 1)

Browser checks that run against a deployed Hyku site (Hyku itself or a knapsack) after a deploy and report pass/fail. Phase 1 is read-only and needs no credentials.

| Check | What it does | Fails the run? |
| --- | --- | --- |
| `tests/tenant-pages.spec.js` | For every tenant, the homepage, a catalog search and the first work in the results return 200, with no literal `false` or `nil` in the header, navigation, footer or title | Yes |
| `scripts/scan-logs.sh` | Lists 500s the web pods logged in the minutes after the deploy | Yes |
| `scripts/snapshot-text.mjs` + `scripts/diff-text.mjs` | Saves the visible text of fixed pages before the deploy, and lists what changed after it | No, report only |

The text diff reports and never fails. Data changes make it noisy, but it catches text and label regressions no test asserts. For example, notch8/palni_palci_knapsack#788 renamed the tab title from "Hyku Commons" to "Hyku" while every page still returned 200.

## Running it

```bash
cd smoke
npm ci
npx playwright install chromium

# Which tenants: a list...
export SMOKE_TENANTS=https://tenant-a.example.org,https://tenant-b.example.org
# ...or discover them from a global index page that lists institutions
# (Hyku Commons style; base Hyku's admin page does not list tenants).
SMOKE_ROOT_URL=https://admin.example.org npm run tenants   # writes tenants.json

npx playwright test

# Text diff around a deploy
npm run snapshot -- snapshots/before
# ...deploy...
npm run snapshot -- snapshots/after
npm run diff -- snapshots/before snapshots/after

# 500 scan, with kubectl pointed at the cluster
NAMESPACE=hyku-staging SINCE=10m ./scripts/scan-logs.sh
```

| Variable | Used by | Meaning |
| --- | --- | --- |
| `SMOKE_TENANTS` | tests, snapshot | Comma-separated tenant base URLs, or a path to a JSON list (default `tenants.json`) |
| `SMOKE_ROOT_URL` | `npm run tenants` | Global index URL to discover public tenants from |
| `SMOKE_EXTRA_TENANTS` | `npm run tenants` | Tenants to add to the discovered ones, e.g. private ones |
| `SMOKE_TEXT_PAGES` | snapshot | Comma-separated paths to snapshot (default: homepage and an empty search) |
| `SMOKE_TEXT_WORK_PATH` | snapshot | A work page that exists on every tenant, added to the pages |
| `HYKU_BASIC_AUTH_USER`, `HYKU_BASIC_AUTH_PASSWORD` | all | HTTP basic auth, for sites behind it; same names and defaults as the Hyku app setting |
| `SMOKE_EXTRA_HEADERS` | all | JSON object of extra headers to send with every request, e.g. `{"X-Example":"..."}` |
| `SMOKE_MTLS_PEM` | all | The zone's Cloudflare smoke client cert (`smoke_client_certificates` output in notch8-ops `terraform/cloudflare`) followed by its key (`op://notch8-platform/cloudflare-smoke-mtls-key`), pasted as is, not base64 |
| `SMOKE_IGNORE_HTTPS_ERRORS` | all | `true` for staging sites with self-signed certificates |
| `NAMESPACE`, `SELECTOR`, `SINCE` | scan-logs.sh | Where to read web pod logs, and how far back |

## Watching a run

Locally, `npx playwright test --headed` opens a real browser window, and `--ui` steps through each action.

CI runs headless. A failing test keeps a screenshot and a trace in the `playwright-report` artifact; open the trace with `npx playwright show-trace <trace.zip>` or at https://trace.playwright.dev to replay each step with its DOM, network and console. To record every run, set `trace: 'on'` and `video: 'on'` in `playwright.config.js`.

## In CI

`.github/workflows/smoke.yaml` runs this suite. A site's Deploy workflow calls it twice in the same run: `phase: before` ahead of its `deploy` job, which saves the page text, and `phase: after` once `deploy` finishes. The `after` run does the smoke checks, the 500 scan and the text diff. Results go to the job summary, and failures upload screenshots and traces.

Each site supplies its environment, its tenants (or a root URL to discover them), and optionally a fixed work page for the text diff. The workflow sets everything else: the job's read-only token, Hyku's default login, and the `<repo>-<environment>` namespace. Pin the workflow to a commit; the suite always comes from that same commit.

On production the job uses no GitHub environment, so it needs no reviewer's approval. `SMOKE_MTLS_PEM` therefore has to be a repository secret there, and the 500 scan is skipped, since the production kubeconfig stays behind approval.

`secrets: inherit` only works within the notch8 org. A repo in another org (samvera/hyku) passes the secrets by name instead.

## Not yet

Phase 2 (sign in as a QA admin, Works > New, a Bulkrax import, cleanup) and phase 3 (gating promotions) are out of scope for this draft.
