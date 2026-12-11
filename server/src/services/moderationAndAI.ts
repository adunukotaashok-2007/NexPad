const BANNED_WORDS = [
  'badword',
  'hack',
  'cheat',
  'abuse',
  'idiot',
  'stupid',
  'scam',
  'spam',
];

export const sanitizeChatMessage = (text: string): { cleanText: string; flagged: boolean } => {
  if (!text) return { cleanText: '', flagged: false };
  let cleanText = text.trim().slice(0, 240);
  let flagged = false;

  for (const word of BANNED_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    if (regex.test(cleanText)) {
      flagged = true;
      cleanText = cleanText.replace(regex, '***');
    }
  }
  return { cleanText, flagged };
};

/**
 * 2. Anti-Cheat Input Rate Limiter
 * Prevents macro scripts or packet flooding from smartphone controllers
 */
const playerInputTimestamps = new Map<string, { count: number; windowStart: number; warnings: number }>();

export const verifyAntiCheatInput = (playerId: string): { allowed: boolean; suspicious: boolean } => {
  const now = Date.now();
  const record = playerInputTimestamps.get(playerId) || { count: 0, windowStart: now, warnings: 0 };

  if (now - record.windowStart > 1000) {
    record.count = 1;
    record.windowStart = now;
  } else {
    record.count += 1;
  }

  playerInputTimestamps.set(playerId, record);

  // Allow up to 45 controller packets per second (supports smooth 30Hz joystick + button presses)
  if (record.count > 45) {
    record.warnings += 1;
    return { allowed: false, suspicious: record.warnings >= 3 };
  }

  return { allowed: true, suspicious: false };
};

/**
 * 3. Built-in Catalog of 10 Game Categories (100% Free & Original)
 */
export interface GameDefinition {
  id: string;
  titleEn: string;
  titleTe: string;
  category:
    | 'Racing'
    | 'Quiz & Trivia'
    | 'Party & Funny'
    | 'Platform Originals'
    | 'Shooting & Battle'
    | 'Sports (Cricket & Football)'
    | 'Puzzle & Brain'
    | 'Board (Chess & Ludo)'
    | 'Adventure & Survival'
    | 'Multiplayer Strategy';
  minPlayers: number;
  maxPlayers: number;
  controllerLayout: 'racing-tilt' | 'quiz-buzzer' | 'joystick-abxy' | 'sports-swipe' | 'dpad-strategy';
  color: string;
  icon: string;
  featured: boolean;
  popular: boolean;
  descriptionEn: string;
  descriptionTe: string;
}

