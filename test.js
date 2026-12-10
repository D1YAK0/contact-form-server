// test.js — automated checks for the Contact Form Server.
// Starts the server on a test port, runs HTTP checks, prints PASS/FAIL.
// Run: npm test   (or: node test.js)

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = 3456;
const BASE = 'http://127.0.0.1:' + PORT;
const MESSAGES_FILE = path.join(__dirname, 'messages.json');
const OLD_TS = String(Date.now() - 10000);

let passed = 0;
let failed = 0;

function check(name, cond) {
  if (cond) { passed++; console.log('PASS  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}

async function post(body) {
  const res = await fetch(BASE + '/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body)
  });
  return { status: res.status, json: await res.json() };
}

async function messageCount() {
  const res = await fetch(BASE + '/messages');
  return (await res.json()).length;
}

function waitForServer(proc) {
  return new Promise((resolve) => {
    proc.stdout.on('data', (d) => { if (d.toString().includes('running')) resolve(); });
    setTimeout(resolve, 3000);
  });
}

(async () => {
  const original = fs.existsSync(MESSAGES_FILE) ? fs.readFileSync(MESSAGES_FILE, 'utf8') : null;
  fs.writeFileSync(MESSAGES_FILE, '[]');
  const proc = spawn('node', ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(PORT) }
  });
  try {
    await waitForServer(proc);

    const home = await fetch(BASE + '/');
    check('GET / returns 200 + form', home.status === 200 && (await home.text()).includes('<form'));

    const client = await fetch(BASE + '/contact-client.js');
    check('GET /contact-client.js returns 200', client.status === 200);

    const admin = await fetch(BASE + '/admin');
    check('GET /admin returns 200', admin.status === 200);

    const badEmail = await post({ name: 'Test', email: 'not-an-email', message: 'hi', _ts: OLD_TS });
    check('bad email is rejected', badEmail.status === 400 && badEmail.json.ok === false);

    const empty = await post({ name: '', email: '', message: '', _ts: OLD_TS });
    check('empty fields are rejected', empty.status === 400 && empty.json.ok === false);

    const v1 = await post({ name: 'Alice', email: 'alice@example.com', message: 'Hello', _ts: OLD_TS });
    check('valid message is accepted', v1.status === 200 && v1.json.ok === true);

    const before = await messageCount();
    const honey = await post({ name: 'Bot', email: 'bot@spam.com', message: 'buy now', website: 'http://spam.example', _ts: OLD_TS });
    check('honeypot gets fake success', honey.status === 200 && honey.json.ok === true);
    check('honeypot message is not saved', (await messageCount()) === before);

    const fast = await post({ name: 'Fast', email: 'fast@example.com', message: 'too quick', _ts: String(Date.now()) });
    check('too-fast submit gets fake success', fast.status === 200 && fast.json.ok === true);
    check('too-fast message is not saved', (await messageCount()) === before);

    const v2 = await post({ name: 'Bob', email: 'bob@example.com', message: 'Hi', _ts: OLD_TS });
    check('second valid message is accepted', v2.status === 200 && v2.json.ok === true);

    const flood = await post({ name: 'Eve', email: 'eve@example.com', message: 'flood', _ts: OLD_TS });
    check('6th message in a minute is rate limited', flood.status === 429 && flood.json.ok === false);

    check('2 real messages saved', (await messageCount()) === 2);
  } finally {
    proc.kill();
    if (original === null) fs.unlinkSync(MESSAGES_FILE);
    else fs.writeFileSync(MESSAGES_FILE, original);
  }
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
