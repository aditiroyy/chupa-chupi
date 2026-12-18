// All voice lines are original, playful and child-friendly (Indian English + a little Hindi).

export const KID_NAMES = {
  adjectives: ['Happy', 'Sunny', 'Speedy', 'Giggly', 'Brave', 'Jolly', 'Tiny', 'Zippy', 'Bouncy', 'Cheeky', 'Lucky', 'Sneaky'],
  animals: ['Panda', 'Tiger', 'Mango', 'Peacock', 'Monkey', 'Parrot', 'Bunny', 'Elephant', 'Kitten', 'Laddoo', 'Jalebi', 'Cricket'],
};

export const BOT_NAMES = ['Aarav', 'Diya', 'Kabir', 'Meera', 'Rohan', 'Anaya', 'Vihaan', 'Ishita', 'Arjun', 'Tara', 'Reyansh', 'Myra'];

export const NPCS = {
  raju: { name: 'Raju Bhaiya', role: 'Watchman', personality: 'strict', pitch: 0.7, rate: 0.95, color: '#3b4a6b',
    vision: 11, hearing: 12,
    spot: ['ARRE! Where are you going?', 'You cannot play here!', 'HEY! Stop hiding behind the cars!', 'How many times have I told you not to come here?', 'Go and play in the garden, baccha!', 'Your parents will complain if I catch you here!'],
    terrace: ['HEY! Who told you to come up here?', 'GET DOWN! This is not a play area!', 'The terrace is restricted!'],
    lift: ["The lift is not working! Don't go near it!", 'Stay away! Maintenance is going on!'],
    basement: ['Who allowed you to come into the parking?', 'Arre, this is a parking area!'],
    investigate: ['Hmm? Who is there?', 'Koi hai? I heard something...', 'What was that sound?'],
    idle: ['*whistles a tune*', 'Evening check, all okay...'],
  },
  shyam: { name: 'Shyam Uncle', role: 'Security Guard', personality: 'friendly', pitch: 0.85, rate: 1.0, color: '#4b6a3b',
    vision: 9, hearing: 10,
    spot: ['Arre baccha, play in the garden, okay?', 'Careful, careful! This is not for playing, beta.', 'Hello hello! Not here, please!'],
    terrace: ['Beta, come down from there, please!'],
    lift: ["Beta, the lift is off. Don't go near!"],
    basement: ['Beta, parking is not for playing!'],
    investigate: ['Who is there? Come out, I won\'t scold... much!'],
    idle: ['*sips chai*', 'Namaste, namaste!'],
  },
  mohan: { name: 'Mohan Bhaiya', role: 'Maintenance', personality: 'busy', pitch: 0.9, rate: 1.0, color: '#d98a1f',
    vision: 6, hearing: 7,
    spot: ['STAY AWAY! Maintenance is going on!', 'Why are you playing around here?', "The lift is not working! Don't go near it!"],
    investigate: ['Hmm? Did something fall?'], idle: ['*tap tap tap*'],
  },
  gupta: { name: 'Gupta Uncle', role: 'Car Owner', personality: 'irritable', pitch: 0.75, rate: 0.95, color: '#7a3b3b',
    vision: 9, hearing: 9,
    spot: ['HEY! Who is hiding behind my car?', "Please don't touch my car!", 'Go play somewhere else!', "Be careful! You'll scratch it!"],
    investigate: ['Did something touch my car?!', 'Who is there? Come out!'],
    idle: ['*checks the car shine*'],
  },
  das: { name: 'Das Aunty', role: 'Resident', personality: 'chatty', pitch: 1.25, rate: 1.0, color: '#b0387a',
    vision: 7, hearing: 9,
    spot: ['Arre! You nearly stepped on my plants!', 'So much noise! Play quietly, no?'],
    complain: ['Uff, these children, so much noise!', 'Who is running around like a horse?'],
    investigate: ['Kaun hai wahan?'], idle: ['*waters the plants*'],
  },
  sharma: { name: 'Sharma Aunty', role: 'Mother', personality: 'strict', pitch: 1.3, rate: 1.05, color: '#a0235f' ,
    call: ['ARRE! Kitni der se bahar ho?', 'Come home right now!', 'Your dinner is getting cold!', 'How long are you going to play?', 'Stop hiding and come upstairs!', 'You said you would come home ten minutes ago!'],
  },
  iyer: { name: 'Iyer Aunty', role: 'Mother', personality: 'sweet', pitch: 1.4, rate: 1.0, color: '#2f8f83',
    call: ['Beta, come home! It is getting late!', 'Your father is waiting for you!', 'Chalo chalo, homework time soon!', 'Come and eat something, beta!'],
  },
};