export const OFFICIAL_GAMES_CATALOG: GameDefinition[] = [
  {
    id: 'nitro-drift-arena',
    titleEn: 'Nitro Drift Arena',
    titleTe: 'నైట్రో డ్రిఫ్ట్ అరేనా (రేసింగ్)',
    category: 'Racing',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'racing-tilt',
    color: '#EF4444',
    icon: '🏎️',
    featured: true,
    popular: true,
    descriptionEn: 'Tilt your smartphone like a steering wheel or use touch pedals in 8-player neon circuit racing!',
    descriptionTe: 'మీ స్మార్ట్‌ఫోన్‌ను స్టీరింగ్ వీల్‌లా తిప్పుతూ 8-ప్లేయర్ కార్ రేసింగ్ ఆడండి!',
  },
  {
    id: 'mega-mind-trivia',
    titleEn: 'MegaMind Trivia Showdown',
    titleTe: 'మెగామైండ్ క్విజ్ షోడౌన్',
    category: 'Quiz & Trivia',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'quiz-buzzer',
    color: '#F59E0B',
    icon: '🧠',
    featured: true,
    popular: true,
    descriptionEn: 'Fast-paced bilingual quiz battles! Tap A, B, C, or D on your phone before the timer runs out.',
    descriptionTe: 'వేగవంతమైన క్విజ్ పోటీ! సమయం ముగిసేలోపు మీ ఫోన్‌లో సరైన సమాధానాన్ని నొక్కండి.',
  },
  {
    id: ' Astro-brawl-party',
    titleEn: 'Astro Bumpers Party',
    titleTe: 'ఆస్ట్రో బంపర్స్ పార్టీ గేమ్',
    category: 'Party & Funny',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'joystick-abxy',
    color: '#EC4899',
    icon: '🎉',
    featured: true,
    popular: true,
    descriptionEn: 'Hilarious physics arena! Dash and bump your friends off the floating cosmic platform.',
    descriptionTe: 'సరదా పార్టీ గేమ్! మీ స్నేహితులను వేదికపై నుండి నెట్టేసి విజేతగా నిలవండి.',
  },
  {
    id: 'nexpad-core-defender',
    titleEn: 'NexPad Core Guardians',
    titleTe: 'నెక్స్‌ప్యాడ్ కోర్ గార్డియన్స్',
    category: 'Platform Originals',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'joystick-abxy',
    color: '#6366F1',
    icon: '⚡',
    featured: true,
    popular: false,
    descriptionEn: 'Platform-exclusive co-op & competitive energy crystal heist designed for phone controllers.',
    descriptionTe: 'నెక్స్‌ప్యాడ్ ప్రత్యేక ఒరిజినల్ గేమ్! ఎనర్జీ క్రిస్టల్స్ సేకరించి గెలవండి.',
  },
  {
    id: 'cyber-tanks-battle',
    titleEn: 'Cyber Tanks Royale',
    titleTe: 'సైబర్ ట్యాంక్స్ బాటిల్',
    category: 'Shooting & Battle',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'joystick-abxy',
    color: '#10B981',
    icon: '🎯',
    featured: false,
    popular: true,
    descriptionEn: 'Steer with your virtual joystick and fire plasma shells across destructible arenas!',
    descriptionTe: 'వర్చువల్ జాయ్‌స్టిక్‌తో ట్యాంక్‌ను నడిపిస్తూ ప్రత్యర్థులపై కాల్పులు జరపండి!',
  },
  {
    id: 'super-sixes-cricket-football',
    titleEn: 'Stadium Legends: Cricket & Football',
    titleTe: 'స్టేడియం లెజెండ్స్: క్రికెట్ & ఫుట్‌బాల్',
    category: 'Sports (Cricket & Football)',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'sports-swipe',
    color: '#0EA5E9',
    icon: '🏏',
    featured: true,
    popular: true,
    descriptionEn: 'Swing your phone or tap timing buttons to hit massive sixes and score penalty goals!',
    descriptionTe: 'మీ ఫోన్‌తో భారీ సిక్సర్లు కొట్టండి మరియు ఫుట్‌బాల్ గోల్స్ సాధించండి!',
  },
  {
    id: 'hexa-logic-puzzle',
    titleEn: 'HexaMind Speed Puzzle',
    titleTe: 'హెక్సామైండ్ పజిల్ గేమ్',
    category: 'Puzzle & Brain',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'dpad-strategy',
    color: '#8B5CF6',
    icon: '🧩',
    featured: false,
    popular: false,
    descriptionEn: 'Solve pattern locks and color matrices faster than your opponents!',
    descriptionTe: 'ప్రత్యర్థుల కంటే వేగంగా పజిల్స్ పరిష్కరించండి!',
  },
  {
    id: 'royal-ludo-chess-blitz',
    titleEn: 'Royal Ludo & Chess Arena',
    titleTe: 'రాయల్ లూడో & చెస్ అరేనా',
    category: 'Board (Chess & Ludo)',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'dpad-strategy',
    color: '#D97706',
    icon: '♟️',
    featured: false,
    popular: true,
    descriptionEn: 'Roll dice and command board pieces straight from your smartphone touchscreen.',
    descriptionTe: 'మీ ఫోన్ స్క్రీన్ నుండే పాచికలు వేస్తూ లూడో మరియు చెస్ ఆడండి.',
  },
  {
    id: 'island-storm-survival',
    titleEn: 'Lava Island Survival',
    titleTe: 'లావా ఐలాండ్ సర్వైవల్',
    category: 'Adventure & Survival',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'joystick-abxy',
    color: '#F43F5E',
    icon: '🌋',
    featured: false,
    popular: false,
    descriptionEn: 'Outrun rising lava tiles, collect shields, and be the last explorer standing!',
    descriptionTe: 'లావా నుండి తప్పించుకుంటూ చివరి వరకు ప్రాణాలతో నిలవండి!',
  },
  {
    id: 'galaxy-conquest-strategy',
    titleEn: 'Starfleet Territory Wars',
    titleTe: 'స్టార్‌ఫ్లీట్ స్ట్రాటజీ వార్స్',
    category: 'Multiplayer Strategy',
    minPlayers: 2,
    maxPlayers: 8,
    controllerLayout: 'dpad-strategy',
    color: '#14B8A6',
    icon: '🛸',
    featured: false,
    popular: false,
    descriptionEn: 'Capture star sectors, deploy defenses, and outsmart up to 8 commanders in real time.',
    descriptionTe: 'వ్యూహాత్మకంగా నక్షత్ర మండలాలను కైవసం చేసుకుని విజయం సాధించండి.',
  },
];

