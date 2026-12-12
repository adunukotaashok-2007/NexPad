import React, { useState, useEffect, useRef } from 'react';
import { Socket } from 'socket.io-client';
import { TRANSLATIONS, LanguageCode, soundFX } from '../utils/i18nAndAudio';

interface ControllerProps {
  socket: Socket;
  lang: LanguageCode;
  initialPin?: string;
  currentUser: any;
  officialGames: any[];
  onBackToHub: () => void;
}

export const SmartphoneController: React.FC<ControllerProps> = ({
  socket,
  lang,
  initialPin = '',
  currentUser,
  officialGames,
  onBackToHub
}) => {
  const t = TRANSLATIONS[lang];
  const [roomCode, setRoomCode] = useState(initialPin);
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(currentUser?.displayName || 'Player 1');
  const [connectedRoom, setConnectedRoom] = useState<any>(null);
  const [myPlayer, setMyPlayer] = useState<any>(null);
  const [layout, setLayout] = useState<string>('joystick-abxy');
  const [errorMsg, setErrorMsg] = useState('');

  const [showCustomizer, setShowCustomizer] = useState(false);
  const [joystickSide, setJoystickSide] = useState<'left' | 'right'>('left');
  const [buttonScale, setButtonScale] = useState<number>(1.0);
  const [themeColor, setThemeColor] = useState<string>('#6366F1');
  const [tiltEnabled, setTiltEnabled] = useState<boolean>(false);
  const [showVoteDrawer, setShowVoteDrawer] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [joyPos, setJoyPos] = useState({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);

  const vibrate = (ms = 30) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  };

  useEffect(() => {
    const syncRoom = (room: any) => {
      setConnectedRoom(room);
      const me = room.players?.find((p: any) => p.playerId === myPlayer?.playerId);
      if (me) setMyPlayer(me);
    };
    const syncGame = ({ room, controllerLayout }: any) => {
      if (room) setConnectedRoom(room);
      if (controllerLayout) setLayout(controllerLayout);
    };
    const syncState = (data: any) => {
      setConnectedRoom((prev: any) => (prev ? { ...prev, ...data } : prev));
      const me = data.players?.find((p: any) => p.playerId === myPlayer?.playerId);
      if (me) setMyPlayer(me);
    };
    const onKicked = ({ message }: any) => {
      setConnectedRoom(null);
      setMyPlayer(null);
      setErrorMsg(message || 'Removed by host');
    };

    socket.on('room:updated', syncRoom);
    socket.on('game:started', syncGame);
    socket.on('room:game_changed', syncGame);
    socket.on('game:state', syncState);
    socket.on('controller:kicked', onKicked);

    return () => {
      socket.off('room:updated', syncRoom);
      socket.off('game:started', syncGame);
      socket.off('room:game_changed', syncGame);
      socket.off('game:state', syncState);
      socket.off('controller:kicked', onKicked);
    };
  }, [socket, myPlayer]);

  useEffect(() => {
    if (!tiltEnabled || !connectedRoom || !myPlayer) return;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const tiltX = Math.max(-5, Math.min(5, (e.gamma || 0) / 10));
      const tiltY = Math.max(-5, Math.min(5, ((e.beta || 0) - 45) / 10));
      socket.emit('controller:input', {
        roomCode: connectedRoom.roomCode,
        playerId: myPlayer.playerId,
        type: 'tilt',
        tiltX,
        tiltY
      });
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [tiltEnabled, connectedRoom, myPlayer, socket]);

  const handleJoin = (asSpectator = false) => {
    setErrorMsg('');
    if (!roomCode.trim()) {
      setErrorMsg('Please enter the 6-digit Room PIN.');
      return;
    }
    const recon = localStorage.getItem('nexpad_recon_' + roomCode.trim());
    socket.emit(
      'controller:join_room',
      {
        roomCode: roomCode.trim(),
        password: password.trim() || undefined,
        username: currentUser?.username || 'player_' + Date.now(),
        displayName,
        avatar: currentUser?.avatar || 'P1',
        asSpectator,
        reconnectionToken: recon || undefined
      },
      (res: any) => {
        if (!res?.success) {
          setErrorMsg(res?.message || 'Could not join room');
          return;
        }
        soundFX.playScore();
        vibrate(60);
        setConnectedRoom(res.room);
        setMyPlayer(res.player);
        if (res.controllerLayout) setLayout(res.controllerLayout);
        if (res.player?.reconnectionToken) {
          localStorage.setItem('nexpad_recon_' + roomCode.trim(), res.player.reconnectionToken);
        }
      }
    );
  };

  const sendDirection = (dx: number, dy: number, type: 'joystick' | 'dpad' = 'dpad') => {
    if (!connectedRoom || !myPlayer) return;
    vibrate(15);
    socket.emit('controller:input', {
      roomCode: connectedRoom.roomCode,
      playerId: myPlayer.playerId,
      type,
      dx,
      dy
    });
  };

  const sendButton = (button: string) => {
    if (!connectedRoom || !myPlayer) return;
    soundFX.playButtonPress();
    vibrate(35);
    socket.emit('controller:input', {
      roomCode: connectedRoom.roomCode,
      playerId: myPlayer.playerId,
      type: 'button',
      button
    });
  };

  const sendQuizAnswer = (answerIndex: number) => {
    if (!connectedRoom || !myPlayer) return;
    soundFX.playButtonPress();
    vibrate(45);
    socket.emit('controller:input', {
      roomCode: connectedRoom.roomCode,
      playerId: myPlayer.playerId,
      type: 'quiz_answer',
      answerIndex
    });
  };

  const handleJoyMove = (clientX: number, clientY: number) => {
    if (!joyBaseRef.current) return;
    const rect = joyBaseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 18;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(dist, maxR);
    const nx = (dx / dist) * (clamped / maxR);
    const ny = (dy / dist) * (clamped / maxR);
    setJoyPos({ x: nx * maxR, y: ny * maxR });
    sendDirection(Number(nx.toFixed(2)), Number(ny.toFixed(2)), 'joystick');
  };

  const sendChat = () => {
    if (!chatInput.trim() || !connectedRoom) return;
    socket.emit('room:chat', {
      roomCode: connectedRoom.roomCode,
      sender: displayName,
      avatar: myPlayer?.avatar || 'P',
      text: chatInput.trim()
    });
    setChatInput('');
  };

  if (!connectedRoom || !myPlayer) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div className="card" style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ textAlign: 'center' }}>{t.phoneControllerMode}</h2>
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>{t.roomPinLabel}</p>
          <input
            className="input"
            type="text"
            placeholder="6-Digit PIN"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.replace(/\D/g, ''))}
            style={{ fontSize: 22, fontWeight: 800, textAlign: 'center', letterSpacing: 6 }}
          />
          <input
            className="input"
            type="text"
            placeholder="Your Nickname"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <input
            className="input"
            type="password"
            placeholder="Room Password (Optional)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {errorMsg && <div style={{ color: '#f87171', fontSize: 13, textAlign: 'center' }}>{errorMsg}</div>}
          <button className="btn" onClick={() => handleJoin(false)} style={{ background: '#6366f1', padding: 14 }}>
            {t.connectController}
          </button>
          <button className="btn" onClick={() => handleJoin(true)} style={{ background: '#334155' }}>
            {t.spectatorMode}
          </button>
          <button className="btn" onClick={onBackToHub} style={{ background: 'transparent', color: '#94a3b8' }}>
            Back to Main Screen
          </button>
        </div>
      </div>
    );
  }

  const currentQuiz = connectedRoom.gameState?.currentQuiz;

  return (
    <div style={{ minHeight: 'calc(100vh - 70px)', padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: 12 }}>
        <div>
          <strong>{myPlayer.displayName}</strong>
          <span style={{ marginLeft: 10, color: '#38bdf8', fontSize: 13 }}>
            PIN: {connectedRoom.roomCode} | Score: {myPlayer.score}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setTiltEnabled(!tiltEnabled)} style={{ background: tiltEnabled ? '#0284c7' : '#0f172a', fontSize: 12 }}>
            {t.tiltControlBtn}: {tiltEnabled ? 'ON' : 'OFF'}
          </button>
          <button className="btn" onClick={() => setShowVoteDrawer(!showVoteDrawer)} style={{ background: '#f59e0b', color: '#000', fontSize: 12 }}>
            {t.voteNextGame}
          </button>
          <button className="btn" onClick={() => setShowCustomizer(!showCustomizer)} style={{ background: '#6366f1', fontSize: 12 }}>
            {t.customControllerBtn}
          </button>
        </div>
      </div>

      {showCustomizer && (
        <div className="card" style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-around' }}>
          <select className="input" style={{ width: 'auto' }} value={layout} onChange={(e) => setLayout(e.target.value)}>
            <option value="joystick-abxy">Joystick + ABXY</option>
            <option value="quiz-buzzer">Quiz Buzzers (A/B/C/D)</option>
            <option value="sports-swipe">Sports Cricket/Football</option>
          </select>
          <button className="btn" onClick={() => setJoystickSide(joystickSide === 'left' ? 'right' : 'left')} style={{ background: '#4f46e5' }}>
            Side: {joystickSide.toUpperCase()}
          </button>
          <input type="range" min="0.8" max="1.2" step="0.05" value={buttonScale} onChange={(e) => setButtonScale(parseFloat(e.target.value))} />
          <input type="color" value={themeColor} onChange={(e) => setThemeColor(e.target.value)} />
        </div>
      )}

      {showVoteDrawer && (
        <div className="card" style={{ display: 'flex', gap: 8, overflowX: 'auto', marginTop: 8 }}>
          {officialGames.map((g: any) => (
            <button
              key={g.id}
              className="btn"
              onClick={() => {
                socket.emit('room:select_game', { roomCode: connectedRoom.roomCode, gameId: g.id, playerId: myPlayer.playerId });
                setShowVoteDrawer(false);
              }}
              style={{ background: '#0f172a', whiteSpace: 'nowrap', fontSize: 12 }}
            >
              {lang === 'te' ? g.titleTe : g.titleEn}
            </button>
          ))}
        </div>
      )}

      {myPlayer.isSpectator ? (
        <div style={{ textAlign: 'center', padding: 30 }}>
          <h3>Spectator Mode Active</h3>
          <p style={{ color: '#94a3b8' }}>Watch the TV screen and chat below!</p>
        </div>
      ) : layout === 'quiz-buzzer' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, margin: 'auto 0' }}>
          {(['A', 'B', 'C', 'D'] as const).map((letter, idx) => {
            const colors = ['#EF4444', '#3B82F6', '#F59E0B', '#10B981'];
            const optText = currentQuiz ? (lang === 'te' ? currentQuiz.optionsTe?.[idx] : currentQuiz.optionsEn?.[idx]) : letter;
            return (
              <button
                key={letter}
                className="btn"
                onClick={() => sendQuizAnswer(idx)}
                style={{ height: 95, background: colors[idx], fontSize: 18, border: myPlayer.selectedAnswer === idx ? '3px solid #fff' : 'none' }}
              >
                <div>{letter}</div>
                <div style={{ fontSize: 12, marginTop: 4 }}>{optText}</div>
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: joystickSide === 'left' ? 'row' : 'row-reverse', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 20, margin: 'auto 0', transform: 'scale(' + buttonScale + ')' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <div
              ref={joyBaseRef}
              onPointerMove={(e) => {
                if (e.buttons > 0 || e.pointerType === 'touch') handleJoyMove(e.clientX, e.clientY);
              }}
              onPointerUp={() => setJoyPos({ x: 0, y: 0 })}
              onPointerLeave={() => setJoyPos({ x: 0, y: 0 })}
              style={{ width: 150, height: 150, borderRadius: '50%', background: '#1e293b', border: '3px solid ' + themeColor, display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'none' }}
            >
              <div style={{ width: 60, height: 60, borderRadius: '50%', background: themeColor, transform: 'translate(' + joyPos.x + 'px, ' + joyPos.y + 'px)', pointerEvents: 'none' }} />
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn" style={{ background: '#1e293b' }} onClick={() => sendDirection(-1, 0, 'dpad')}>L</button>
              <button className="btn" style={{ background: '#1e293b' }} onClick={() => sendDirection(0, -1, 'dpad')}>U</button>
              <button className="btn" style={{ background: '#1e293b' }} onClick={() => sendDirection(0, 1, 'dpad')}>D</button>
              <button className="btn" style={{ background: '#1e293b' }} onClick={() => sendDirection(1, 0, 'dpad')}>R</button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <button className="btn" onPointerDown={() => sendButton(layout === 'sports-swipe' ? 'SWING' : 'A')} style={{ width: 80, height: 80, borderRadius: '50%', background: '#10b981', fontSize: 16 }}>
              {layout === 'sports-swipe' ? 'SIX' : 'A'}
            </button>
            <button className="btn" onPointerDown={() => sendButton('B')} style={{ width: 80, height: 80, borderRadius: '50%', background: '#ef4444', fontSize: 16 }}>
              B / FIRE
            </button>
            <button className="btn" onPointerDown={() => sendButton('X')} style={{ width: 80, height: 80, borderRadius: '50%', background: '#3b82f6', fontSize: 16 }}>
              X
            </button>
            <button className="btn" onPointerDown={() => sendButton('Y')} style={{ width: 80, height: 80, borderRadius: '50%', background: '#f59e0b', fontSize: 16 }}>
              Y
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          type="text"
          placeholder="Send message to TV screen..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendChat()}
        />
        <button className="btn" onClick={sendChat} style={{ background: '#6366f1' }}>
          Send
        </button>
      </div>
    </div>
  );
};
