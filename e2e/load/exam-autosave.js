/**
 * Load test of autosave (specs/007-exam-taking, task T050; NFR1, research.md R9)
 *
 * 30 virtual students sign in with the local login, start the published "Load quiz" of class
 * LOAD-A, save a random answer every 5 to 10 seconds for 5 minutes with growing revisions, and
 * then submit. The run passes when no request fails and the 95th percentile of the save request
 * is below 1,000 ms.
 *
 * How to run
 *   1. Start the whole system with ALLOW_TEST_ACCOUNTS=true (quickstart of feature 001, part A).
 *   2. Load the fixture into its database (backend/scripts/load-fixture.ts): in backend/,
 *      `npm run load:fixture` with DATABASE_URL pointing at that database, or in the folder of
 *      its docker-compose.yml `docker compose run --rm --no-deps api node dist/scripts/load-fixture.js`.
 *      Each run uses one of the three attempts of every load student; after three runs reload the
 *      seed and the fixture.
 *   3. In e2e/: `E2E_SEED_PASSWORD=<SEED_PASSWORD of the .env> k6 run load/exam-autosave.js`
 *      Without a local k6: `docker run --rm -i --network host -e E2E_SEED_PASSWORD
 *      -v "$PWD/load:/load:ro" grafana/k6 run /load/exam-autosave.js`
 *
 * Variables (the same as the Playwright journeys)
 *   E2E_BASE_URL       address of the running system (default https://localhost)
 *   E2E_SEED_PASSWORD  SEED_PASSWORD of the running system's .env (also the load students)
 */
import http from 'k6/http';
import { check, fail, sleep } from 'k6';

const BASE_URL = (__ENV.E2E_BASE_URL || 'https://localhost').replace(/\/$/, '');
const PASSWORD = __ENV.E2E_SEED_PASSWORD;
const QUIZ_TITLE = 'Load quiz';
const STUDENTS = 30;
const SAVING_MS = 5 * 60 * 1000;

export const options = {
  // The local system serves a self-signed certificate.
  insecureSkipTLSVerify: true,
  scenarios: {
    autosave: { executor: 'per-vu-iterations', vus: STUDENTS, iterations: 1, maxDuration: '8m' },
  },
  thresholds: {
    http_req_failed: ['rate==0'],
    'http_req_duration{name:save}': ['p(95)<1000'],
  },
};

/** One API request; every write carries the CSRF token of the session. */
function api(method, path, { body = null, csrf, name }) {
  const headers = { 'Content-Type': 'application/json' };
  if (csrf) headers['X-CSRF-Token'] = csrf;
  return http.request(method, `${BASE_URL}${path}`, body === null ? null : JSON.stringify(body), {
    headers,
    tags: { name },
  });
}

function mustBe(res, statuses, what) {
  if (!check(res, { [`${what}: ${statuses.join(' or ')}`]: (r) => statuses.includes(r.status) })) {
    fail(`${what} answered ${res.status}: ${res.body}`);
  }
  return res.json('data');
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** A random answer of the right form for the question type. */
function randomAnswer(item) {
  switch (item.questionType) {
    case 'fill_blank':
      return { textAnswer: `answer ${Math.floor(Math.random() * 1000)}` };
    case 'multiple_choice': {
      const ticked = item.options.filter(() => Math.random() < 0.5).map((option) => option.id);
      return { selectedOptionIds: ticked.length > 0 ? ticked : [pick(item.options).id] };
    }
    default:
      return { selectedOptionId: pick(item.options).id };
  }
}

export function setup() {
  if (!PASSWORD) fail('E2E_SEED_PASSWORD is not set: see "How to run" at the top of this file');
}

export default function () {
  const email = `load${String(__VU).padStart(2, '0')}@lms.test`;
  mustBe(
    api('POST', '/api/auth/login', { body: { email, password: PASSWORD }, name: 'login' }),
    [200],
    'sign-in',
  );
  const { csrfToken: csrf } = mustBe(api('GET', '/api/auth/me', { name: 'me' }), [200], 'session');

  const assessments = mustBe(
    api('GET', '/api/me/assessments?limit=100', { name: 'my assessments' }),
    [200],
    'my assessments',
  );
  const quiz = assessments.find((a) => a.title === QUIZ_TITLE && a.state === 'open');
  if (!quiz) fail(`${email} sees no open "${QUIZ_TITLE}": load the fixture first`);

  // 201 starts a new attempt; 200 resumes one left in progress by an interrupted run.
  const view = mustBe(
    api('POST', `/api/assessments/${quiz.id}/attempts`, { csrf, name: 'start' }),
    [200, 201],
    'start attempt',
  );
  const attemptId = view.attempt.id;
  const revisions = {};
  for (const response of view.responses) revisions[response.itemId] = response.revision;

  const savingEnds = Date.now() + SAVING_MS;
  for (;;) {
    sleep(5 + Math.random() * 5);
    if (Date.now() >= savingEnds) break;
    const item = pick(view.items);
    const revision = (revisions[item.itemId] || 0) + 1;
    const res = api('PUT', `/api/attempts/${attemptId}/responses/${item.itemId}`, {
      body: { revision, ...randomAnswer(item) },
      csrf,
      name: 'save',
    });
    check(res, {
      'save: 200 and applied': (r) => r.status === 200 && r.json('data.applied') === true,
    });
    revisions[item.itemId] = revision;
  }

  const confirmation = mustBe(
    api('POST', `/api/attempts/${attemptId}/submit`, { csrf, name: 'submit' }),
    [200],
    'submit',
  );
  check(confirmation, { 'submit: submitted': (c) => c.attempt.status === 'submitted' });
}
