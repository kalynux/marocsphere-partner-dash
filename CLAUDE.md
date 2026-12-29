# marocsphere-partner-dash: working notes

Angular 22 (browser only, no SSR) · Tailwind 4 · ngx-translate (fr, en, ar; fallback fr) ·
Node 24 · nginx in production. The partner space of MarocSphere: artisans (products, workshops,
sustainability, orders) and guides (experiences, private tour), and for both bookings, reviews,
messages, support, notifications, earnings, payouts and the bank account. It talks only to
[marocsphere-api](https://github.com/kalynux/marocsphere-api) under `/api/artisan`,
`/api/guide`, `/api/account` and a few `/api/public` and `/api/auth` routes. `docs/partner/` describes
every endpoint this app calls: start with its `README.md` and `basics.md`; its `CHANGELOG.md` says
what changed. It is a copy of the API repo's `docs/partner/`: never edit it here, copy it again
when it changes there.

Built at Step 4.2 of the restructure. The plan, decisions (D-n, this app's are D-70) and
progress log live in the API repo: `docs/restructure/RESTRUCTURE-PLAN.md`. Ambiguity stops the
work: an unclear business rule goes to the plan's Open questions, not into a guess.

## Commands

```sh
npm ci
npm start                    # ng serve on :4300, against the API on :8080 (environment.ts)
npm test                     # unit tests (Vitest)
npm run typecheck
npm run check:i18n           # the three languages agree, every key the code names exists,
                             # and no key is left unused
npm run knip                 # no unused file, export or dependency (knip.jsonc)
npx ng build                 # production build (environment.prod.ts) in dist/partner-dash/browser
```

The local API: in marocsphere-api, `docker compose -f docker-compose.dev.yml up -d`, then
`run --rm api migrate up` and `run --rm api seed` (needs `SEED_PASSWORD` in its `.env`, and
`http://localhost:4300` in its `CORS_ALLOWED_ORIGINS`). Seed partners: `artisan1-3` and
`guide1-2` `@marocsphere.test`.

## Layout

```
src/app/
├── core/
│   ├── api/        Api (envelope → data, pages → { items, meta }), ApiError, credentials interceptor
│   ├── auth/       Session (GET /api/account/me; `base()` is /artisan or /guide), guards
│   ├── i18n/       LanguageService (fr/en/ar, rtl)
│   ├── monitoring/ ErrorReporter (exceptions, API 5xx, what the CSP blocks → the API), the ErrorHandler
│   ├── models/     account, partner (the API's shapes)
│   └── services/   account, artisan, guide, provider (bookings, reviews, messages, earnings,
│                   payouts: shared, under session.base()), support, notifications
├── features/       layout (shell), auth (login, forgot and reset password, the links of the mails), overview, products, sustainability, orders,
│                   experiences, private-tour, reservations, reviews, messages, support,
│                   notifications, earnings (+ payouts, bank account), profile, not-found
├── shared/
│   ├── ui/         toasts, pipes (mad, num, when, day, left, duration, country, say), icons (inline SVG),
│   │               status badge, pager, states, dialog (the browser's own; reason and report dialogs use it),
│   │               address fields, photo, image manager, listing notices, availability editor, chat view,
│   │               resend verification
│   └── utils/      format (money, dates in Africa/Casablanca), message, errors, field message, publish
│                   problems, paged list, status styles, notification text, chat thread
└── testing/        openPage: a page opened by the router, signed in, with the API's answers written in the test
```

## Rules

- **Money is integer centimes of MAD.** Show it with the `mad` pipe; read an amount field with
  `toCentimes` and fill one with `fromCentimes`. Never divide by hand.
- **Times** are UTC from the API, shown in `Africa/Casablanca` (`format.ts`). A plain
  `YYYY-MM-DD` is a calendar day and is never shifted.
- **The session is an httpOnly cookie** (`ms_session`) the page cannot read. The truth is
  `GET /api/account/me`; every request goes `withCredentials`. Only ARTISAN and GUIDE enter:
  clients go to the site's account, staff to the admin app (`guards.ts`).
- **Errors**: read `ApiError.from(err).code` and map it (`errorKey`). It gives a `Message`: a key, with its
  values when it has some (the time to wait of a `429`, the reference of a `500`). Show it with the `say` pipe
  or a toast, never with `translate`. The API's English sentences never reach the screen: those of a wrong
  field (`fieldErrors`) and of a refused publication (`problemKeys`) are recognised by pattern, in
  `field-message.ts` and `publish-problems.ts`. A new sentence shows as "to correct" until its pattern is added.
- **What the person typed is never lost**: a form, a reason or a message stays until the server has it. A window
  closes only when another try is pointless (the booking or the order changed).
- **Never `(click)="a && b()"`**: a listener that answers `false` cancels the click for everything inside.
- **Unexpected errors** go to the API by themselves (`core/monitoring`), from a hosted app only. Never put a name, an
  email or anything typed in the message of an `Error`.
- **A list in a table** sits in a `table-card` (`styles.css`): where the columns no longer fit, each row becomes a
  stacked item. Give the main cell `cell-title`, the status `cell-status`, every other cell its heading in
  `data-label`, and import `TableRoles`, so that a screen reader still finds a table (`features/lists.spec.ts`).
- **Photos** go through `app-photo`, with `at`, the width of the photo on the page: the browser picks the size.
- **Translations**: every visible string is a key in `public/assets/i18n/{fr,en,ar}.json`.
  Keys built at run time (`'ORDER_STATUS.' + status`) are listed in `scripts/check-i18n.mjs`
  (DYNAMIC), so the check sees them: add a new status there too. CI and the Dockerfile run it.
- **Notifications** are translated here from their `kind` and `data` (`NOTIF_KIND.*`); the
  API's stored French text is the fallback for an unknown kind.
- **Real data only.** No stand-in figures, trends or charts: the overview shows what the API
  returns, and an empty section says so.
- **No secret in this repo, which is public.** `src/environments/*.ts` ship to every browser:
  the API URL, the site URL and the admin URL, nothing else. No `.env` file. No local paths or
  machine names in committed files.
- **Third parties**: no CDN and no hot-linked images. The map of "my point" (OpenStreetMap) is the only outside
  address. A new one goes in the Content-Security-Policy of `deploy/nginx.conf` in the same release, or the
  browser blocks it; no inline script (the Dockerfile refuses one). Icons are inline SVG (`shared/ui/icon.ts`);
  fonts are npm `@fontsource` packages imported in `styles.css` (Inter, Tajawal).
- **Tailwind 4**: a class used in `@apply` must be declared with `@utility`, not in
  `@layer components`.
- **The "test site" banner** (`shared/ui/test-site-banner.ts`) shows while the API simulates
  payments or shipping (`GET /api/public/platform`, the API's D-73): a preview and a laptop, never
  production. Never switch it with a build flag: the API decides, so it goes by itself at the launch.

## Deploy

`Dockerfile` (Node build, `nginx:alpine` runtime, guard on the production API host,
`HEALTHCHECK /healthz`), `deploy/nginx.conf` (SPA fallback, hashed files cached a year,
`index.html` and translations revalidated, missing files 404, the Content-Security-Policy: report only
until it was checked on the preview, see `deploy/README.md`), `deploy/docker-compose.prod.yml`
(Traefik, `partner.marocsphere.com`, 64 MB) and `deploy/README.md`. `release.yml` pushes
`ghcr.io/<owner>/marocsphere-partner-dash` (`test` from main, `production` and `latest` from
production, `sha-xxxxxxx` always).
