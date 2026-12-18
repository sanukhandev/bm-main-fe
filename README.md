# Baithul Madeena Frontend

Angular 21 single-page application for the Baithul Madeena ERP. The app uses standalone components, lazy-loaded feature routes, and the Angular CLI dev server.

## First-time setup

Use Node.js 22.12+ or 24 (the CI version is 22), then install the locked dependencies:

```bash
npm ci
```

## Development server

Start the Laravel backend at `http://127.0.0.1:8000` (see [backend setup](../backend/README.md)), then run:

```bash
npm start
```

Open `http://localhost:4200`. The Angular dev-server configuration loads `proxy.conf.json`, which forwards `/api` and `/sanctum` requests to the backend on port `8000`. If the backend uses another port, update that proxy target.

## Implemented feature areas

- Login, guarded application shell, branch-aware navigation, and permission-gated routes.
- Dashboard, customer and property directories/profiles, and owner/tenant agreement workflows.
- Account transactions and petty cash, quotations and invoices, reports, and intelligent reports.
- Maintenance work orders, vendors, and inventory.
- Branch, user, and role administration; audit log; help, FAQ, and legal pages.
- Zaakiy chat with persistent threads, rich response cards, feedback, disambiguation, and editable action-confirmation cards.

## Build and unit tests

```bash
npm run build
npm test
```

The production build writes output under `dist/`; the build script also writes runtime configuration. Unit tests run with Vitest via Angular CLI. There is no end-to-end test command configured in this package.

See [project status](../docs/project-status.md) for the feature and verification snapshot.
