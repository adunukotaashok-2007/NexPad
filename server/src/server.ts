import express, { Request, Response } from 'express';
import http from 'http';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { connectDatabase } from './config/database';
import { UserModel, CustomGameModel, ReportModel } from './models/PlatformModels';
import {
  OFFICIAL_GAMES_CATALOG,
  BILINGUAL_QUIZ_BANK,
  sanitizeChatMessage,
  verifyAntiCheatInput,
  computeAIBotAction,
} from './services/moderationAndAI';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'nexpad_arena_free_gaming_secret_2025';
const PORT = process.env.PORT || 4000;

// ============================================================================
// IN-MEMORY REAL-TIME ROOM & MULTIPLAYER STATE ENGINE (Supports 2–8 Players)
// ============================================================================
export interface RoomPlayer {
  playerId: string;
  socketId: string;
  username: string;
  displayName: string;
  avatar: string;
  color: string;
  isAI: boolean;
  isConnected: boolean;
  isSpectator: boolean;
  reconnectionToken: string;
  score: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  selectedAnswer: number | null;
  lastAction: string;
}

export interface GameRoom {
  roomCode: string; // 6-digit PIN
  roomName: string;
  hostSocketId: string;
  hostUsername: string;
  password?: string; // Optional private PIN/password
  mode: 'local' | 'online';
  maxPlayers: number; // 2 to 8
  autoStart: boolean;
  theme: 'cyber-neon' | 'arcade-sunset' | 'galaxy-void' | 'stadium-green';
  selectedGameId: string;
  status: 'lobby' | 'playing' | 'finished';
  players: RoomPlayer[];
  votes: Record<string, string>; // playerId -> gameId
  chatMessages: Array<{
    id: string;
    sender: string;
    avatar: string;
    text: string;
    timestamp: string;
  }>;
  gameState: {
    timer: number;
    crystalX: number;
    crystalY: number;
    quizIndex: number;
    currentQuiz: any;
    projectiles: Array<{ id: string; ownerId: string; x: number; y: number; vx: number; vy: number; color: string }>;
    winnerName?: string;
  };
}

const rooms = new Map<string, GameRoom>();
const PLAYER_COLORS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];
const AI_AVATARS = ['🤖', '👾', '🦾', '🛸', '⚡', '🔥'];

const generateRoomPIN = (): string => {
  let pin = '';
  do {
    pin = Math.floor(100000 + Math.random() * 900000).toString();
  } while (rooms.has(pin));
  return pin;
};

// ============================================================================
// REST API ENDPOINTS (Auth, Profiles, Games, Leaderboards, Custom Games, Safety)
// ============================================================================

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    platform: 'NexPad Arena',
    monetization: '100% Free Forever - No Ads, No Microtransactions',
    activeRooms: rooms.size,
  });
});

// 1. Get Full Game Catalog + Custom Community Games + Active Public Rooms
app.get('/api/catalog', async (_req: Request, res: Response) => {
  const customGames = await CustomGameModel.find().sort({ createdAt: -1 }).limit(20);
  const publicRooms = Array.from(rooms.values())
    .filter((r) => !r.password)
    .map((r) => ({
      roomCode: r.roomCode,
      roomName: r.roomName,
      hostUsername: r.hostUsername,
      selectedGameId: r.selectedGameId,
      playerCount: r.players.filter((p) => !p.isSpectator).length,
      maxPlayers: r.maxPlayers,
      mode: r.mode,
      status: r.status,
      theme: r.theme,
    }));

  res.json({
    success: true,
    officialGames: OFFICIAL_GAMES_CATALOG,
    customGames,
    publicRooms,
  });
});

