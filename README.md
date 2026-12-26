# Bastion Sky — 3D Tactical Air Defense

Unlimited-wave 3D air base defense built with React, TypeScript, Vite, Tailwind CSS, and Three.js.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Build for Production

```bash
npm run build
npm run preview
```

## Run Unit Tests

```bash
npx tsx --test src/game/rules.test.ts
```

## Controls

- **Space** — Launch wave early / skip intermission timer
- **1–0** — Select defense weapon (`VIGIL-400`, `PHALANX-20`, `TALON-SAM`, `IRON-MORTAR`, `TEMPEST-HPM`, `SENTINEL-PAC`, `STORM-MLRS`, `HELIOS-DEW`, `AEGIS-RAIL`, `HYPERION-ABM`)
- **B** — Open tactical shop (limited-time fighter jet sorties & base support)
- **F** — Trigger EMP blast dome
- **V** — Toggle 3D third-person / 2D tactical map view
- **Q / E** or **Right-drag** — Full 360° camera rotation
- **Z / C** or **PageUp / PageDown** — Camera tilt up/down
- **Home** — Reset camera angle & zoom
- **Scroll / + / -** — Zoom in / out
- **WASD / Arrow keys** — Pan camera
- **M** — Mute/unmute audio & music
- **P** — Pause / resume
- **R** — Restart run
