# CHUPI AI
Lives in `frontend/src/engine/chupi.js`. Today it is rule-based and reads real game state:
hint(finder) → nearest hider inside a 15 m radius → spatial sound clue from a *shifted* point (never exact);
tip(hider) → scores spots by distance from Finders, escape routes, NPC patrols, restricted-zone risk;
update() → director (events, "nobody caught" surprise, big-team fairness, hide-too-long clues, commentary).
To add an LLM later: keep these functions as the "tools", and let a model only choose *which event/line* to use
— never give it raw coordinates to speak aloud.
