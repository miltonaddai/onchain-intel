# 3D Onchain Intel: Bundle Hunter

A live 3D wallet graph built on a **simulated** chain. A seeded generator produces blocks containing exchange onboarding, organic buys, and planted "bundles", where one funder spins up fresh wallets that all buy the same token in a single block. A streaming detector flags those clusters, lights them up in red in the force graph, and posts them to a live alert feed. The HUD keeps a "never miss" score (caught vs. planted) and counts false alarms.

All addresses are random `sim…` strings. Nothing touches a real chain or the internet.

## Layout (Yarn workspaces monorepo, TypeScript)
- `apps/server`: **backend**. Generates simulated blocks, runs the detector, and streams blocks, alerts, and scores over Server-Sent Events (`http://localhost:3005/api/stream`).
- `apps/web`: **frontend**. A React 18 app (Vite + `@vitejs/plugin-react`):
  - `src/components/ForceGraphView.tsx`: wraps the Three.js-based `3d-force-graph` renderer in a React component
  - `AlertsFeed`, `StatsBar`, `Controls`, `Legend` and `InfoPanel` components for the HUD
  - `src/hooks/useChainStream.ts` (Server-Sent Events connection) and `src/hooks/useControls.ts` (speed / pause / reseed)
  - `src/graph/model.ts`: plain-TypeScript graph state (nodes, links, flagging, pruning)
  - component and model tests with Vitest, Testing Library and jsdom
- `packages/shared`: typed code shared by both apps: seeded chain generator (`chain.ts`) and bundler detector (`detector.ts`), with Vitest tests.

## Requirements
- Node.js 18 or newer
- Yarn 1 (classic). If `yarn` isn't installed, run `npm install -g yarn` or `corepack enable`.

Everything is TypeScript with a strict shared `tsconfig.base.json`. The backend runs through `tsx` (`tsx watch` in dev), the frontend is React on Vite, and tests use Vitest.

## Run (Windows / macOS / Linux)
```
yarn install
yarn dev
```
(`yarn run dev` works too.)
This starts the backend and frontend together. Open the URL Vite prints (usually http://localhost:5173).

- `yarn typecheck`: strict TypeScript check of all three workspaces (`tsc --noEmit`)
- `yarn test`: shared tests (determinism, recall of at least 95% across 10 seeds × 1,000 blocks, false positives under 5%, exchanges never flagged), then web tests (React components for the alert feed, controls and stats, plus the graph model)
- `yarn build`: production build

## Controls
Drag to orbit and scroll to zoom. Click a node to inspect it, or click an alert to fly the camera to that bundle. Use ⏸, 1×, 3×, and 8× to control speed, and New seed for a fresh chain.

## License

MIT. See [LICENSE](LICENSE).