/**
 * 4. Bilingual Trivia Questions (English & Telugu) for Quiz Game Engine
 */
export const BILINGUAL_QUIZ_BANK = [
  {
    questionEn: 'Which planet is known as the Red Planet?',
    questionTe: 'ఏ గ్రహాన్ని "అరుణ గ్రహం" (Red Planet) అని పిలుస్తారు?',
    optionsEn: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
    optionsTe: ['శుక్రుడు', 'అంగారకుడు (Mars)', 'బృహస్పతి', 'శని'],
    correctIndex: 1,
  },
  {
    questionEn: 'How many players are on a standard cricket team on the field?',
    questionTe: 'క్రికెట్ జట్టులో మైదానంలో ఎంతమంది ఆటగాళ్లు ఉంటారు?',
    optionsEn: ['9 Players', '10 Players', '11 Players', '12 Players'],
    optionsTe: ['9 మంది', '10 మంది', '11 మంది', '12 మంది'],
    correctIndex: 2,
  },
  {
    questionEn: 'Which technology turns your smartphone into a controller in NexPad Arena?',
    questionTe: 'నెక్స్‌ప్యాడ్ అరేనాలో మీ ఫోన్‌ను కంట్రోలర్‌గా మార్చే టెక్నాలజీ ఏది?',
    optionsEn: ['Bluetooth Cable', 'Real-Time WebSockets', 'Infrared', 'Floppy Disk'],
    optionsTe: ['బ్లూటూత్ కేబుల్', 'రియల్-టైమ్ వెబ్‌సాకెట్స్', 'ఇన్‌ఫ్రారెడ్', 'ఫ్లాపీ డిస్క్'],
    correctIndex: 1,
  },
  {
    questionEn: 'What is the capital city of Telangana and Andhra Pradesh heritage region famous for Charminar?',
    questionTe: 'చార్మినార్‌కు ప్రసిద్ధి చెందిన చారిత్రక నగరం ఏది?',
    optionsEn: ['Mumbai', 'Hyderabad', 'Chennai', 'Bengaluru'],
    optionsTe: ['ముంబై', 'హైదరాబాద్', 'చెన్నై', 'బెంగళూరు'],
    correctIndex: 1,
  },
  {
    questionEn: 'In Chess, which piece can move in an "L" shape?',
    questionTe: 'చెస్ (చదరంగం) ఆటలో "L" ఆకారంలో కదిలే పావు ఏది?',
    optionsEn: ['Bishop', 'Rook', 'Knight (Horse)', 'Queen'],
    optionsTe: ['శకటు', 'ఏనుగు', 'గుర్రం (Knight)', 'మంత్రి'],
    correctIndex: 2,
  },
];

/**
 * 5. AI Bot Decision Generator (When Friends Are Unavailable)
 */
export const computeAIBotAction = (bot: any, gameId: string, gameState: any) => {
  // Racing / Action / Tank / Survival Arena Bot Movement
  if (
    gameId === 'nitro-drift-arena' ||
    gameId === 'cyber-tanks-battle' ||
    gameId === ' Astro-brawl-party' ||
    gameId === 'nexpad-core-defender' ||
    gameId === 'island-storm-survival'
  ) {
    const targetX = gameState.crystalX || 400;
    const targetY = gameState.crystalY || 250;
    const dx = targetX - (bot.x || 400);
    const dy = targetY - (bot.y || 250);
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 4.2;

    bot.x = Math.max(40, Math.min(760, (bot.x || 200) + (dx / dist) * speed + (Math.random() - 0.5) * 3));
    bot.y = Math.max(40, Math.min(440, (bot.y || 200) + (dy / dist) * speed + (Math.random() - 0.5) * 3));
    bot.angle = Math.atan2(dy, dx);
  }
};
