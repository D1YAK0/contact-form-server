// Contact Form Server v2 — the back-end for static sites.
// One file, zero dependencies: only Node's built-in modules.
//
// The special idea: GitHub Pages and static sites cannot receive form
// submissions. Point any static form at this server and it just works.
//   <form data-contact-server="http://your-server:3000">
// Anti-spam without CAPTCHA: honeypot field + fill-time check + rate limit.
// Messages are plain files (messages.json) — no database. Read them at /admin.

const http = require('http');
const fs = require('fs');
const path = require('path');
const querystring = require('querystring');

const PORT = process.env.PORT || 3000;
const MESSAGES_FILE = path.join(__dirname, 'messages.json');
const MIN_FILL_SECONDS = 3; // submitted faster than this = bot
const RATE_LIMIT_MAX = 5; // max submissions per IP per 60 seconds
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

const rateLimit = new Map(); // ip -> [timestamps]

function loadMessages() {
  try {
    return JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
  } catch (e) {
    return [];
  }
}

function saveMessages(messages) {
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2));
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (rateLimit.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (hits.length >= RATE_LIMIT_MAX) return true;
  hits.push(now);
  rateLimit.set(ip, hits);
  return false;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const formPage = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Contact Me</title>
<style>
  body { font-family: sans-serif; max-width: 480px; margin: 60px auto; padding: 0 20px; }
  h1 { font-size: 24px; }
  label { display: block; margin-top: 16px; font-weight: bold; }
  input, textarea { width: 100%; padding: 10px; margin-top: 6px; box-sizing: border-box; }
  button { margin-top: 20px; padding: 12px 24px; font-size: 16px; cursor: pointer; }
  #result { margin-top: 20px; font-weight: bold; }
  .hp { position: absolute; left: -9999px; }
</style>
</head>
<body>
<h1>Contact Me</h1>
<form id="contactForm" data-contact-server="">
  <label>Name <input type="text" name="name" required></label>
  <label>Email <input type="email" name="email" required></label>
  <label>Message <textarea name="message" rows="5" required></textarea></label>
  <p class="hp">Leave this empty: <input type="text" name="website" tabindex="-1" autocomplete="off"></p>
  <input type="hidden" name="_ts" id="_ts">
  <button type="submit">Send</button>
</form>
<p id="result"></p>
<script src="/contact-client.js"></script>
<script>document.getElementById('_ts').value = Date.now();</script>
</body>
</html>`;

const clientJs = `// contact-client.js — drop-in client for the Contact Form Server.
// Add data-contact-server="http://your-server:3000" to any <form> and it just works.
(function () {
  var forms = document.querySelectorAll('form[data-contact-server]');
  forms.forEach(function (form) {
    var loadedAt = Date.now();
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var server = form.getAttribute('data-contact-server') || '';
      var data = new URLSearchParams(new FormData(form));
      data.set('_ts', String(loadedAt));
      var result = form.querySelector('[data-contact-result]') || document.getElementById('result');
      try {
        var res = await fetch(server + '/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: data
        });
        var json = await res.json();
        if (result) result.textContent = json.ok ? 'Message sent. Thank you!' : 'Error: ' + json.error;
      } catch (err) {
        if (result) result.textContent = 'Could not reach the server. Please try again later.';
      }
    });
  });
})();`;

function adminPage(messages) {
  const rows = messages.map((m) => (
    `<tr><td>${escapeHtml(m.time)}</td><td>${escapeHtml(m.name)}</td>` +
    `<td>${escapeHtml(m.email)}</td><td>${escapeHtml(m.message)}</td></tr>`
  )).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Inbox — Contact Form Server</title>
<style>body{font-family:sans-serif;max-width:900px;margin:40px auto;padding:0 20px}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px;text-align:left}</style>
</head>
<body><h1>Inbox (${messages.length})</h1>
<table><tr><th>Time</th><th>Name</th><th>Email</th><th>Message</th></tr>${rows}</table>
</body></html>`;
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(formPage);
    return;
  }

  if (req.method === 'GET' && req.url === '/contact-client.js') {
    res.writeHead(200, { 'Content-Type': 'application/javascript' });
    res.end(clientJs);
    return;
  }

  if (req.method === 'GET' && req.url === '/admin') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(adminPage(loadMessages()));
    return;
  }

  if (req.method === 'GET' && req.url === '/messages') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(loadMessages()));
    return;
  }

  if (req.method === 'POST' && req.url === '/submit') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      const data = querystring.parse(body);

      // Honeypot: bots fill the hidden "website" field. Fake success, save nothing.
      if ((data.website || '').trim() !== '') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      const ip = req.socket.remoteAddress || 'unknown';
      if (isRateLimited(ip)) {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Too many messages. Please wait a minute.' }));
        return;
      }

      const name = (data.name || '').trim();
      const email = (data.email || '').trim();
      const message = (data.message || '').trim();

      if (!name || !email || !message) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'All fields are required.' }));
        return;
      }
      if (!isValidEmail(email)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Please enter a valid email address.' }));
        return;
      }

      // Fill-time check: a human needs a few seconds; a bot submits instantly.
      const ts = parseInt(data._ts, 10);
      if (ts && Date.now() - ts < MIN_FILL_SECONDS * 1000) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      const messages = loadMessages();
      messages.push({ name, email, message, time: new Date().toISOString() });
      saveMessages(messages);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: false, error: 'Not found.' }));
});

server.listen(PORT, () => {
  console.log('Contact form server running at http://localhost:' + PORT);
});
