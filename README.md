# MetricFlow

A static wrapper page that embeds an externally hosted dashboard preview inside a sandboxed iframe, together with the attribution banner, abuse-reporting path, and telemetry that the hosting platform attaches to such previews.

## Repository status

Read this before anything else in the repository.

The dashboard itself is not in this repository. `index.html` is an exported copy of a preview page produced by Arena's Code Arena, and the content it displays is loaded at runtime from an external address:

```
https://019dbccc-42b4-7fd5-9284-e026533d27b5.arena.site/?embed=true
```

The three source files contain a floating attribution banner, a full-viewport iframe, PostHog initialization, and the styling for those two elements. They contain no charts, no metric cards, no navigation sidebar, and no data of any kind. Opening the page in a browser and querying for chart, table, card, or navigation elements returns zero matches; the only content-bearing element in the document is the iframe.

Whether the external address still serves the dashboard could not be verified from the environment this document was written in, because outbound access to that host was blocked. If it has been taken down, this page renders an empty frame and a banner.

The rest of this document describes what the committed code does. It does not describe an analytics dashboard, because the committed code does not implement one.

## Context

The single commit in this repository is titled "MetricFlow inicial extraido do Arena" (initial MetricFlow extracted from Arena). What was extracted is the host page, not the application it hosts.

That host page does solve a real problem, just not the one the project name suggests: displaying untrusted, machine-generated content to the public without giving it the privileges of the surrounding origin, while keeping attribution visible and leaving a reporting path open. The interesting parts of the code are the iframe permission surface, the telemetry configuration, and the small amount of client state that controls the reporting button.

## Tech stack

No package manager, no build step, no dependencies vendored into the repository.

| Technology | Version / reference | Role in the code |
|---|---|---|
| HTML | HTML5 | One iframe, one banner, two inline SVG symbols used through `<use>` |
| CSS | Flexbox, two keyframe animations, no media queries | 158 lines: reset, banner layout and slide animation, iframe sizing |
| JavaScript | ES2015 or later, no modules | 78 lines: PostHog bootstrap snippet, banner handlers, iframe focus |
| PostHog browser snippet | client library requested at runtime from `/ph/static/array.js` | Product analytics and the report survey |
| Google Fonts | Inter, weights 400/500/700 | Loaded from `fonts.googleapis.com` with `preconnect` hints |
| Cloudflare Web Analytics | `beacon.min.js`, referenced with an SRI hash | Page-level metrics beacon |

Version numbers are not pinned anywhere in the repository. The PostHog client is requested from a path relative to the deployment origin, so its version is whatever the host serves; the only version string present is the `?v=1.371.2` query on the script tags in `index.html`.

## Architecture

```
   index.html  (this repository)
     |
     +-- css/style.css        reset, banner, iframe sizing
     +-- js/app.js            PostHog init, banner handlers
     |
     +-- <div class="floating-banner">
     |       "Built with Arena" link       -> posthog.capture(cta_clicked)
     |       report button                 -> posthog.displaySurvey(REPORT_SURVEY_ID)
     |       close button                  -> class .dismissed, removed after 300ms
     |
     +-- <iframe id="preview-iframe"       sandbox: scripts, same-origin, forms,
     |            sandbox="..."             modals, pointer-lock, presentation,
     |            referrerpolicy=           popups, downloads, user-activated
     |              origin-when-cross-origin  top navigation
     |     |
     |     +-------------------------> https://019dbccc-....arena.site/?embed=true
     |                                 (the dashboard, hosted elsewhere,
     |                                  not present in this repository)
     |
     +-- /ph/static/*.js       PostHog assets, served by the platform origin
     +-- /favicon-*.svg        light and dark favicons, served by the platform origin
```

The `/ph/...` and `/favicon-*.svg` paths are absolute and resolve against the deployment origin. Those files are not in this repository, so they 404 when the page is served from a checkout: verified by opening `index.html` in Chromium, where every `/ph/static/*` request and the favicon request failed while the page itself continued to run without a JavaScript error.

## What the code actually does

**The embedded content runs under an explicit sandbox allowlist.** The iframe declares `sandbox` with scripts, same-origin, forms, modals, orientation lock, pointer lock, presentation, popups, popups-to-escape-sandbox, downloads, and top navigation by user activation. Because `allow-scripts` and `allow-same-origin` appear together and the frame is cross-origin, the embedded document runs with script access to its own origin, not to the host page's.

**The `allow` attribute grants a wide feature-policy surface.** Camera, microphone, geolocation, USB, MIDI, clipboard read and write, display capture, bluetooth, and the motion sensors are all delegated to the frame. That is a permissive default for content described in the page's own metadata as user-generated and unverified.

**Telemetry is initialized with several collection features switched off.** `autocapture: false` disables automatic event capture on clicks and inputs, `disable_session_recording: true` turns off session replay, and `person_profiles: "identified_only"` avoids creating person profiles for anonymous visitors. The events left are explicit `capture` calls: banner CTA clicked, banner dismissed, and content reported.

**Analytics requests are routed through a same-origin path.** `api_host` is set to `/ph` rather than a PostHog domain, so requests travel to the deployment origin and are proxied onward. This keeps the traffic first-party, which also means it is not filtered by blocklists that match third-party analytics domains.

**Report state is kept in `localStorage`, namespaced per message.** Keys are built as `<prefix>_<MESSAGE_ID>`, so several previews on one origin do not overwrite each other's state. The report button is shown on load unless both `code_reported` and `survey_completed` keys exist, and it is hidden permanently once the survey reports `$survey_completed`.

**A `before_send` hook derives one event from another.** When PostHog is about to send a `survey sent` event and no report has been recorded yet, the hook writes the `code_reported` key and captures an additional `code_preview_banner_report` event, so the first survey answer also registers as a report.

