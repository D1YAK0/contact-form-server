<p align="center"><a href="README-fa.md">📖 نسخه فارسی</a></p>

<p align="center">
  <img src="logo.svg" alt="contact-form-server logo" width="200" height="200">
</p>

<h1 align="center">contact-form-server</h1>

<p align="center">The back-end for static sites.</p>

<p align="center">
  <a href="https://d1yak0.github.io/contact-form-server/"><strong>Explore the live demo »</strong></a>
</p>

<p align="center">
  <a href="https://github.com/D1YAK0/contact-form-server/releases"><img src="https://img.shields.io/badge/version-0.1.0-blue" alt="version 0.1.0"></a>
  <a href="https://d1yak0.github.io/contact-form-server/"><img src="https://img.shields.io/badge/demo-live-brightgreen" alt="live demo"></a>
  <img src="https://img.shields.io/badge/dependencies-zero-blueviolet" alt="zero dependencies">
  <img src="https://img.shields.io/badge/node-18%2B-green" alt="Node.js 18 or newer">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

<p align="center">
  <img src="banner.jpg" alt="contact-form-server banner — glass envelope on vivid orange" width="100%">
</p>

GitHub Pages cannot receive a form submission, so this server does it instead. contact-form-server is a tiny zero-dependency Node.js server that gives any static site a working contact form. One file, no database, no CAPTCHA. Point a form at it and messages arrive.

## Table of contents

- [Quick start](#quick-start)
- [Status](#status)
- [Features](#features)
- [What's included](#whats-included)
- [How it works](#how-it-works)
- [API](#api)
- [Safety rules](#safety-rules)
- [Bugs and feature requests](#bugs-and-feature-requests)
- [Contact](#contact)
- [Versioning](#versioning)
- [Copyright and license](#copyright-and-license)

## Quick start

Node.js 18 or newer. No packages to install, no build step.

```bash
node server.js
```

The server listens at `http://localhost:3000`. Set `PORT` to change it:

```bash
PORT=8080 node server.js
```

Read the [live demo / docs](https://d1yak0.github.io/contact-form-server/) for the interactive demo and copy-paste snippets.

## Status

**v0.1.0 — stable.** Verified with 13 automated checks (`node test.js`), all passing: routes, validation, valid submissions, honeypot and fill-time spam checks, rate limiting, and the final saved count.

## Features

Everything the server does, in plain language:

- **Form page** — serves a contact form page at `/`.
- **Message intake** — accepts submissions at `POST /submit` and saves them to `messages.json`.
- **Validation** — every message is checked: all fields required, email must look like an email.
- **Spam checks without CAPTCHA** — a hidden honeypot field, a fill-time check, and a per-IP rate limit.
- **Fake success for bots** — bots get a fake success, so they never learn they were caught.
- **Drop-in client snippet** — one attribute turns any static form into a working form.
- **Admin inbox** — shows every message on a simple inbox page at `/admin`.
- **Plain-file storage** — messages are plain files, so there is nothing to set up and nothing to migrate.

## What's included

Within the download you'll find the following files:

```
contact-form-server/
├── server.js           # the whole server (8 KB, 216 lines)
├── test.js             # 13 automated checks (4 KB)
├── index.html          # docs + interactive demo (GitHub Pages)
├── article.html        # long-form docs page
├── logo.svg            # logo
├── icon.svg            # icon
├── icon.png            # icon (1024x1024)
├── banner.jpg          # banner (1200x630)
├── banner.html         # banner render source
├── icon.html           # icon render source
├── package.json        # scripts: start, test
├── README.md           # English docs
├── README-fa.md        # Persian docs (فارسی)
├── .gitignore          # node_modules, messages.json
└── LICENSE             # MIT
```

## How it works

Messages are appended to `messages.json`, one plain object each with `name`, `email`, `message`, and `time`. Nothing leaves the machine except what you serve. The honeypot field is hidden with CSS, so people never see it and bots fill it. The fill-time check compares `_ts` with the arrival time. The rate limit lives in memory and resets when the server restarts.

## API

### Endpoints

| Endpoint | What it does |
| --- | --- |
| `GET /` | The contact form page |
| `POST /submit` | Accepts a message. Returns `{ ok: true }` or `{ ok: false, error }` |
| `GET /messages` | All saved messages as JSON |
| `GET /admin` | A simple inbox page listing every message |
| `GET /contact-client.js` | The drop-in client snippet |

`POST /submit` accepts `application/x-www-form-urlencoded` with `name`, `email`, `message`, and an optional `_ts` (the time the form was shown, in milliseconds). A hidden `website` field is the honeypot: anything that fills it is a bot.

### Usage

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

### Options

| Setting | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | The port the server listens on (environment variable) |
| `MIN_FILL_SECONDS` | `3` | Submissions faster than this are treated as bots |
| `RATE_LIMIT_MAX` | `5` | Max submissions per IP per minute |
| `RATE_LIMIT_WINDOW_MS` | `60000` | The rate-limit window in milliseconds |

Edit the constants at the top of `server.js` to change them.

## Safety rules

What v0.1.0 guarantees — and what it cannot:

- **The admin inbox has no password.** Anyone who can reach the server can read the messages at `/admin`. Only run it where you trust the network, or put it behind your own auth.
- **Messages are plaintext JSON.** Anyone with access to the server's files can read them. Don't collect anything you wouldn't store in plain text.
- **The rate limit lives in memory.** It resets when the server restarts, so a restart clears every IP's count.
- **No email delivery.** Messages are saved to a file; the server does not send email. Add your own mail step if you need notifications.
- **The spam checks are basic.** A honeypot and a fill-time check stop simple bots, not a determined human or a bot that mimics one.

The honest limit: this server gives a static site a working inbox — it is not a hardened mail service. Don't point it at anything you wouldn't run on your own machine.

## Bugs and feature requests

Have a bug or a feature request? Please first search for existing and closed issues. If your problem or idea is not addressed yet, [please open a new issue](https://github.com/D1YAK0/contact-form-server/issues/new).

## Contact

Questions, ideas, or commercial use — email me: **diyako1968@gmail.com**

## Versioning

For transparency into the release cycle and in striving to maintain backward compatibility, contact-form-server is maintained under [the Semantic Versioning guidelines](https://semver.org/). See [the Releases section](https://github.com/D1YAK0/contact-form-server/releases) for changelogs.

## Copyright and license

Code and documentation copyright 2026 D1YAK0. Code released under the [MIT License](LICENSE).
