import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { io, Socket } from 'socket.io-client';
import { QRCodeSVG } from 'qrcode.react';
import { TRANSLATIONS, LanguageCode, soundFX } from './utils/i18nAndAudio';
import { SmartphoneController } from './components/SmartphoneController';

const BACKEND_HOST =
  typeof window !== 'undefined'
    ? 'http://' + window.location.hostname + ':4000'
    : 'http://localhost:4000';

const socket: Socket = io(BACKEND_HOST, { autoConnect: true });

export const NexPadApp: React.FC = () => {
  const urlParams = new URLSearchParams(window.location.search);
  const pinFromUrl = urlParams.get('pin') || '';

  const [lang, setLang] = useState<LanguageCode>('en');
  const t = TRANSLATIONS[lang];
  const [screenMode, setScreenMode] = useState<'hub' | 'tv-room' | 'controller'>(
    pinFromUrl ? 'controller' : 'hub'
  );

  const [officialGames, setOfficialGames] = useState<any[]>([]);
  const [customGames, setCustomGames] = useState<any[]>([]);
  const [publicRooms, setPublicRooms] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const [currentUser, setCurrentUser] = useState<any>({
    username: 'player_one',
    displayName: 'Captain Nova',
    avatar: 'P1',
    xp: 450,
    level: 3,
    wins: 5,
    achievements: ['Welcome to NexPad Arena!', 'Arena Champion']
  });

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState<'guest' | 'login' | 'register'>('guest');
  const [authForm, setAuthForm] = useState({ username: '', displayName: '', password: '' });

  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [roomForm, setRoomForm] = useState({
    roomName: 'Super Couch Party',
    selectedGameId: 'nitro-drift-arena',
    password: '',
    maxPlayers: 8,
    mode: 'local'
  });

  const [showCustomGameModal, setShowCustomGameModal] = useState(false);
  const [newCustomGame, setNewCustomGame] = useState({
    title: '',
    category: 'Quiz & Trivia',
    description: ''
  });

  const [activeRoom, setActiveRoom] = useState<any>(null);
  const [bgmActive, setBgmActive] = useState(false);
  const [quickJoinPin, setQuickJoinPin] = useState(pinFromUrl);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const fetchCatalog = async () => {
    try {
      const catRes = await fetch(BACKEND_HOST + '/api/catalog').then((r) => r.json());
      const leadRes = await fetch(BACKEND_HOST + '/api/leaderboard').then((r) => r.json());
      if (catRes.success) {
        setOfficialGames(catRes.officialGames || []);
        setCustomGames(catRes.customGames || []);
        setPublicRooms(catRes.publicRooms || []);
      }
      if (leadRes.success) setLeaderboard(leadRes.leaders || []);
    } catch (e) {
      console.log('Backend connection waiting...', e);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  useEffect(() => {
    const onRoomUpdated = (room: any) => setActiveRoom({ ...room });
    const onGameStarted = ({ room }: any) => {
      soundFX.playScore();
      setActiveRoom({ ...room });
    };
    const onGameState = (payload: any) => {
      setActiveRoom((prev: any) => (prev ? { ...prev, ...payload } : prev));
    };
    const onChatMsg = (msg: any) => {
      setActiveRoom((prev: any) =>
        prev ? { ...prev, chatMessages: [...(prev.chatMessages || []).slice(-15), msg] } : prev
      );
    };

    socket.on('room:updated', onRoomUpdated);
    socket.on('game:started', onGameStarted);
    socket.on('room:game_changed', onGameStarted);
    socket.on('game:state', onGameState);
    socket.on('room:chat_message', onChatMsg);

    return () => {
      socket.off('room:updated', onRoomUpdated);
      socket.off('game:started', onGameStarted);
      socket.off('room:game_changed', onGameStarted);
      socket.off('game:state', onGameState);
      socket.off('room:chat_message', onChatMsg);
    };
  }, []);

  useEffect(() => {
    if (screenMode !== 'tv-room' || !activeRoom || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    const render = () => {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const cx = activeRoom.gameState?.crystalX || 400;
      const cy = activeRoom.gameState?.crystalY || 240;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();

      (activeRoom.gameState?.projectiles || []).forEach((proj: any) => {
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = proj.color || '#38bdf8';
        ctx.fill();
      });

      (activeRoom.players || [])
        .filter((p: any) => !p.isSpectator)
        .forEach((p: any) => {
          ctx.beginPath();
          ctx.arc(p.x || 200, p.y || 200, 20, 0, Math.PI * 2);
          ctx.fillStyle = p.color || '#6366f1';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.displayName + ' (' + p.score + ')', p.x || 200, (p.y || 200) - 28);
        });

      if (activeRoom.selectedGameId === 'mega-mind-trivia' && activeRoom.gameState?.currentQuiz) {
        const q = activeRoom.gameState.currentQuiz;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(20, 20, 760, 100);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(lang === 'te' ? q.questionTe : q.questionEn, 400, 50);
        const opts = lang === 'te' ? q.optionsTe : q.optionsEn;
        ['A', 'B', 'C', 'D'].forEach((letter, idx) => {
          ctx.fillStyle = '#ffffff';
          ctx.font = '13px sans-serif';
          ctx.fillText(letter + ': ' + (opts?.[idx] || ''), 120 + idx * 180, 90);
        });
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [screenMode, activeRoom, lang]);

  const handleCreateRoom = (gameId?: string) => {
    const selectedGameId = gameId || roomForm.selectedGameId;
    socket.emit(
      'host:create_room',
      { ...roomForm, selectedGameId, hostUsername: currentUser.username },
      (res: any) => {
        if (res?.success) {
          soundFX.playScore();
          setActiveRoom(res.room);
          setShowCreateRoomModal(false);
          setScreenMode('tv-room');
        }
      }
    );
  };

  const handleAuthSubmit = async () => {
    const path =
      authTab === 'guest'
        ? '/api/auth/guest'
        : authTab === 'login'
        ? '/api/auth/login'
        : '/api/auth/register';
    const res = await fetch(BACKEND_HOST + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...authForm, language: lang })
    }).then((r) => r.json());
    if (res.success && res.user) {
      setCurrentUser(res.user);
      setShowAuthModal(false);
      fetchCatalog();
    } else {
      alert(res.message || 'Auth failed');
    }
  };

  const handleCreateCustomGame = async () => {
    if (!newCustomGame.title.trim()) return;
    await fetch(BACKEND_HOST + '/api/custom-games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newCustomGame, creator: currentUser.displayName })
    });
    setShowCustomGameModal(false);
    setNewCustomGame({ title: '', category: 'Quiz & Trivia', description: '' });
    fetchCatalog();
  };

  const categories = [
    'ALL',
    'Racing',
    'Quiz & Trivia',
    'Party & Funny',
    'Platform Originals',
    'Shooting & Battle',
    'Sports (Cricket & Football)',
    'Puzzle & Brain',
    'Board (Chess & Ludo)',
    'Adventure & Survival',
    'Multiplayer Strategy'
  ];

  const filteredGames =
    selectedCategory === 'ALL'
      ? officialGames
      : officialGames.filter((g) => g.category === selectedCategory);

  const inviteUrl = activeRoom
    ? window.location.origin + '/?pin=' + activeRoom.roomCode
    : window.location.origin;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '14px 20px', background: '#0f172a', borderBottom: '1px solid #1e293b' }}>
        <div onClick={() => setScreenMode('hub')} style={{ cursor: 'pointer' }}>
          <h1 style={{ fontSize: 20 }}>NexPad Arena ({t.freeBadge})</h1>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>{t.brandSubtitle}</div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setScreenMode('hub')} style={{ background: screenMode !== 'controller' ? '#4f46e5' : '#1e293b' }}>
            {t.tvScreenMode}
          </button>
          <button className="btn" onClick={() => setScreenMode('controller')} style={{ background: screenMode === 'controller' ? '#ec4899' : '#1e293b' }}>
            {t.phoneControllerMode}
          </button>
          <select className="input" style={{ width: 'auto' }} value={lang} onChange={(e) => setLang(e.target.value as LanguageCode)}>
            <option value="en">English</option>
            <option value="te">Telugu (తెలుగు)</option>
          </select>
          <button className="btn" onClick={() => setBgmActive(soundFX.toggleBackgroundMusic())} style={{ background: bgmActive ? '#10b981' : '#1e293b' }}>
            {bgmActive ? 'Music ON' : 'Music OFF'}
          </button>
          <button className="btn" onClick={() => setShowAuthModal(true)} style={{ background: '#334155' }}>
            {currentUser.displayName} (Lv.{currentUser.level})
          </button>
        </div>
      </header>

      {screenMode === 'controller' && (
        <SmartphoneController
          socket={socket}
          lang={lang}
          initialPin={quickJoinPin || activeRoom?.roomCode || ''}
          currentUser={currentUser}
          officialGames={officialGames}
          onBackToHub={() => setScreenMode('hub')}
        />
      )}

      {screenMode === 'tv-room' && activeRoom && (
        <div style={{ padding: 20, maxWidth: 1360, margin: '0 auto', width: '100%' }}>
          <div className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            <div>
              <h2>{activeRoom.roomName} | Time: {activeRoom.gameState?.timer ?? 60}s</h2>
              <p style={{ color: '#cbd5e1', fontSize: 13 }}>{t.waitingForPlayers}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, alignItems: 'center' }}>
                <div style={{ background: '#090d16', padding: '8px 14px', borderRadius: 10, border: '2px dashed #38bdf8', fontSize: 22, fontWeight: 900, color: '#38bdf8' }}>
                  PIN: {activeRoom.roomCode}
                </div>
                <button className="btn" onClick={() => socket.emit('host:add_ai', { roomCode: activeRoom.roomCode })} style={{ background: '#3b82f6' }}>
                  {t.addAiBot}
                </button>
                <button className="btn" onClick={() => socket.emit('host:start_game', { roomCode: activeRoom.roomCode })} style={{ background: '#10b981' }}>
                  {t.startMatch}
                </button>
                <button className="btn" onClick={() => { setQuickJoinPin(activeRoom.roomCode); setScreenMode('controller'); }} style={{ background: '#ec4899' }}>
                  Open Phone Controller
                </button>
              </div>
            </div>
            <div style={{ background: '#ffffff', padding: 10, borderRadius: 12, textAlign: 'center' }}>
              <QRCodeSVG value={inviteUrl} size={96} />
              <div style={{ color: '#000000', fontSize: 10, fontWeight: 800, marginTop: 4 }}>SCAN QR</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
            <div className="card" style={{ padding: 10, background: '#090d16' }}>
              <canvas ref={canvasRef} width={800} height={480} style={{ width: '100%', height: 'auto', borderRadius: 10 }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="card">
                <h3>Players ({activeRoom.players.length}/{activeRoom.maxPlayers})</h3>
                {activeRoom.players.map((p: any) => (
                  <div key={p.playerId} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #334155' }}>
                    <span>{p.displayName} ({p.score} pts)</span>
                    <button onClick={() => socket.emit('host:kick_player', { roomCode: activeRoom.roomCode, playerId: p.playerId })} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                      Kick
                    </button>
                  </div>
                ))}
              </div>
              <div className="card">
                <h3>Live Chat</h3>
                {(activeRoom.chatMessages || []).map((m: any) => (
                  <div key={m.id} style={{ fontSize: 13, marginTop: 4 }}>
                    <strong>{m.sender}: </strong>{m.text}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {screenMode === 'hub' && (
        <main style={{ padding: 20, maxWidth: 1360, margin: '0 auto', width: '100%' }}>
          <section className="card" style={{ background: 'linear-gradient(135deg, #312e81, #4f46e5, #db2777)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, alignItems: 'center', marginBottom: 24 }}>
            <div>
              <h2 style={{ fontSize: 28 }}>Use Your Smartphone as the Game Controller!</h2>
              <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                <button className="btn" onClick={() => setShowCreateRoomModal(true)} style={{ background: '#ffffff', color: '#1e1b4b' }}>
                  + {t.createRoom}
                </button>
                <button className="btn" onClick={() => setShowCustomGameModal(true)} style={{ background: '#0f172a' }}>
                  {t.customGameCreator}
                </button>
              </div>
            </div>
            <div className="card" style={{ background: '#0f172a' }}>
              <h3 style={{ marginBottom: 8 }}>{t.joinRoom}</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  type="text"
                  placeholder="6-Digit PIN"
                  maxLength={6}
                  value={quickJoinPin}
                  onChange={(e) => setQuickJoinPin(e.target.value.replace(/\D/g, ''))}
                />
                <button className="btn" onClick={() => setScreenMode('controller')} style={{ background: '#10b981' }}>
                  JOIN
                </button>
              </div>
            </div>
          </section>

          <section style={{ marginBottom: 20 }}>
            <h3 style={{ marginBottom: 8 }}>{t.gameCategories}</h3>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8 }}>
              {categories.map((cat) => (
                <button key={cat} className="btn" onClick={() => setSelectedCategory(cat)} style={{ background: selectedCategory === cat ? '#6366f1' : '#1e293b', whiteSpace: 'nowrap', fontSize: 12 }}>
                  {cat}
                </button>
              ))}
            </div>
          </section>

          <section style={{ marginBottom: 24 }}>
            <h3 style={{ marginBottom: 12 }}>{t.featuredGames}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
              {filteredGames.map((game) => (
                <div key={game.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#38bdf8', fontWeight: 700 }}>
                      {game.category} ({game.minPlayers}-{game.maxPlayers} Players)
                    </div>
                    <h4 style={{ fontSize: 18, marginTop: 6 }}>{lang === 'te' ? gTitle(game) : game.titleEn}</h4>
                    <p style={{ fontSize: 13, color: '#94a3b8', marginTop: 6 }}>{lang === 'te' ? game.descriptionTe : game.descriptionEn}</p>
                  </div>
                  <button className="btn" onClick={() => handleCreateRoom(game.id)} style={{ marginTop: 14, background: game.color || '#6366f1' }}>
                    Play Free Now
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            <div className="card">
              <h3>{t.globalLeaderboard}</h3>
              {leaderboard.map((u: any, idx: number) => (
                <div key={u.username} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #334155' }}>
                  <span>#{idx + 1} {u.displayName}</span>
                  <span style={{ color: '#fde047' }}>{u.xp} XP</span>
                </div>
              ))}
            </div>

            <div className="card">
              <h3>{t.friendsOnline}</h3>
              {publicRooms.map((r: any) => (
                <div key={r.roomCode} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                  <span>{r.roomName} (PIN: {r.roomCode})</span>
                  <button className="btn" onClick={() => { setQuickJoinPin(r.roomCode); setScreenMode('controller'); }} style={{ background: '#ec4899', padding: '4px 10px', fontSize: 12 }}>
                    Join
                  </button>
                </div>
              ))}
              {customGames.map((cg: any) => (
                <div key={cg._id} style={{ fontSize: 13, marginTop: 6, color: '#a5b4fc' }}>
                  Custom: {cg.title} ({cg.category})
                </div>
              ))}
            </div>

            <div className="card">
              <h3>{t.playerProfile}</h3>
              <p style={{ marginTop: 6 }}><strong>{currentUser.displayName}</strong> | Lv.{currentUser.level} ({currentUser.xp} XP)</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                {(currentUser.achievements || []).map((a: string) => (
                  <span key={a} style={{ background: '#0f172a', padding: '4px 10px', borderRadius: 99, fontSize: 11 }}>{a}</span>
                ))}
              </div>
            </div>
          </div>
        </main>
      )}

      {showCreateRoomModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="card" style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3>{t.createRoom}</h3>
            <input className="input" type="text" value={roomForm.roomName} onChange={(e) => setRoomForm({ ...roomForm, roomName: e.target.value })} />
            <select className="input" value={roomForm.selectedGameId} onChange={(e) => setRoomForm({ ...roomForm, selectedGameId: e.target.value })}>
              {officialGames.map((g) => (
                <option key={g.id} value={g.id}>{g.titleEn}</option>
              ))}
            </select>
            <input className="input" type="password" placeholder="Optional Password" value={roomForm.password} onChange={(e) => setRoomForm({ ...roomForm, password: e.target.value })} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={() => handleCreateRoom()} style={{ flex: 1, background: '#6366f1' }}>Launch</button>
              <button className="btn" onClick={() => setShowCreateRoomModal(false)} style={{ background: '#334155' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {showAuthModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="card" style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['guest', 'login', 'register'] as const).map((tab) => (
                <button key={tab} className="btn" onClick={() => setAuthTab(tab)} style={{ flex: 1, background: authTab === tab ? '#ec4899' : '#0f172a' }}>
                  {tab.toUpperCase()}
                </button>
              ))}
            </div>
            {authTab !== 'guest' && (
              <input className="input" type="text" placeholder="Username" value={authForm.username} onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })} />
            )}
            {authTab !== 'login' && (
              <input className="input" type="text" placeholder="Display Name" value={authForm.displayName} onChange={(e) => setAuthForm({ ...authForm, displayName: e.target.value })} />
            )}
            {authTab !== 'guest' && (
              <input className="input" type="password" placeholder="Password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={handleAuthSubmit} style={{ flex: 1, background: '#10b981' }}>Continue</button>
              <button className="btn" onClick={() => setShowAuthModal(false)} style={{ background: '#334155' }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showCustomGameModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="card" style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3>{t.customGameCreator}</h3>
            <input className="input" type="text" placeholder="Game Title" value={newCustomGame.title} onChange={(e) => setNewCustomGame({ ...newCustomGame, title: e.target.value })} />
            <input className="input" type="text" placeholder="Description" value={newCustomGame.description} onChange={(e) => setNewCustomGame({ ...newCustomGame, description: e.target.value })} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={handleCreateCustomGame} style={{ flex: 1, background: '#10b981' }}>Publish</button>
              <button className="btn" onClick={() => setShowCustomGameModal(false)} style={{ background: '#334155' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function gTitle(game: any) {
  return game.titleTe || game.titleEn;
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<NexPadApp />);
}
