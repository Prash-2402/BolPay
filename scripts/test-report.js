// Runs npm test once and writes docs/TEST_REPORT.md: what ran, what passed, what was skipped and where (E7).
// Run: npm run test:report   (set DATABASE_URL_TEST first, or the server tests are counted as skipped)
import { spawnSync, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { runBenchmark } from '../eval/consent-benchmark.js';

const started = new Date();
const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...JSON.parse(execSync('npm pkg get scripts.test', { encoding: 'utf8' })).split(' ').filter(a => a.startsWith('tests/'))],
  { encoding: 'utf8', env: process.env, maxBuffer: 64 * 1024 * 1024 });
const out = r.stdout + r.stderr;
const count = name => Number((out.match(new RegExp('^# ' + name + ' (\\d+)', 'm')) || [])[1] || 0);
const failed = [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1]);
const sha = (() => { try { return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim() + (execSync('git status --porcelain', { encoding: 'utf8' }).trim() ? ' + uncommitted changes' : ''); } catch { return 'unknown'; } })();
const db = process.env.DATABASE_URL_TEST ? 'PostgreSQL (DATABASE_URL_TEST, wiped for the run)' : 'none: server tests skipped';
const b = runBenchmark(), pct = x => (100 * x).toFixed(1) + '%';

writeFileSync('docs/TEST_REPORT.md', `# Test report

Written by \`npm run test:report\`. Numbers are from this run, not estimates.

| | |
|---|---|
| Date | ${started.toISOString()} |
| Commit | ${sha} |
| Node | ${process.version} on ${process.platform} |
| Database | ${db} |
| Command | \`npm test\` |

## Result

| Executed | Passed | Failed | Skipped |
|---:|---:|---:|---:|
| ${count('tests')} | ${count('pass')} | ${count('fail')} | ${count('skipped')} |

${failed.length ? 'Failed:\n\n' + failed.map(f => '- ' + f).join('\n') : 'No test failed.'}

## Consent safety benchmark (\`npm run bench:consent\`)

${b.total} labelled answers in 8 languages, run through the real dialogue engine at "Your bill is ₹840. Shall I pay it?".

| Measure | Result |
|---|---|
| False authorisations (paid when it should not) | **${b.falseAuth.length}** (${pct(b.falseAuthRate)}) |
| Clear yes understood | ${pct(b.yesRecall)} |
| Exact outcome | ${pct(b.accuracy)} |

| Category | Answers | False authorisations |
|---|---:|---:|
${b.byCategory.map(x => `| ${x.category} | ${x.cases} | ${x.falseAuth} |`).join('\n')}

The answers were written by the team; the first run found 4 false authorisations (people being pushed by a caller,
and a split word), which were fixed in \`shared/nlu.js\`. So this set now guards against those mistakes coming back;
it is not an independent accuracy figure. Recordings from older users are the next step (docs/USABILITY_STUDY.md).

## What these tests do not cover

- A real Cashfree sandbox payment: the full lifecycle is tested against a fake Cashfree (\`tests/server.test.js\`, E8), not the real test API, because no keys were available.
- Real microphones, speakers and cameras on phones and laptops.
- Speech recognition accuracy: the tests start from text, after recognition.
- Load and concurrency beyond one order started twice at once (E5).
- Use by older people (docs/USABILITY_STUDY.md).
`);
console.log(`tests ${count('tests')}, pass ${count('pass')}, fail ${count('fail')}, skipped ${count('skipped')} -> docs/TEST_REPORT.md`);
process.exit(r.status ?? 1);
