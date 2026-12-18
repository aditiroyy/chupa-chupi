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

## Three maps (Upgrade 4)
| Map | What's there | Grown-ups |
|---|---|---|
| 🏢 **Sunshine Society** | 3 apartment blocks, terraces, lifts, clubhouse, playground, garden — now with **120 hiding places** (dustbins, planters, bike stands, meter boxes, a tool shed, brick piles, hedges, auto-rickshaws…) | watchmen, residents, mothers… |
| 📦 **Sunrise Warehouse** | main hall with racks, crate stacks, conveyors, machine room, canteen, office; loading bay with trucks; container yard (one container you can walk into); forklifts, tank, generator, guard cabin — **79 hiding places** | Bahadur (gate guard), Kishan (forklift driver), Mehta (supervisor) |
| 🏫 **Rainbow Public School** | 11 classrooms/rooms (classes 1–5, lab, library, staff room, canteen, art room, computer lab, principal's office), a long corridor with lockers, assembly ground, playground, sports field, bike stand — **123 hiding places** | Ramu Kaka (peon), Deshpande Ma'am (teacher), Verma Sir (principal) |

Pick the map on the map screen (solo) or in the waiting room (host, online). Every map has its own grown-up events (forklift crossing, delivery truck, tea-break siren / school bell, announcements, teacher round) plus patrols and distractions. Lifts are only on the Society map and are never hiding places; roof rails stay safe. Map data lives in `shared/map*.js` (built with `shared/mapkit.js`); `node` can check every map with the same rules the server uses (spawn free, every hiding place reachable, no grown-up route through a wall).

## Weather, events and the Event Token
- **Gradual weather**: rain builds up over ~14 s and fades over ~20 s; wind gusts blow leaves around; the ground slowly gets **puddles** (splashy footsteps); **power cuts** switch the lights off for a few seconds. Rain and wind make footsteps quieter and sight a little shorter for *everyone* (grown-ups, Finders and Hiders). Online, the server decides the weather and every phone eases to it together.
- **🎟️ Event Token**: the surviving Hiders (if the Hiders won) or the Finder who caught the most earn one token for the *next* match. Use it once per match, during the search (not in the last 20 s), to start Rain, a Wind gust, a Distraction or a Grown-up round. Everyone sees who used it. The server checks all of this.

## Sounds & ambience
- Separate sliders for **Music, Sound effects, Grown-up voices and Ambience**, plus Sound on/off and "Show captions for sounds".
- Ambience is made live from noise and tones (no recordings): society traffic hum, birds by day and crickets at night; warehouse machine hum, distant clangs and forklift beeps with an echo; school murmur, birds and chalk taps. Rain and wind have their own beds. Indoors, outside sounds become muffled.
- Footsteps change with the ground (grass, tile, wood, concrete, rubber, puddle). Important sounds (bell, siren, horn, rain…) are also written on screen with a direction. Nothing is loud or scary.

## Host room options
In the waiting room the host can set the **map**, max players (2–10), round time (1:40 / 3:00 / 5:00), hiding head start (20 / 30 / 45 s), difficulty (Easy gives Finders 4 hints and rarer events, Hard gives 2 hints and more events) and random events On/Off. Everyone sees the choices; only the host can change them, and the server re-checks every value. The map is Sunshine Society for now. Finder rotation is fair across rounds.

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
| `game-maps/` | (old placeholder — the maps now live in `shared/`) |

## Roadmap
1. ✅ Playable foundation  2. ✅ Multiplayer v1 (rooms, codes, authoritative server, reconnect) — grown-ups and CHUPI events run on the server, so everyone sees the same ones  3. ✅ CHUPI AI (+ more events)  4. 🔧 Polish (animations, performance)  5. ⏳ Warehouse & School maps (teachers!)