// ---- grown-ups of the Warehouse and the School ----
Object.assign(NPCS, {
  bahadur: { name: 'Bahadur Bhaiya', role: 'Gate Guard', personality: 'strict', pitch: 0.72, rate: 0.95, color: '#3b4a6b', vision: 11, hearing: 12, stun: 1.6,
    spot: ['ARRE! Children are not allowed here!', 'Go back, go back! This is a working yard!', 'HEY! Come out from behind that truck!', 'Hard hats are for workers, baccha, not for hide and seek!'],
    dock: ['Trucks are coming! Get out of the loading bay!'], cabin: ['This is the guard cabin! Go away!'], lane: ['Forklift lane! Dangerous!'], investigate: ['Koi hai? Who is there?', 'I heard something near the containers...'], idle: ['*twirls his whistle*', 'All okay, all okay...'] },
  kishan: { name: 'Kishan Driver', role: 'Forklift Driver', personality: 'busy', pitch: 0.9, rate: 1.05, color: '#f2c200', vision: 8, hearing: 9, stun: 1.2,
    spot: ['Beep beep! Move, move! Forklift coming!', 'Careful, baccha! Do not stand in the lane!', 'I almost did not see you! Go play outside!'],
    lane: ['Forklift lane! Stay on the side!'], investigate: ['Hmm? Did a box fall?'], idle: ['*beep beep*', '*hums a film song*'] },
  mehta: { name: 'Mehta Sir', role: 'Supervisor', personality: 'strict', pitch: 0.8, rate: 0.95, color: '#5b4a8a', vision: 10, hearing: 10, stun: 1.8,
    spot: ['What are you children doing in my warehouse?', 'Out! Out! This is not a playground!', 'I will tell your parents! Now go home!'],
    office: ['This is the office! Out, please!'], machine: ['Stay away from the machines! Very dangerous!'], canteen: ['The canteen is for workers, not for hiding!'], investigate: ['Who is there?', 'Someone is inside the stock...'], idle: ['*checks the clipboard*', '*taps the calculator*'] },
  ramu: { name: 'Ramu Kaka', role: 'School Peon', personality: 'friendly', pitch: 0.82, rate: 1.0, color: '#7a6a3b', vision: 10, hearing: 11, stun: 1.2,
    spot: ['Arre baccha, school time is over! Go home!', 'No hiding behind the benches, beta!', 'I will ring the bell if you do not come out!', 'Come, come, out of there!'],
    corridor: ['Walk slowly in the corridor, beta!'], investigate: ['Koi hai? Who is there?', 'Something fell in the classroom...'], idle: ['*rings the hand bell*', '*sweeps the floor*'] },
  deshpande: { name: 'Deshpande Ma\'am', role: 'Teacher', personality: 'strict', pitch: 1.2, rate: 1.0, color: '#a0235f', vision: 10, hearing: 11, stun: 1.8,
    spot: ['Excuse me! Whose child is this? Come here!', 'No running in the school, young one!', 'Out of the cupboard, this instant!', 'This is not a place to play hide and seek!'],
    corridor: ['No running in the corridor! Walk!'], staff: ['Students are not allowed in the staff room!'], lab: ['The lab is dangerous! Out, please!'], investigate: ['Who is there? Come out!', 'I heard a noise in the classroom...'], idle: ['*adjusts her glasses*', '*checks the attendance register*'] },
  verma: { name: 'Verma Sir', role: 'Principal', personality: 'strict', pitch: 0.78, rate: 0.92, color: '#2a3a5c', vision: 12, hearing: 12, stun: 2.2,
    spot: ['Principal here! What is going on?', 'Come to my office, this instant!', 'This is a school, not a circus!', 'I will call your parents!'],
    principal: ['This is the principal\'s office! Out!'], corridor: ['Walk, do not run!'], investigate: ['Who is there?', 'Is somebody in my school?'], idle: ['*adjusts his tie*', '*looks at the clock*'] },
});

export const MOTHER_REPLIES = [
  { label: 'Coming, Mummy! 🏃', result: 'Mummy smiles. "Good child! After the game, okay?"' },
  { label: '5 more minutes! ⏰', result: 'Mummy sighs. "Okay... only 5 minutes!"' },
  { label: 'I am hiding! 🤫', result: 'Mummy giggles. "Okay okay, I won\'t tell anyone!"' },
];

export const COMMENTARY = {
  start: ['Hide, hide, hide! The counting has begun!', 'Chupa Chupi time! Find a cosy spot!'],
  seekStart: ['Ready or not, here comes the Finder!', 'The search begins!'],
  caught: ['{n} players have been caught!', 'The Finder team is growing!'],
  quiet: ['Someone is getting closer!', 'Shhh... do you hear footsteps?', 'The Finder is searching!'],
  two: ['Only two Hiders are left!'],
  final: ['One final survivor remains!'],
  watchman: ['The watchman is on patrol!'],
  noCatch: ['Nobody has been caught for a while... sneaky hiders!'],
};

