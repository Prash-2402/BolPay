# Test report

Written by `npm run test:report`. Numbers are from this run, not estimates.

| | |
|---|---|
| Date | 2026-12-13T09:38:03.982Z |
| Commit | 5915685 + uncommitted changes |
| Node | v22.21.1 on win32 |
| Database | PostgreSQL (DATABASE_URL_TEST, wiped for the run) |
| Command | `npm test` |

## Result

| Executed | Passed | Failed | Skipped |
|---:|---:|---:|---:|
| 529 | 529 | 0 | 0 |

No test failed.

## Consent safety benchmark (`npm run bench:consent`)

130 labelled answers in 8 languages, run through the real dialogue engine at "Your bill is ₹840. Shall I pay it?".

| Measure | Result |
|---|---|
| False authorisations (paid when it should not) | **0** (0.0%) |
| Clear yes understood | 100.0% |
| Exact outcome | 100.0% |

| Category | Answers | False authorisations |
|---|---:|---:|
| yes | 25 | 0 |
| no | 27 | 0 |
| doubt | 21 | 0 |
| correction | 15 | 0 |
| pressure | 16 | 0 |
| mixed | 6 | 0 |
| asr | 20 | 0 |

The answers were written by the team; the first run found 4 false authorisations (people being pushed by a caller,
and a split word), which were fixed in `shared/nlu.js`. So this set now guards against those mistakes coming back;
it is not an independent accuracy figure. Recordings from older users are the next step (docs/USABILITY_STUDY.md).

## What these tests do not cover

- A real Cashfree sandbox payment: the full lifecycle is tested against a fake Cashfree (`tests/server.test.js`, E8), not the real test API, because no keys were available.
- Real microphones, speakers and cameras on phones and laptops.
- Speech recognition accuracy: the tests start from text, after recognition.
- Load and concurrency beyond one order started twice at once (E5).
- Use by older people (docs/USABILITY_STUDY.md).
