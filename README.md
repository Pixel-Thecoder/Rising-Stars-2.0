# Rising Star 2.0 (V8) — Football Player Career Simulator

A client-side football player career simulator where you start at age 15 (configurable 15–21), develop through academy and senior football, play event-based matches with autonomous goal and assist progression, handle press conferences and transfers, and compete in a full 48-team FIFA World Cup. Runs 100% in the browser with offline IndexedDB / LocalStorage saves and JSON backup export/import—ready for static hosting on GitHub Pages.

## Key Features

- **Deep Player Creation & Progression**: Choose starting age (15–21), 16 positions, 6 starting pathways (Academy Prospect, Local Talent, Undiscovered Wonderkid, Released Academy Player, Semi-Pro Prospect, Established Youth International), 9 personalities, and an inline SVG portrait customizer.
- **Global Football Database**: 54 nations (21 fully playable domestic tiers + 33 global nations), 47 domestic and youth leagues, 730+ clubs, 10,000+ AI players, and 39 domestic/continental/youth cup competitions.
- **Event-Based Match Engine**: Switch seamlessly between **Auto**, **Hybrid** (with tactical Key Moments), and **Manual** modes. Goals and assists emerge naturally from multi-step buildup commentary even with zero interactive prompts, plus Extra Time & Penalty Shootouts in knockout ties.
- **Gated Media & Press System**: Age- and reputation-aware post-match interview invitations, Accept/Decline control, personality-influenced answers, custom quotes, and non-contradicting media headlines.
- **48-Team FIFA World Cup**: 12 groups of 4, Top 2 + 8 best third-placed qualifiers, full Round of 32 → Final knockout bracket, regional confederation qualification standings, and tournament awards.
- **Multi-Slot Persistence**: Automatic IndexedDB/LocalStorage save slots with overwrite protection and portable JSON export/import.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Unit Tests

```bash
npx --yes tsx --test src/engine/game.test.ts
```

### Production Build

```bash
npm run build
```

The static production bundle is emitted to `dist/` with relative asset paths (`base: './'` in `vite.config.ts`).

## GitHub Pages Deployment

Because `vite.config.ts` configures `base: './'` and all data/simulation/persistence run purely in the browser, you can host the compiled `dist/` directory directly on GitHub Pages:

### Option A: Automated GitHub Actions Workflow
1. Push your repository to GitHub (`main` branch).
2. Add `.github/workflows/deploy.yml`:
   ```yaml
   name: Deploy to GitHub Pages
   on:
     push:
       branches: [main]
   permissions:
     contents: read
     pages: write
     id-token: write
   jobs:
     build-and-deploy:
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 20
         - run: npm ci
         - run: npm run build
         - uses: actions/upload-pages-artifact@v3
           with:
             path: ./dist
         - id: deployment
           uses: actions/deploy-pages@v4
   ```
3. In your GitHub repository **Settings → Pages**, set **Source** to **GitHub Actions**.

### Option B: Manual Branch Publish (`gh-pages`)
```bash
npm run build
npx gh-pages -d dist
```
