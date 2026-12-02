## Smoke: 2 failed

| Tenant | Check | Result |
| --- | --- | --- |
| https://demo.hykuup.com | homepage | ✅  |
| https://demo.hykuup.com | a work page | ⏭️  |
| https://demo.hykuup.com | catalog search | ❌ Error: https://demo.hykuup.com/catalog returned 403 |
| https://sandbox.hykuup.com | homepage | ✅  |
| https://sandbox.hykuup.com | a work page | ⏭️  |
| https://sandbox.hykuup.com | catalog search | ❌ Error: https://sandbox.hykuup.com/catalog returned 403 |

Screenshots and traces of the failures are in the `playwright-report` artifact.
