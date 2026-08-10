# 100 FLOORS

A browser-first Gothic turn-based dungeon RPG about curiosity, progression, loot, builds, and the pull of “one more floor.” Version 0.1 contains the handcrafted vertical slice **The Forgotten Cellars**, Floors 1–10. There is no direct character movement: exploration uses room choices and combat waits for player commands.

## Play and controls

Open the [live GitHub Pages game](https://outerheavenx.github.io/100-Floors/). Use mouse, touch, or keyboard focus/Enter. Choose town locations, floor nodes, room events, and turn-based battle commands. There are no WASD or joystick controls.

## Local development

```bash
npm install
npm run dev
npm test
npm run build
```

The Vite base is `/100-Floors/`. Production output is `dist/index.html` plus `dist/assets/`.

## Systems and architecture

- `src/core.ts`: deterministic RNG, damage, derived stats, rewards, equipment, versioned save migration
- `src/data.ts`: enemies, items, relics, abilities, floor flavor, and events
- `src/types.ts`: state and content contracts
- `src/main.ts`: screen rendering and input routing; rules remain in the core/data modules
- `src/audio.ts`: lightweight Web Audio music drones and synthesized combat/menu feedback
- `src/assets/forgotten-cellars-atlas.png`: original transparent Gothic pixel-art animation atlas
- `tests/game.test.ts`: deterministic damage, weakness, Guard, rewards, equipment, relic, progression, death retention, and save-schema tests

XP raises character level; JP separately learns discipline abilities. Four active skills can be slotted. Equipment changes combat stats and relics carry conditional effects. Bestiary knowledge grows with encounters/kills. Autosave uses versioned localStorage after major progression; three manual slots are included. Invalid saves show recovery messaging and are never silently replaced.

## Current content

Floors 1–10, nine enemy identities including The Chained Executioner elite and The Executioner boss, Blackstone Village services, three discipline families plus unlockable Forbidden Arts, ten choice events, equipment, consumables, loot probabilities, bestiary ranks, checkpoint and town evolution.

Drop rates in the vertical slice: Rat Fang 35%, Cellar Iron 12%; elite Nightfang 100%; boss Bloodstone and Executioner Key 100%. Guaranteed unique boss progression is guarded by `bossRewardClaimed`.

## Known limitations and roadmap

Version 0.1 now includes original pixel-art battle sprites, frame-based combat feedback, procedural browser-native music/SFX, named floor layouts, evolving town dialogue, and expanded inventory management. Floors 11–100 are intentionally not built. Next: external playtest telemetry, a broader physical-device matrix, additional hand-authored event outcomes, and recorded original music if the procedural score is replaced.

## Asset licensing

All visual presentation is original project CSS/HTML plus a project-generated sprite atlas created with OpenAI ImageGen and locally processed to transparency. Audio is synthesized at runtime with browser-native Web Audio. No third-party or copyrighted game art/audio is included. Source code and project assets are copyright OuterHeavenX.
