# Codelix ERP - Demo (frontend)

Web client for the Codelix ERP trial workspace: orders, inventory, production, job work,
accounts, CRM and HR for manufacturers. React 19 + Vite + TypeScript + Tailwind CSS 4.

It talks to the Spring Boot backend over a JSON API with JWT sign-in. Module data is kept on the
server, so several users can work from several devices. The look set under Settings (company
name, logo, accent colour) is stored per browser.

## Run locally

```bash
npm install
cp .env.example .env    # then point VITE_API_BASE_URL at your backend
npm run dev             # http://localhost:5173
```

## Environment

Set these in `.env` locally or in the hosting dashboard. Vite reads them at build time, so a
change needs a rebuild. See `.env.example`.

| Variable             | Purpose                                                          | Default                 |
| -------------------- | ---------------------------------------------------------------- | ----------------------- |
| `VITE_API_BASE_URL`  | Backend base URL, no trailing slash                              | `http://localhost:8080` |
| `VITE_COMPANY_NAME`  | Product / workspace name on the login page and browser tab       | `Codelix ERP`           |
| `VITE_TRIAL_ENDS`    | Last day of the trial, ISO date (`YYYY-MM-DD`), for the ribbon   | empty                   |
| `VITE_TRIAL_CONTACT` | Contact shown in the trial ribbon                                | empty                   |

Every `VITE_` value is public (it ships in the browser bundle). Never put secrets in them.

## Scripts

| Command           | What it does                                                             |
| ----------------- | ------------------------------------------------------------------------ |
| `npm run dev`     | Start the dev server                                                     |
| `npm run build`   | Regenerate the API clients from `api_contracts/`, type-check and build   |
| `npm run preview` | Serve the production build locally                                       |
| `npm run lint`    | ESLint                                                                   |

`npm run build` runs `generate-api-clients.js` first; that step needs Java for the OpenAPI
generator (see `API_CLIENT_SETUP.md`).

## Deploy

The build output is a static site in `dist/`. `vercel.json` rewrites every path to
`index.html` so client-side routes work; any static host with the same rewrite will do.
The backend must allow the site's origin in its CORS settings.

## Layout

- `src/app/` - app shell, pages, design system (`ui.tsx`), PDF generators
- `src/app/data/` - module data and calculations
- `src/api/`, `src/lib/apiConfig.ts` - API wrappers (all read `VITE_API_BASE_URL`)
- `src/api-client/` - generated OpenAPI clients, do not edit by hand
- `api_contracts/` - OpenAPI contracts the clients are generated from
