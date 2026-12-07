# Deckcraft

Customer pitch and QBR deck builder that turns a short product brief and key metrics into a structured 16:9 presentation and exports directly to Google Slides.

## Features

- **Customer Pitch & QBR Modes**: Generates structured multi-slide decks tailored for sales pitches or Quarterly Business Reviews.
- **Key Metrics & 16:9 Studio**: Manage KPI rows (value, delta, context), preview every slide layout live, edit copy and speaker notes inline, or refine individual slides.
- **Google Slides Export & Sync**: Sign in with Google to create a new formatted Google Slides presentation (with speaker notes) or update an existing presentation after explicit confirmation.

## Local Development

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` (never commit `.env` to Git):

   ```bash
   cp .env.example .env
   ```

   Set `GEMINI_API_KEY` in `.env` for the server-side Gemini deck generation endpoints.

3. **Run the full-stack dev server**

   ```bash
   npm run dev
   ```

   The Express server with Vite middleware listens on `http://localhost:3000`.

## Production Build & Run

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

## GitHub Workflows

- `.github/workflows/build.yml`: Runs on pushes and pull requests to `main` to typecheck (`npm run lint`), build (`npm run build`), and upload the `dist/` artifact.
- `.github/workflows/deploy-pages.yml`: Builds and deploys the static frontend bundle to GitHub Pages (enable **Settings > Pages > Source: GitHub Actions** in your repository; note that server-side `/api/decks/*` endpoints require hosting `server.ts` on a Node.js runtime such as Cloud Run, Render, or Railway).
