# marocsphere-partner-dash

The partner space of MarocSphere, for artisans and guides.

- **Artisans**: products (for sale, as workshops, or both), photos, workshop hours, the
  sustainability form and its score, orders to ship (carrier booking and label), workshop
  bookings.
- **Guides**: experiences, photos and hours, the private tour by the hour, bookings.
- **Both**: overview, reviews, messages with clients, support, notifications, earnings,
  payouts, the bank account, the profile.

Angular 22 (browser only), Tailwind 4, French, English and Arabic. It calls
[marocsphere-api](https://github.com/kalynux/marocsphere-api).

## Run it locally

Needs Node 24 (`.nvmrc`) and the API running on `http://localhost:8080`, with
`http://localhost:4300` in its `CORS_ALLOWED_ORIGINS` (see marocsphere-api's README).

```sh
npm ci
npm start            # http://localhost:4300
```

## Checks

```sh
npm run typecheck
npm run check:i18n
npm run knip
npm test
npx ng build
```

## Deploy

See [deploy/README.md](deploy/README.md).
