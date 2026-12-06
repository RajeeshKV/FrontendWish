# Wish — Wishlist Frontend

Responsive monochrome web application for **Wish**, built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, and TanStack Query, configured for Vercel deployment.

## Features

- **Public Storefront (`/`)**: Monochrome editorial product grid with image, name, product code, and **View Product** action.
- **Google-Image-Search Style Auto-Load**: Automatic `IntersectionObserver`-driven infinite pagination with no Prev/Next buttons.
- **Instant Code Search**: Debounced (300 ms) uppercase code search synced with `?code=` URL query parameters.
- **Myntra In-App Redirect (Android & iOS)**:
  - **Android**: Uses `intent://...#Intent;scheme=https;package=com.myntra.android;S.browser_fallback_url=...;end` to launch the Myntra Android app directly with automatic browser fallback.
  - **iOS**: Normalizes Myntra URLs to `https://www.myntra.com/...` and uses top-level Universal Link navigation so iOS opens the Myntra app directly when installed and Safari when not.
  - **Desktop**: Opens product URLs in a new tab (`target="_blank"`).
- **Admin Portal (`/admin`)**: JWT sign-in, 6-digit OTP forgot/reset password flow, product create/edit modal with live image preview and inline `400` validation errors, and confirmation-gated deletion.
- **Custom 404 (`/404` & `*`)**: Monochrome 404 screen with Vercel SPA rewrite support (`vercel.json`).

## Environment Variables

Vite embeds `VITE_*` variables at **build time** (exposed to the browser—never place private secrets in `VITE_*` variables).

| Variable | Required | Type / Range | Description |
|---|---|---|---|
| `VITE_API_BASE` | Yes | `http://` or `https://` URL | Wishlist Backend API origin (no trailing slash). Example: `http://localhost:5080` |
| `VITE_PAGE_SIZE` | No | Integer `1..100` (default `20`) | Items fetched per auto-loaded page. |

### Local Setup

1. Copy `.env.example` to `.env.local` (already created for local dev) and adjust `VITE_API_BASE` if needed.
2. Install dependencies and start the dev server:

```bash
npm install
npm run dev
```

3. Run typecheck, lint, tests, and production build:

```bash
npm run lint
npm test
npm run build
```

## Vercel Deployment

1. Import the repository into Vercel (Framework Preset: **Vite**).
2. Add `VITE_API_BASE` (and optionally `VITE_PAGE_SIZE`) under **Project Settings → Environment Variables** for Production and Preview.
3. Deploy — `vercel.json` handles SPA rewrites so `/admin`, `/404`, and unknown paths resolve cleanly through the React app.
