# AI Video Cost Calculation Tool

Static, dependency-free web app for costing AI video production in INR and quoting clients in India.
Open `index.html` in a browser, or host the folder on any static host.

- **Calculator** — cost per second, per video and with retries, plus one table that doubles as the
  rate card: every model's researched USD price, tier notes, basis and live cost for the job you are
  pricing. Read-only; “+ Add model” appends your own (tagged “added”).
- **Quote** — client name, project title and line items produce a printable client-facing quotation
  (GST / SAC 998386, or zero-rated export). Set your gross margin and the price follows. Project
  presets fill the title and a starting set of deliverables; deliverable presets fill length,
  quantity and typical labour. Both fields stay free text.

All state (settings, added models, quote, packages) is saved in the visitor's browser via
`localStorage`. There is no backend and no shared data between devices.

## Updating the model prices

The USD-per-second figures are research data — no provider publishes a pricing API, so they are
maintained by hand in `assets/app.js`.

1. Re-check the official pricing pages (Google Gemini API, OpenAI, Runway, Luma, Vidu, Kling) and
   hosted rates (fal.ai, OpenRouter).
2. Edit `DEFAULT_MODELS` in `assets/app.js` — change `usd`, add or remove rows.
3. **Bump `RATECARD_VERSION`** in the same file to the new research date, e.g. `"2026-10-01"`.
4. Commit and deploy.

On their next visit, every browser sees the newer `RATECARD_VERSION`, replaces its researched rows
with the new figures, and keeps the visitor's own added models, quotes, packages and settings. A
short "rate card updated" notice appears in the ribbon. Forgetting step 3 means existing visitors
keep the old prices, because their saved copy wins.

Prices last researched: **25 July 2026** (`RATECARD_VERSION = "2026-07-25"`).

Known to go stale soon: the two Sora rows die when OpenAI shuts the Videos API down on
**24 September 2026**; Seedance 2.5 pricing was unannounced at research time; Kling and Hailuo
consumer tiers are promo-volatile.

## Exchange rate

USD→INR is fetched client-side from `open.er-api.com`, at most once every 24 hours, cached in
`localStorage`. **Update now** in the ribbon forces a refresh; a failed fetch keeps the last known
rate and says so. Typing a rate in Settings switches to manual mode and stops auto-fetching.

Note that rupee figures are recalculated from USD live, so refreshing the rate changes the totals of
quotes built earlier.

## Deploying

Zero-config static deploy. With the Vercel CLI:

```bash
vercel deploy --prod
```

Or connect the Git repository in the Vercel dashboard — every push to `main` redeploys. No build
step, framework preset, or environment variables are required.

## SEO checklist for your domain

The page ships with a title, meta description, Open Graph/Twitter tags, and a `WebApplication`
JSON-LD block, plus `robots.txt` and `sitemap.xml`. Two things use a placeholder and need your real
domain once you deploy:

1. In `robots.txt` and `sitemap.xml`, replace `https://example.com` with your live URL.
2. In `index.html`, uncomment/add a canonical tag and an `og:url` meta tag pointing at your domain
   (see the `<!-- Once deployed -->` comment in `<head>`).

`RATECARD_VERSION` bumps (see above) are also a natural reason to update `sitemap.xml`'s
`<lastmod>` date, signalling fresh content to crawlers.
