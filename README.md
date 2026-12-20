# csc-website

The City Sound Collective website, [citysoundcollective.com](https://citysoundcollective.com).

Plain HTML, CSS and a few lines of JavaScript, served by Cloudflare Workers as static assets (`wrangler.jsonc`). There is no build step: what is in `public/` is what is deployed. Audio is streamed from a Cloudflare R2 bucket, not from this repository.

## Pages

| Path | File | What it is |
|------|------|------------|
| `/` | `public/index.html` | The current release: artwork and player |
| any unknown path | `public/404.html` | Not found, with a link home |

`public/_redirects` sends the old PHP site's URLs (`/index.php`, `/services.php`, `/services-2.php`) to `/`, and the old track URL `/Christmas-Medley.mp3` to its copy in R2.

`public/_headers` sets the security headers and the cache policy. Cloudflare joins the values of every rule that matches a path, so each specific rule clears `Cache-Control` with `! Cache-Control` before setting its own. The tests check that each path ends up with exactly one policy.

## Local development

```sh
npm ci
npx playwright install chromium webkit   # once, for the tests
npm run dev                               # http://localhost:8788
```

`npm run dev` runs `wrangler dev`, which applies `_headers`, `_redirects` and the 404 page the way the deployed Worker does. A plain static server ignores them.

## QA

`npm run qa` runs everything below; run it before opening a pull request. CI (`.github/workflows/qa.yml`) runs only `npm run check`, the static checks, which take seconds. The browser tests stay local because installing Playwright's browsers on a CI runner takes longer than everything else put together.

| Script | What it catches |
|--------|-----------------|
| `check:html` | Invalid HTML (html-validate) |
| `check:copy` | Em-dashes in anything a visitor reads, alt text and meta tags included |
| `check:sizes` | Files Cloudflare would reject (over 25 MiB, over 20,000 files) and files that must not be deployed: audio, Photoshop files, PHP, archives |
| `check:links` | Broken links and missing assets in `public/` |
| `test:e2e` | Playwright in desktop Chrome and mobile Safari: the page renders with no errors, every image loads, no sideways scrolling on a phone, no accessibility violations (axe, WCAG 2.1 AA), redirects, headers, the 404 page, and the streamed track (200, `audio/mpeg`, range requests, plays in the page's player) |

`tests/media.spec.mjs` checks the live R2 URL, so it fails if the track is missing or served wrongly, wherever the tests run.

To run the browser tests against a deployed copy (a pull request's preview URL, or production) instead of a local server, set `BASE_URL`:

```sh
BASE_URL=https://citysoundcollective.com npm run test:e2e
```

## Audio: Cloudflare R2

Tracks live in the `csc-media` R2 bucket and are served from `https://media.citysoundcollective.com/`. Masters (WAV) stay in Google Drive; only the mastered MP3 is uploaded.

To add or replace a track:

```sh
npx wrangler r2 object put csc-media/<track-name>.mp3 \
  --file <path/to/master.mp3> --remote \
  --content-type audio/mpeg \
  --cache-control "public, max-age=31536000, immutable"
```

Then point the `<audio>` tag in `public/index.html` at the new URL, and update `TRACK` in `tests/media.spec.mjs`. Use a new file name for a new master rather than overwriting, because the cache policy tells browsers the file never changes.

## Deployment

Cloudflare Workers Builds deploys from GitHub, using `wrangler.jsonc`:

- a push to `main` runs `npx wrangler deploy`, which deploys production;
- other branches can get a preview URL (`npx wrangler versions upload`) if non-production branch builds are turned on in the Worker's build settings.

The Worker is static assets only: no code runs. `not_found_handling: "404-page"` serves `public/404.html` with a 404 status for unknown paths.
