// Writes pass/fail per test to the GitHub job summary.
import fs from 'node:fs';

export default class JobSummaryReporter {
  constructor() {
    this.byTest = new Map();
  }

  // Called once per attempt; a retry overwrites the attempt before it.
  onTestEnd(test, result) {
    const error = result.error?.message?.replace(/\u001b\[[0-9;]*m/g, '').split('\n')[0];
    this.byTest.set(test.id, { tenant: test.parent.title, title: test.title, status: result.status, error });
  }

  onEnd(result) {
    if (!process.env.GITHUB_STEP_SUMMARY) return;
    this.results = [...this.byTest.values()].sort((a, b) => a.tenant.localeCompare(b.tenant));

    const icon = { passed: '✅', failed: '❌', timedOut: '❌', skipped: '⏭️', interrupted: '⚠️' };
    const rows = this.results.map(({ tenant, title, status, error }) => `| ${tenant} | ${title} | ${icon[status] || status} ${error ? error.replace(/\|/g, '\\|') : ''} |`);
    const failed = this.results.filter(({ status }) => status === 'failed' || status === 'timedOut').length;
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      `## Smoke: ${result.status === 'passed' ? 'passed' : `${failed} failed`}`,
      '',
      '| Tenant | Check | Result |',
      '| --- | --- | --- |',
      ...rows,
      '',
      failed ? 'Screenshots and traces of the failures are in the `playwright-report` artifact.\n' : '',
    ].join('\n'));
  }
}
