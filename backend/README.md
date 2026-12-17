# Backend — authoritative multiplayer server (Phase 2)

`npm start` (port 3001) · `npm test` (full 2-player match incl. cheating attempts) · `node src/dev-friend.js ABCD` (scripted friend)

**The server is the referee.** Browsers send *requests* (move, hide, unhide, tag, hint, lift, emote); the server decides.
- Rooms: 4-letter codes with no vowels, 2–10 players, ready-up, random Finder, host picks Day/Night.
- Movement: the browser predicts its own movement; the server rejects teleports/speed hacks, walls, flying, and moving while counting, stunned, hidden or in a lift, and corrects with a `fix`.
- Hiding: the server checks you are next to a free spot on your floor and works out where you end up (same `shared/hiding.js` as the game).
- Catching: tag reach, hide-meter exposure, proximity auto-tag and team expansion are all decided here. Last Hider = Final Survivor (45 s cap, boost); match ends when everyone is caught or time is up.
- Visibility: **hidden Hiders are never sent to other players** unless a Finder is close enough to spot them. Even a hacked client cannot see where friends hide.
- CHUPI hints: the server picks the nearest Hider within 15 m and returns a *fuzzy* sound position; cooldown (12 s) and the 3-hint limit are enforced here.
- Reconnect: a dropped player keeps their place for 25 s and rejoins with a private token.
- Safety: names must come from the friendly list (anything else is replaced), profiles are clamped, 6 preset emotes only (rate-limited), per-player Block, Report (logged to the server console), join-code guessing is rate-limited, 60 msgs/s flood limit, no accounts, nothing stored on disk.

Grown-ups & CHUPI director (`src/npcsim.js`): the watchmen, guard, maintenance man, Das Aunty, mothers and the car owner run on the server, so every player sees the same ones. They spot kids with vision cones and hearing, scold, stun and force a hidden kid out, but never catch anyone. The server also schedules the random events (patrol, terrace check, dog, rain, lift stops, mother calls, car owner...), the "nobody caught" surprise, the Sneaky Breeze for big Finder teams and the hide-too-long clues. Only the scolded player is told "SPOTTED YOU!"; the mother's question goes only to the kid she calls. `npm run test:npc` checks all this without a network.
Not online yet: CHUPI *tips* are still computed on your device from what you can see.