// 2. Guest Play Login (Zero Registration Required)
app.post('/api/auth/guest', async (req: Request, res: Response) => {
  try {
    const { displayName, avatar, language } = req.body;
    const cleanName = (displayName || `Player_${Math.floor(100 + Math.random() * 900)}`).trim();
    const username = `guest_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;

    const user = await UserModel.create({
      username,
      displayName: cleanName,
      isGuest: true,
      avatar: avatar || '🎮',
      language: language === 'te' ? 'te' : 'en',
      xp: 100,
      level: 1,
    });

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, token, user });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. Account Registration & Login (Saves XP, Achievements, Controller Config)
app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { username, displayName, password, avatar, language } = req.body;
    if (!username || !password) {
      res.status(400).json({ success: false, message: 'Username and password required' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = await UserModel.findOne({ username: cleanUsername });
    if (existing) {
      res.status(400).json({ success: false, message: 'Username already exists. Try logging in!' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await UserModel.create({
      username: cleanUsername,
      displayName: (displayName || cleanUsername).trim(),
      passwordHash,
      isGuest: false,
      avatar: avatar || '🚀',
      language: language === 'te' ? 'te' : 'en',
      xp: 250,
      level: 1,
      achievements: ['Welcome to NexPad Arena!', 'Registered Champion'],
    });

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ success: true, token, user });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    const cleanUsername = (username || '').trim().toLowerCase();
    const user = await UserModel.findOne({ username: cleanUsername });

    if (!user || !user.passwordHash) {
      res.status(400).json({ success: false, message: 'Invalid username or password' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(400).json({ success: false, message: 'Invalid username or password' });
      return;
    }

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ success: true, token, user });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. Update Controller Layout / Profile / Privacy Settings
app.put('/api/users/settings', async (req: Request, res: Response) => {
  try {
    const { username, controllerConfig, privacy, language, avatar, displayName } = req.body;
    const user = await UserModel.findOneAndUpdate(
      { username },
      {
        ...(controllerConfig && { controllerConfig }),
        ...(privacy && { privacy }),
        ...(language && { language }),
        ...(avatar && { avatar }),
        ...(displayName && { displayName }),
      },
      { new: true }
    );
    res.json({ success: true, user });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. Global Leaderboard & Online Friends
app.get('/api/leaderboard', async (_req: Request, res: Response) => {
  const leaders = await UserModel.find({ 'privacy.publicProfile': true })
    .select('username displayName avatar xp level wins gamesPlayed achievements')
    .sort({ xp: -1, wins: -1 })
    .limit(25);
  res.json({ success: true, leaders });
});

// 6. Create Custom Game Mode
app.post('/api/custom-games', async (req: Request, res: Response) => {
  try {
    const { title, creator, category, description, controllerType, questions } = req.body;
    const customGame = await CustomGameModel.create({
      title,
      creator: creator || 'Community Creator',
      category: category || 'Quiz & Trivia',
      description,
      controllerType: controllerType || 'quiz',
      questions: questions || [],
    });
    res.json({ success: true, customGame });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 7. Report & Block Player Endpoint
app.post('/api/safety/report', async (req: Request, res: Response) => {
  try {
    const { reporterUsername, reportedUsername, roomCode, reason } = req.body;
    await ReportModel.create({ reporterUsername, reportedUsername, roomCode, reason });
    if (reporterUsername && reportedUsername) {
      await UserModel.findOneAndUpdate(
        { username: reporterUsername },
        { $addToSet: { blockedUsers: reportedUsername } }
      );
    }
    res.json({ success: true, message: 'Report submitted and player blocked.' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// REAL-TIME SOCKET.IO ENGINE (TV Screen + Smartphone Controllers + AI + Chat)
// ============================================================================

io.on('connection', (socket: Socket) => {
  // 1. Host Creates a Room (From PC or Smart TV)
  socket.on('host:create_room', (payload, callback) => {
    const roomCode = generateRoomPIN();
    const selectedGameId = payload?.selectedGameId || 'nitro-drift-arena';

    const newRoom: GameRoom = {
      roomCode,
      roomName: (payload?.roomName || 'NexPad Party Room').trim(),
      hostSocketId: socket.id,
      hostUsername: payload?.hostUsername || 'TV_Host',
      password: payload?.password ? payload.password.trim() : undefined,
      mode: payload?.mode === 'local' ? 'local' : 'online',
      maxPlayers: Math.min(8, Math.max(2, Number(payload?.maxPlayers) || 8)),
      autoStart: Boolean(payload?.autoStart),
      theme: payload?.theme || 'cyber-neon',
      selectedGameId,
      status: 'lobby',
      players: [],
      votes: {},
      chatMessages: [],
      gameState: {
        timer: 60,
        crystalX: 400,
        crystalY: 240,
        quizIndex: 0,
        currentQuiz: BILINGUAL_QUIZ_BANK[0],
        projectiles: [],
      },
    };

    rooms.set(roomCode, newRoom);
    socket.join(roomCode);

    if (callback) callback({ success: true, room: newRoom });
  });

  // 2. Smartphone Joins Room as Wireless Controller (or Rejoins after Disconnect, or Spectator)
  socket.on('controller:join_room', (payload, callback) => {
    const roomCode = (payload?.roomCode || '').toString().trim();
    const room = rooms.get(roomCode);

    if (!room) {
      if (callback) callback({ success: false, message: 'Room PIN not found. Check the TV screen!' });
      return;
    }

    if (room.password && room.password !== payload?.password) {
      if (callback) callback({ success: false, message: 'Incorrect private room password/PIN.' });
      return;
    }

    // Check if player is reconnecting after internet drop
    const existingPlayer = room.players.find(
      (p) =>
        (payload?.reconnectionToken && p.reconnectionToken === payload.reconnectionToken) ||
        (payload?.username && p.username === payload.username)
    );

    if (existingPlayer) {
      existingPlayer.socketId = socket.id;
      existingPlayer.isConnected = true;
      socket.join(roomCode);
      io.to(roomCode).emit('room:updated', room);
      const gameInfo =
        OFFICIAL_GAMES_CATALOG.find((g) => g.id === room.selectedGameId) || OFFICIAL_GAMES_CATALOG[0];
      if (callback) {
        callback({
          success: true,
          reconnected: true,
          player: existingPlayer,
          room,
          controllerLayout: gameInfo.controllerLayout,
        });
      }
      return;
    }

    const activePlayers = room.players.filter((p) => !p.isSpectator);
    const joinAsSpectator = Boolean(payload?.asSpectator) || activePlayers.length >= room.maxPlayers;

    const playerIndex = room.players.length;
    const reconnectionToken = `recon_${roomCode}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const newPlayer: RoomPlayer = {
      playerId: `p_${Date.now()}_${playerIndex}`,
      socketId: socket.id,
      username: payload?.username || `player_${playerIndex + 1}`,
      displayName: (payload?.displayName || `Player ${playerIndex + 1}`).slice(0, 18),
      avatar: payload?.avatar || '🎮',
      color: PLAYER_COLORS[playerIndex % PLAYER_COLORS.length],
      isAI: false,
      isConnected: true,
      isSpectator: joinAsSpectator,
      reconnectionToken,
      score: 0,
      x: 120 + (playerIndex % 4) * 160,
      y: 120 + Math.floor(playerIndex / 4) * 200,
      vx: 0,
      vy: 0,
      angle: 0,
      selectedAnswer: null,
      lastAction: 'Ready',
    };

    room.players.push(newPlayer);
    socket.join(roomCode);

    const gameInfo =
      OFFICIAL_GAMES_CATALOG.find((g) => g.id === room.selectedGameId) || OFFICIAL_GAMES_CATALOG[0];

    io.to(roomCode).emit('room:updated', room);

    // Auto-start if enabled and minimum 2 players have joined
    const currentActiveCount = room.players.filter((p) => !p.isSpectator).length;
    if (room.autoStart && room.status === 'lobby' && currentActiveCount >= 2) {
      room.status = 'playing';
      room.gameState.timer = 60;
      io.to(roomCode).emit('game:started', {
        room,
        controllerLayout: gameInfo.controllerLayout,
      });
    }

    if (callback) {
      callback({
        success: true,
        player: newPlayer,
        room,
        controllerLayout: gameInfo.controllerLayout,
      });
    }
  });

  // 3. Add AI Opponent (When Friends Are Unavailable)
  socket.on('host:add_ai', ({ roomCode }, callback) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const activePlayers = room.players.filter((p) => !p.isSpectator);
    if (activePlayers.length >= room.maxPlayers) {
      if (callback) callback({ success: false, message: 'Room is already full (Max 8 players)' });
      return;
    }

    const botIndex = room.players.filter((p) => p.isAI).length + 1;
    const idx = room.players.length;
    const aiPlayer: RoomPlayer = {
      playerId: `ai_${Date.now()}_${botIndex}`,
      socketId: 'ai_bot',
      username: `ai_bot_${botIndex}`,
      displayName: `NexBot #${botIndex} (AI)`,
      avatar: AI_AVATARS[botIndex % AI_AVATARS.length],
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
      isAI: true,
      isConnected: true,
      isSpectator: false,
      reconnectionToken: '',
      score: 0,
      x: 150 + (idx % 4) * 140,
      y: 160 + Math.floor(idx / 4) * 160,
      vx: 0,
      vy: 0,
      angle: 0,
      selectedAnswer: null,
      lastAction: 'AI Ready',
    };

    room.players.push(aiPlayer);
    io.to(roomCode).emit('room:updated', room);
    if (callback) callback({ success: true, room });
  });

  // 4. Host Kick / Remove Player (Security & Moderation)
  socket.on('host:kick_player', ({ roomCode, playerId }) => {
    const room = rooms.get(roomCode);
    if (!room || room.hostSocketId !== socket.id) return;

    const target = room.players.find((p) => p.playerId === playerId);
    room.players = room.players.filter((p) => p.playerId !== playerId);

    if (target && !target.isAI) {
      io.to(target.socketId).emit('controller:kicked', {
        message: 'You were removed from the room by the host.',
      });
    }
    io.to(roomCode).emit('room:updated', room);
  });

  // 5. Change Game / Vote for Next Game (Automatically Switches Smartphone Controller Layout)
  socket.on('room:select_game', ({ roomCode, gameId, playerId }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    if (playerId) {
      room.votes[playerId] = gameId;
    }

    // Host selection or majority vote updates active game
    room.selectedGameId = gameId;
    const gameInfo =
      OFFICIAL_GAMES_CATALOG.find((g) => g.id === gameId) || OFFICIAL_GAMES_CATALOG[0];

    io.to(roomCode).emit('room:game_changed', {
      selectedGameId: gameId,
      controllerLayout: gameInfo.controllerLayout,
      votes: room.votes,
      room,
    });
  });

  // 6. Start Match
  socket.on('host:start_game', ({ roomCode }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    room.status = 'playing';
    room.gameState.timer = 60;
    room.gameState.quizIndex = 0;
    room.gameState.currentQuiz = BILINGUAL_QUIZ_BANK[0];
    room.players.forEach((p) => {
      p.score = 0;
      p.selectedAnswer = null;
    });

    const gameInfo =
      OFFICIAL_GAMES_CATALOG.find((g) => g.id === room.selectedGameId) || OFFICIAL_GAMES_CATALOG[0];

    io.to(roomCode).emit('game:started', {
      room,
      controllerLayout: gameInfo.controllerLayout,
    });
  });

  // 7. Receive Smartphone Controller Input (Joystick, D-Pad, ABXY Buttons, Tilt Motion, Quiz Buzzer)
  socket.on('controller:input', (payload) => {
    const { roomCode, playerId, type, dx, dy, button, tiltX, tiltY, answerIndex } = payload || {};
    const room = rooms.get(roomCode);
    if (!room || room.status !== 'playing') return;

    const check = verifyAntiCheatInput(playerId || socket.id);
    if (!check.allowed) {
      if (check.suspicious) {
        socket.emit('security:warning', { message: 'Anti-Cheat: Unusual input speed detected!' });
      }
      return;
    }

    const player = room.players.find((p) => p.playerId === playerId && !p.isSpectator);
    if (!player) return;

    const speed = 7;

    if (type === 'joystick' || type === 'dpad') {
      player.vx = Number(dx || 0) * speed;
      player.vy = Number(dy || 0) * speed;
      player.x = Math.max(35, Math.min(765, player.x + player.vx));
      player.y = Math.max(35, Math.min(445, player.y + player.vy));
      if (dx || dy) player.angle = Math.atan2(Number(dy), Number(dx));
      player.lastAction = 'Moving';
    } else if (type === 'tilt') {
      player.vx = Math.max(-8, Math.min(8, Number(tiltX || 0) * 1.6));
      player.vy = Math.max(-8, Math.min(8, Number(tiltY || 0) * 1.6));
      player.x = Math.max(35, Math.min(765, player.x + player.vx));
      player.y = Math.max(35, Math.min(445, player.y + player.vy));
      player.lastAction = 'Tilt Steering';
    } else if (type === 'button') {
      player.lastAction = `Pressed ${button}`;
      // Boost / Dash / Shoot / Swing Action
      if (button === 'A' || button === 'BOOST' || button === 'SWING') {
        player.x = Math.max(35, Math.min(765, player.x + Math.cos(player.angle) * 28));
        player.y = Math.max(35, Math.min(445, player.y + Math.sin(player.angle) * 28));
        if (room.selectedGameId === 'super-sixes-cricket-football') {
          const runs = [1, 2, 4, 6][Math.floor(Math.random() * 4)];
          player.score += runs;
          player.lastAction = runs === 6 ? 'SIXER! +6' : `+${runs} Runs`;
        }
      } else if (button === 'B' || button === 'FIRE') {
        room.gameState.projectiles.push({
          id: `proj_${Date.now()}_${Math.random()}`,
          ownerId: player.playerId,
          x: player.x,
          y: player.y,
          vx: Math.cos(player.angle) * 12,
          vy: Math.sin(player.angle) * 12,
          color: player.color,
        });
      }
    } else if (type === 'quiz_answer' && typeof answerIndex === 'number') {
      if (player.selectedAnswer === null) {
        player.selectedAnswer = answerIndex;
        const correct = room.gameState.currentQuiz?.correctIndex === answerIndex;
        if (correct) {
          player.score += 100;
          player.lastAction = '✅ Correct! +100';
        } else {
          player.lastAction = '❌ Locked In';
        }
      }
    }
  });

  // 8. Live Text Chat & Voice Status Signaling (With Moderation Filter)
  socket.on('room:chat', ({ roomCode, sender, avatar, text }) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    const { cleanText } = sanitizeChatMessage(text);
    if (!cleanText) return;

    const msg = {
      id: `msg_${Date.now()}`,
      sender: sender || 'Player',
      avatar: avatar || '💬',
      text: cleanText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    room.chatMessages.push(msg);
    if (room.chatMessages.length > 40) room.chatMessages.shift();

    io.to(roomCode).emit('room:chat_message', msg);
  });

  // 9. Handle Disconnection (Preserves Slot for Seamless Rejoin)
  socket.on('disconnect', () => {
    rooms.forEach((room, roomCode) => {
      const player = room.players.find((p) => p.socketId === socket.id);
      if (player) {
        player.isConnected = false;
        player.lastAction = 'Disconnected (Can Rejoin)';
        io.to(roomCode).emit('room:updated', room);
      }
    });
  });
});

