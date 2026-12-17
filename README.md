# 🏃 CHUPA CHUPI — Hide. Run. Outsmart. Survive.

A colourful 3D hide-and-seek game for kids aged 5–12, set in an imaginary Indian housing society.
Runs in the browser. **No paid AI, no API keys, no microphone, no chat, no ads.**

## Run it
```bash
cd frontend
npm install        # only the first time
npm run dev        # then open http://localhost:5173
```
Phones/tablets on the same Wi-Fi can open the "Network" address Vite prints.

### Play with friends (online rooms)
```bash
cd backend
npm install        # only the first time
npm start          # game server on port 3001 (keep it running)
```
Then on the home screen press **Create Room** (a grown-up answers a maths question once), tell your friends the 4-letter code, and they press **Join Room**. Everyone presses READY, the host presses START.
Same Wi-Fi: friends open the Network address Vite prints; the game finds the server on the same computer automatically (`VITE_SERVER_URL` overrides it).
Test alone: `node src/dev-friend.js ABCD` (in `backend/`) joins your room as a scripted friend. `npm test` plays a full match against the server including cheating attempts.

## What works today (Phase 1 + early Phase 3/4)
- Kid-friendly flow: Home → Create your character (boy/girl looks, colours, outfits, friendly random names) → Pick map & **Day/Night** → Intro movie → Game → Results.
- **Night intro**: kids tiptoe out of their homes to play (Skip button always visible).
- 3D **Sunshine Society**: 3 apartment blocks, stilt parking, staircases to terraces with water tanks, working lift (Block B), broken lifts (A, C), clubhouse, playground, garden, security cabin, gate, parked cars & scooters.
- Hiding: walk up to a car / bush / pillar / stairs / tank / curtain / closet → big buttons ("Hide Behind Car", "Beside", "Under"…). HIDDEN badge + **Hide Meter** (hide too long → leaking clues).
- Finder + Hiders, **30 s counting**, 3 min search, **caught kids join the Finder team**, FINAL SURVIVOR mode (boost, extra hints, dramatic music).
- 5 computer players (bots) that follow the same rules, so you can play alone.
- **CHUPI AI** (rule-based): 👂 sound hints with 3D spatial audio (never exact positions), 💡 hiding tips, event director, commentator, fair-play rules.
- **Real-life NPCs** (own state machines, limited senses, never catch you for the Finder): watchmen, security guard, car owner, resident, maintenance worker, mothers calling from balconies. Restricted areas with risk levels (terrace, parking, service corridor, cabin, lift area).
- Minimap with Ground / Terrace floors (never shows Hiders). Procedural sound + music. Parent panel (math gate), saved profile & stats on-device only.

## Phone & iPad controls (Upgrade 1)
Floating joystick: put your left thumb anywhere in the bottom-left and the stick appears under it. Right thumb: big buttons (HOLD RUN, JUMP, SNEAK, HIDE/EXIT prompts, abilities). Drag anywhere else to turn the camera (360°, eased, never snaps). Movement speeds up and slows down smoothly. The ☰ menu (or Esc) has Resume, Settings, Leave/Quit, Join another room, Main menu and Exit. Settings (also ⚙️ on the home screen): camera speed, invert, joystick sensitivity/size, button size, left-handed layout, music/effects/voice volumes, mute, graphics Low/Medium/High.

## Computer kids (Upgrade 2)
Pick **Easy / Normal / Hard** and **I hide / I find / Mixed** on the map screen. Each match gives the bots a random mix of six personalities, shown by an emoji after their name: 🧠 Smart, ⚡ Fast, 🤫 Sneaky, 🎲 Risk-taking, 🐣 Beginner, 🎭 Tricky. Bots play fair: they only see with a clear line of sight, only hear noise inside its radius, never read a hidden kid's position, use the same speeds and walls as you, remember where they last saw or heard someone, and react when a nearby kid is caught. In Mixed mode the Finder role rotates fairly. Online rooms do not have bots yet.

## Host room options
In the waiting room the host can set max players (2–10), round time (1:40 / 3:00 / 5:00), hiding head start (20 / 30 / 45 s), difficulty (Easy gives Finders 4 hints and rarer events, Hard gives 2 hints and more events) and random events On/Off. Everyone sees the choices; only the host can change them, and the server re-checks every value. The map is Sunshine Society for now. Finder rotation is fair across rounds.

## Controls
Desktop: **WASD/arrows** move · **drag mouse** look · **E** hide/interact · **Space** jump · **Shift** run · **C** sneak · **F** tag · **H** hint · **T** tip · **G** throw sound · **1-3** choose option
Phone/tablet: joystick (left), drag right side to look, big buttons.

## Folder map
| Folder | What's in it |
|---|---|
| `frontend/` | The game (Vite + Three.js): `src/engine` (game, bots, NPCs, CHUPI, audio, physics, characters, world), `src/ui` (HUD) |
| `shared/` | Map data + dialogue (pure data — the future server will reuse it) |
| `backend/`, `multiplayer/` | Phase 2: authoritative Node + Socket.IO server (rooms, codes) |
| `ai-agent/` | Notes on plugging an LLM into CHUPI later |
| `game-maps/` | Phase 5: Warehouse & School Campus |

## Roadmap
1. ✅ Playable foundation  2. ✅ Multiplayer v1 (rooms, codes, authoritative server, reconnect) — grown-ups and CHUPI events run on the server, so everyone sees the same ones  3. ✅ CHUPI AI (+ more events)  4. 🔧 Polish (animations, performance)  5. ⏳ Warehouse & School maps (teachers!)