**Banner dismissal animates before removal.** The click handler adds `.dismissed`, which triggers a 300ms slide-out keyframe animation, and a matching `setTimeout` removes the node afterwards. The delay and the animation duration are duplicated in the two files and are not derived from one another.

**Every call into PostHog is optional-chained.** `posthog?.capture?.(...)` and the guard at the top of `reportContent` mean the banner still works when the analytics script fails to load, which is exactly what happens when the page runs outside the platform origin.

## Getting started

### Prerequisites

A browser. There is nothing to install and nothing to build.

### Run it

```bash
git clone https://github.com/Fael7s/metricflow.git
cd metricflow
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from disk also works, with the same missing-asset behaviour.

Expect the following when running from a checkout rather than from the platform that generated the page:

- the six `/ph/...` script and config requests fail, so no analytics are sent
- both favicon requests fail
- the Inter webfont and the Cloudflare beacon are fetched from third-party hosts
- the iframe attempts to load the external Arena address; what appears inside it depends entirely on whether that address is still live

### Environment variables

None. The two identifiers the code depends on, `MESSAGE_ID` and `EVALUATION_SESSION_ID`, and the PostHog project key are hardcoded constants in `js/app.js`. The PostHog value is a client-side project key of the kind that is designed to be public, but it identifies the generating platform's project rather than this repository's owner.

## Testing

There is no test suite, no test runner, no `package.json`, and no CI configuration.

What was verified manually in Chromium against this commit:

| Check | Result |
|---|---|
| Page loads without a JavaScript error | passes, no page errors |
| Dashboard elements present in the document (chart, table, card, navigation) | zero matches |
| Content-bearing element | one iframe, pointing at the external address |
| `/ph/static/*` and favicon requests when served from a checkout | all fail, files are not in the repository |
| `localStorage` written on a plain page load | nothing, keys appear only after a report interaction |

## Technical decisions and trade-offs

These decisions are visible in the code, but they are not decisions taken by this repository's author: they were made by the platform that generated the page, and extracted along with it. They are recorded here because they are what the committed code demonstrates, and calling them the author's work would be inaccurate.

### 1. Iframe embedding instead of inlining the generated content

The problem: preview content is generated by users and cannot be trusted with the privileges of the page that displays it, but it still has to render and run scripts.

The alternatives: inlining the generated markup into the host page, serving it on a separate origin without a wrapper, or embedding it in an iframe.

What was chosen: a cross-origin iframe with an explicit `sandbox` allowlist and `referrerpolicy="origin-when-cross-origin"`.

The cost: the host page cannot inspect, style, or script the content it displays, which is why the banner has to float above the frame rather than sit in a layout with it. The permission surface granted through `allow` is broad for unverified content, and `allow-popups-to-escape-sandbox` lets a popup opened by the frame leave the sandbox entirely. The wrapper is also inseparable from the remote address: when that address stops serving, the page has nothing to show and no fallback path.

### 2. Proxying analytics through a first-party path

The problem: analytics requests sent directly to a vendor domain are widely blocked, which biases the collected data.

The alternatives: calling the vendor host directly and accepting the loss, or routing requests through the deployment origin.

What was chosen: `api_host: "/ph"`, with the client library, config, and event endpoints all served from the same origin as the page.

The cost: the origin now has to proxy the vendor, which is why the six `/ph/...` requests fail here and would fail in any deployment that does not reimplement that proxy. Routing telemetry first-party also removes the visitor's ability to block it by domain, which is a deliberate choice with a privacy cost attached, partially offset by the collection features disabled at init.

### 3. Client-side storage as the gate for the report button

The problem: someone who has already reported a preview should not be asked again, and the state has to survive reloads without an account.

The alternatives: a server-side record keyed to a user, a cookie, or `localStorage`.

What was chosen: two `localStorage` keys namespaced with the message id, checked on `DOMContentLoaded` and written from the `before_send` hook.

The cost: the state is per-browser and trivially clearable, so it prevents accidental repeat reports rather than deliberate ones. Deriving the report event inside `before_send` also couples two unrelated concerns, and the code has to defend against `document.querySelector(".report-content-btn")` returning nothing after the banner has been dismissed.

No further decisions are documented here, because no further ones are present in the code. The remaining lines are a vendor bootstrap snippet, two event handlers, and layout CSS.

## Known limitations

- **The project's own source is absent.** Nothing in this repository builds, renders, or computes a dashboard. The name, and the description previously carried in this file, refer to an application hosted elsewhere.
- **The previous version of this README described features that do not exist in the code**: interactive KPI cards, visits and pageviews charts, a revenue against expense comparison, a navigation sidebar, and a dark theme. None of those appear in `index.html`, `css/style.css`, or `js/app.js`; the page background is `#f5f5f5`.
- **The page depends on a single external address** with no fallback, no error state, and no timeout handling. Its availability was not verifiable from this environment.
- **Absolute asset paths do not resolve in a checkout.** `/ph/static/*.js`, `/ph/array/.../config.js`, and both favicons are served by the platform origin and are not in the repository.
- **Third-party identifiers are hardcoded**, including the message id, the evaluation session id, the survey id, a PostHog project key, and a Cloudflare beacon token belonging to the generating platform.
- **Leftover extension markup is committed with the page**: a Glasp UI wrapper with two hidden iframes, a YouTube article summary widget, an extension toast container, and a Manus action mask. None of it is referenced by the repository's own CSS or JavaScript.
- **The document is structurally invalid** in one place: a `<div>` sits between `</body>` and `</html>`.
- **Language is inconsistent.** The document declares `lang="en"` while the title is partly Portuguese.
- **No tests and no CI**, consistent with there being no application logic to test.

## License

MIT. See `LICENSE`.
