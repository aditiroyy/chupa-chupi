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
};
