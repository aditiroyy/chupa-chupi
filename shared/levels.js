// The three levels. They are all about how strong the FINDER is:
//   easy   = the Finder struggles (it is easy to hide)
//   normal = fair, 50-50
//   hard   = the Finder has the advantage (finding kids is easy)
// Pure data, so the game and the server can both use it.
export const LEVELS = {
  easy:   { id: 'easy',   name: 'Easy',         emoji: '😊', blurb: 'The Finder is slow and sleepy. Hiding is easy!',          hints: 2, reach: 0.85, speed: 0.86, vis: 0.72, check: 0.5,  hear: 0.55, react: 0.4,  strat: 0.3 },
  normal: { id: 'normal', name: 'Intermediate', emoji: '⚖️', blurb: 'Fair play: 50-50 for Finders and Hiders.',                 hints: 3, reach: 1.0,  speed: 1.0,  vis: 1.0,  check: 0.85, hear: 0.9,  react: 0.75, strat: 0.7 },
  hard:   { id: 'hard',   name: 'Difficult',    emoji: '😎', blurb: 'The Finder is fast and sharp-eyed. Finding kids is easy!', hints: 4, reach: 1.3,  speed: 1.12, vis: 1.3,  check: 1.0,  hear: 1.3,  react: 1.0,  strat: 1.0 },
};
export const LEVEL_KEYS = Object.keys(LEVELS);
