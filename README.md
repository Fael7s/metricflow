# MetricFlow

A static HTML page that embeds a third-party-hosted preview inside an iframe, with an attribution banner and PostHog analytics wired around it.

## Problem

This repository does not implement a dashboard. It packages a single page whose job is to load a remote preview URL from a platform called "Arena" inside an iframe, show an attribution/report banner alongside it, and capture page analytics. The KPI dashboard, charts, and navigation that the project name implies are rendered by that external origin, not by any code in this repository. There is nothing here to evaluate as a dashboard implementation — only the wrapper around one.

## Architecture

- `index.html` renders a full-viewport `<iframe id="preview-iframe">` pointing at an external `*.arena.site` URL loaded with `?embed=true`. That iframe is the actual application; its source is not part of this repository.
- A floating banner (`#floating-banner`), outside the iframe but in the same document, shows attribution ("Built with Arena") and two actions: dismiss and report content.
- Third-party scripts loaded from `<head>`/`<body>`: PostHog (`/ph/static/array.js`, `exception-autocapture.js`, `web-vitals.js`, `dead-clicks-autocapture.js` — included twice, `surveys.js`, and a project config script) and a Cloudflare Web Analytics beacon (`static.cloudflareinsights.com/beacon.min.js`).
- `css/style.css` styles only the banner and the iframe container — a fixed, non-scrolling viewport with the iframe filling it edge to edge. No dashboard styling exists in this repository.
- `js/app.js` initializes PostHog, wires the banner's dismiss/report buttons, and focuses the iframe once it loads. No dashboard logic exists in this repository.

## Tech stack

- Plain HTML5, CSS3, vanilla JavaScript. No framework, no bundler, no `package.json`.
- PostHog (`posthog-js`, loaded via inline snippet against a `/ph` path) for event capture and in-page surveys.
- Cloudflare Web Analytics beacon script.
- Google Fonts (Inter), loaded via `<link>` with `preconnect`.

## Key implementation details

1. **The advertised functionality is embedded, not implemented.** Everything a "MetricFlow" dashboard is expected to do — KPIs, charts, navigation — lives behind the iframe's cross-origin `src`, outside this repository's version control. Reviewing this repo only reviews the wrapper (`index.html:107`).
2. **The iframe sandbox is close to unrestricted.** The `sandbox` attribute on the iframe grants `allow-scripts`, `allow-same-origin`, `allow-forms`, `allow-popups`, `allow-top-navigation-by-user-activation`, and several more. Combining `allow-scripts` with `allow-same-origin` on a cross-origin frame removes the sandbox's main isolation guarantee, since the framed document can then run script with same-origin privileges as if unsandboxed. This is a known risk pattern when the framed content isn't fully trusted (`index.html:107`) `[UNVERIFIED - confirm whether this is intentional for the embedding platform or a leftover default]`.
3. **Duplicate side effects are suppressed via `localStorage` flags keyed by message ID.** `before_send` (the PostHog event hook) checks a `code_reported_<MESSAGE_ID>` key before capturing `code_preview_banner_report` on the first survey answer, and `reportContent()` checks a separate `survey_completed_<MESSAGE_ID>` key before re-opening the survey (`js/app.js:20-31`, `js/app.js:52-66`). This is the only state-management logic in the codebase.
4. **Banner removal is animation-timed, not immediate.** `dismissBanner()` adds a `.dismissed` class that triggers a CSS `slideOut` animation, then removes the DOM node after a `300ms` `setTimeout` matched to the animation's duration, instead of removing it on click (`js/app.js:69-77`, `css/style.css:59-68`).
5. **Analytics assumes a reverse proxy at `/ph`.** PostHog is initialized with `api_host: "/ph"` rather than a PostHog-owned domain, so event delivery depends on whatever server this page is deployed behind proxying `/ph/*` to PostHog. That proxy configuration is not part of this repository (`js/app.js:15`) `[UNVERIFIED - confirm the deployment target that provides it]`.

## Running locally

There is no build step, dev server script, or `package.json` in this repository. To view the wrapper page:

```bash
python3 -m http.server 8000
# open http://localhost:8000/index.html
```

Opening `index.html` directly via `file://` renders the banner and layout, but the embedded iframe, PostHog calls, and the `/ph` proxy path will not resolve without a real deployment behind that path.

## Testing

No test files, test runner, or CI configuration exist in this repository.

## Known limitations

- The dashboard this project is named for is not present in the repository; it is loaded at runtime from an external, mutable URL (`*.arena.site`) that this repo neither controls nor pins to a version.
- The iframe `sandbox` configuration is broad enough to warrant a security review before this wrapper is reused for other embedded content.
- `index.html` contains markup (`glasp-ui-wrapper`, `yt_article_summary_widget_wrapper`) consistent with browser-extension injection rather than application code, suggesting the file may have been captured from a live page rather than authored directly `[UNVERIFIED - confirm]`.
- `LICENSE` contains truncated MIT license text (it ends mid-sentence: `"...to deal in the Software without restriction, [etc...]"`) and is not a complete, valid license grant as committed.
- No tests, linting, or CI are configured.

## License

MIT (see `LICENSE` — note the completeness issue above).
