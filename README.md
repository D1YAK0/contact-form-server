![contact-form-server](banner.jpg)

# contact-form-server

**The back-end for static sites.**

contact-form-server is a tiny zero-dependency Node.js server that gives any static site a working contact form. One file, no database, no CAPTCHA. Point a form at it and messages arrive.

## What it does

- Serves a contact form page at `/`
- Accepts submissions at `POST /submit` and saves them to `messages.json`
- Validates every message: all fields required, email must look like an email
- Stops spam without CAPTCHA: a hidden honeypot field, a fill-time check, and a per-IP rate limit
- Answers bots with a fake success, so they never learn they were caught
- Ships a drop-in client snippet: one attribute turns any static form into a working form
- Shows every message on a simple inbox page at `/admin`
- Stores messages as plain files, so there is nothing to set up and nothing to migrate

## Install

Node.js 18 or newer. No packages to install, no build step.

```bash
node server.js
```

The server listens at `http://localhost:3000`. Set `PORT` to change it:

```bash
PORT=8080 node server.js
```

## Usage

On your static site, add one attribute to any form:

```html
<form data-contact-server="http://your-server:3000">
  <input type="text" name="name" required>
  <input type="email" name="email" required>
  <textarea name="message" required></textarea>
  <button type="submit">Send</button>
</form>
<script src="http://your-server:3000/contact-client.js"></script>
```

That is all. The snippet takes over the submit, sends the message to your server, and shows the result. The form fields must be named `name`, `email`, and `message`.

## Options

| Setting | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | The port the server listens on (environment variable) |
| `MIN_FILL_SECONDS` | `3` | Submissions faster than this are treated as bots |
| `RATE_LIMIT_MAX` | `5` | Max submissions per IP per minute |
| `RATE_LIMIT_WINDOW_MS` | `60000` | The rate-limit window in milliseconds |

Edit the constants at the top of `server.js` to change them.

## API

| Endpoint | What it does |
| --- | --- |
| `GET /` | The contact form page |
| `POST /submit` | Accepts a message. Returns `{ ok: true }` or `{ ok: false, error }` |
| `GET /messages` | All saved messages as JSON |
| `GET /admin` | A simple inbox page listing every message |
| `GET /contact-client.js` | The drop-in client snippet |

`POST /submit` accepts `application/x-www-form-urlencoded` with `name`, `email`, `message`, and an optional `_ts` (the time the form was shown, in milliseconds). A hidden `website` field is the honeypot: anything that fills it is a bot.

## How it works

Messages are appended to `messages.json`, one plain object each with `name`, `email`, `message`, and `time`. Nothing leaves the machine except what you serve. The honeypot field is hidden with CSS, so people never see it and bots fill it. The fill-time check compares `_ts` with the arrival time. The rate limit lives in memory and resets when the server restarts.

## Demo

Try it live: https://d1yak0.github.io/contact-form-server/

The demo page runs on GitHub Pages, so there is no server behind it: submitting the form there shows how the client behaves with no server. Run `node server.js` locally to see messages arrive at `/admin`.

## Requirements

Node.js 18 or newer. The server itself uses only built-in modules. The tests use the global `fetch`, which needs Node 18+.

## License

MIT. See [LICENSE](LICENSE).