// ============================================================================
// 20Hz REAL-TIME GAME PHYSICS, CRYSTAL COLLECTION, QUIZ & AI BOT LOOP
// ============================================================================
let tickCount = 0;
setInterval(() => {
  tickCount += 1;

  rooms.forEach((room, roomCode) => {
    if (room.status !== 'playing') return;

    // 1. Update AI Bots & Crystal / Objective Collisions
    room.players.forEach((player) => {
      if (player.isSpectator) return;

      if (player.isAI) {
        computeAIBotAction(player, room.selectedGameId, room.gameState);
        if (room.selectedGameId === 'mega-mind-trivia' && player.selectedAnswer === null && Math.random() < 0.05) {
          const botChoice = Math.random() < 0.7 ? room.gameState.currentQuiz.correctIndex : Math.floor(Math.random() * 4);
          player.selectedAnswer = botChoice;
          if (botChoice === room.gameState.currentQuiz.correctIndex) player.score += 100;
        }
        if (room.selectedGameId === 'super-sixes-cricket-football' && Math.random() < 0.04) {
          player.score += [1, 4, 6][Math.floor(Math.random() * 3)];
        }
      }

      // Check collision with objective crystal / checkpoint
      const distToCrystal = Math.hypot(player.x - room.gameState.crystalX, player.y - room.gameState.crystalY);
      if (distToCrystal < 38) {
        player.score += 25;
        player.lastAction = '⭐ +25 Pts!';
        room.gameState.crystalX = 80 + Math.floor(Math.random() * 640);
        room.gameState.crystalY = 70 + Math.floor(Math.random() * 340);
      }
    });

    // 2. Update Projectiles (Shooting & Battle Games)
    room.gameState.projectiles.forEach((proj) => {
      proj.x += proj.vx;
      proj.y += proj.vy;
      room.players.forEach((target) => {
        if (target.playerId !== proj.ownerId && !target.isSpectator) {
          if (Math.hypot(target.x - proj.x, target.y - proj.y) < 28) {
            const shooter = room.players.find((p) => p.playerId === proj.ownerId);
            if (shooter) shooter.score += 30;
            target.x = 80 + Math.random() * 640;
            target.y = 80 + Math.random() * 320;
            proj.x = -999;
          }
        }
      });
    });
    room.gameState.projectiles = room.gameState.projectiles.filter(
      (p) => p.x > 0 && p.x < 800 && p.y > 0 && p.y < 480
    );

    // 3. Decrement Match Timer Every 1 Second (20 ticks)
    if (tickCount % 20 === 0) {
      room.gameState.timer -= 1;

      // Rotate Quiz Question every 12 seconds in Trivia Mode
      if (room.selectedGameId === 'mega-mind-trivia' && room.gameState.timer % 12 === 0 && room.gameState.timer > 0) {
        room.gameState.quizIndex = (room.gameState.quizIndex + 1) % BILINGUAL_QUIZ_BANK.length;
        room.gameState.currentQuiz = BILINGUAL_QUIZ_BANK[room.gameState.quizIndex];
        room.players.forEach((p) => {
          p.selectedAnswer = null;
        });
      }

      // Match Finished -> Award XP, Levels & Achievements
      if (room.gameState.timer <= 0) {
        room.status = 'finished';
        const sorted = [...room.players].filter((p) => !p.isSpectator).sort((a, b) => b.score - a.score);
        room.gameState.winnerName = sorted[0]?.displayName || 'Everyone';

        // Persist XP & Wins to Database for Registered/Guest Users
        sorted.forEach(async (p, idx) => {
          if (!p.isAI) {
            const xpGain = idx === 0 ? 150 : 60;
            await UserModel.findOneAndUpdate(
              { username: p.username },
              {
                $inc: { xp: xpGain, gamesPlayed: 1, wins: idx === 0 ? 1 : 0 },
                $addToSet: {
                  achievements: idx === 0 ? '🏆 Arena Champion' : '🎮 Multiplayer Contender',
                },
              }
            ).catch(() => {});
          }
        });
      }
    }

    // Broadcast live state to TV Screen & Smartphone Controllers
    io.to(roomCode).emit('game:state', {
      status: room.status,
      selectedGameId: room.selectedGameId,
      players: room.players,
      gameState: room.gameState,
    });
  });
}, 50);

// ============================================================================
// START SERVER
// ============================================================================
connectDatabase().then(() => {
  server.listen(PORT, () => {
    console.log('\n============================================================');
    console.log(`🚀 NEXPAD ARENA BACKEND RUNNING AT: http://localhost:${PORT}`);
    console.log('🎮 100% Free Multiplayer TV + Smartphone Controller Engine');
    console.log('🌐 Languages Supported: English & Telugu (తెలుగు)');
    console.log('============================================================\n');
  });
});