export const EVENTS = {
  mother: { title: 'MOTHER IS LOOKING FOR YOU!', emoji: '👩' },
  carowner: { title: 'CAR OWNER ARRIVES!', emoji: '🚗' },
  patrol: { title: 'WATCHMAN PATROL!', emoji: '💂' },
  terrace: { title: 'TERRACE CHECK!', emoji: '🏢' },
  dog: { title: 'DOG BARKING!', emoji: '🐕' },
  complaint: { title: 'NEIGHBOUR COMPLAINT!', emoji: '📣' },
  rain: { title: 'RAIN MODE!', emoji: '🌧️' },
  lift: { title: 'LIFT UNDER MAINTENANCE!', emoji: '🛗' },
  distraction: { title: 'MYSTERY SOUND!', emoji: '🔔' },
  evening: { title: 'EVENING CHECK!', emoji: '🔦' },
  wind: { title: 'WINDY WEATHER!', emoji: '🌬️' },
  power: { title: 'POWER CUT!', emoji: '💡' },
  forklift: { title: 'FORKLIFT ON THE MOVE!', emoji: '🏗️' },
  delivery: { title: 'DELIVERY TRUCK ARRIVES!', emoji: '🚚' },
  shift: { title: 'TEA BREAK SIREN!', emoji: '☕' },
  bell: { title: 'SCHOOL BELL RINGS!', emoji: '🔔' },
  announce: { title: 'PRINCIPAL ANNOUNCEMENT!', emoji: '📢' },
  roll: { title: 'TEACHER ROUND!', emoji: '📋' },
};

// Errand events for the new maps. A grown-up walks somewhere, makes a sound, looks around, then goes back to the patrol.
// npc: kind (or 'all'), dest: 'patrol' | 'noise' | [x,z] | 'canteen' (map specific), sfx: sound name, say: key in the NPC's lines.
export const ERRANDS = {
  forklift: { map: 'warehouse', npc: 'kishan', dest: 'patrol', sfx: 'beep', speed: 3.0, linger: 4, say: 'lane', chupi: 'The forklift driver is zooming around the hall!' },
  delivery: { map: 'warehouse', npc: 'bahadur', dest: [0, 40], sfx: 'horn', speed: 3.0, linger: 6, say: 'dock', chupi: 'A delivery truck is at the gate!' },
  shift:    { map: 'warehouse', npc: 'all', dest: [-33, -14], sfx: 'siren', speed: 2.6, linger: 8, say: 'idle', chupi: 'Tea break! The workers walk to the canteen!' },
  bell:     { map: 'school', npc: 'ramu', dest: [0, 6], sfx: 'schoolbell', speed: 3.0, linger: 6, say: 'idle', chupi: 'The school bell is ringing!' },
  announce: { map: 'school', npc: 'verma', dest: [0, -8], sfx: 'chime', speed: 2.6, linger: 6, say: 'principal', chupi: 'The principal makes an announcement!' },
  roll:     { map: 'school', npc: 'deshpande', dest: 'patrol', sfx: 'door', speed: 2.8, linger: 5, say: 'investigate', chupi: 'A teacher is checking the classrooms!' },
};

// Hint sounds for the hiding-spot kinds of the Warehouse and the School (the base kinds are listed in room.js / npcsim.js)
export const EXTRA_CLUES = {
  crate: ['object', 'step'], pallet: ['object', 'creak'], shelf: ['object', 'rustle'], barrel: ['tap', 'object'], sacks: ['rustle', 'step'], container: ['tap', 'behindwall'], truck: ['creak', 'tap'], forklift: ['creak', 'tap'], machine: ['tap', 'object'], conveyor: ['tap', 'creak'],
  desk: ['tap', 'object', 'step'], table: ['tap', 'rustle'], cupboard: ['creak', 'rustle'], bookshelf: ['rustle', 'object'], bench: ['creak', 'step'], bike: ['object', 'tap'], bin: ['rustle', 'object'], planter: ['rustle', 'step'], goal: ['whistle', 'step'], board: ['rustle', 'step'],
  generator: ['tap', 'object'], cabin: ['behindwall', 'tap'], dustbin: ['rustle', 'object'], shed: ['creak', 'tap'], rickshaw: ['creak', 'tap'], hedge: ['rustle', 'rustle', 'step'], bricks: ['object', 'step'], meter: ['tap', 'behindwall'],
};
