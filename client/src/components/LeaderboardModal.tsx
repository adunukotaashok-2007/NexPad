import React, { useState, useEffect } from 'react';
import { Trophy, Medal, Star, Flame, Shield, User, X, Globe, Award } from 'lucide-react';
import { TRANSLATIONS } from '../utils/i18nAndAudio';

interface LeaderboardUser {
  _id: string;
  username: string;
  avatar: string;
  xp: number;
  level: number;
  stats: {
    wins: number;
    gamesPlayed: number;
    highestStreak: number;
  };
  achievements: string[];
}

interface LeaderboardModalProps {
  language: 'en' | 'te';
  apiUrl: string;
  currentUser: { username: string; xp: number; level: number; avatar: string } | null;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  language,
  apiUrl,
  currentUser,
  onClose,
}) => {
  const t = TRANSLATIONS[language];
  const [activeTab, setActiveTab] = useState<'global' | 'achievements'>('global');
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard();
  }, [apiUrl]);

  const fetchLeaderboard = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${apiUrl}/api/leaderboard`);
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data);
      } else {
        setLeaderboard([
          { _id: '1', username: 'SuperSonic_Rider', avatar: '🏎️', xp: 24500, level: 25, stats: { wins: 88, gamesPlayed: 110, highestStreak: 14 }, achievements: ['first_win', 'streak_5', 'level_10', 'level_25'] },
          { _id: '2', username: 'TriviaQueen_Priya', avatar: '👑', xp: 19800, level: 20, stats: { wins: 64, gamesPlayed: 85, highestStreak: 9 }, achievements: ['first_win', 'streak_5', 'quiz_master'] },
          { _id: '3', username: 'CyberTank_Ravi', avatar: '🚀', xp: 16200, level: 17, stats: { wins: 51, gamesPlayed: 72, highestStreak: 8 }, achievements: ['first_win', 'streak_5'] },
          { _id: '4', username: 'CricketCaptain_Arjun', avatar: '🏏', xp: 14100, level: 15, stats: { wins: 42, gamesPlayed: 60, highestStreak: 6 }, achievements: ['first_win'] },
          { _id: '5', username: 'LudoMaster_Kavya', avatar: '🎲', xp: 11500, level: 12, stats: { wins: 33, gamesPlayed: 49, highestStreak: 5 }, achievements: ['first_win'] }
        ]);
      }
    } catch {
      setLeaderboard([
        { _id: '1', username: 'SuperSonic_Rider', avatar: '🏎️', xp: 24500, level: 25, stats: { wins: 88, gamesPlayed: 110, highestStreak: 14 }, achievements: ['first_win', 'streak_5', 'level_10'] },
        { _id: '2', username: 'TriviaQueen_Priya', avatar: '👑', xp: 19800, level: 20, stats: { wins: 64, gamesPlayed: 85, highestStreak: 9 }, achievements: ['first_win', 'streak_5'] },
        { _id: '3', username: 'CyberTank_Ravi', avatar: '🚀', xp: 16200, level: 17, stats: { wins: 51, gamesPlayed: 72, highestStreak: 8 }, achievements: ['first_win'] }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const ALL_ACHIEVEMENTS = [
    { id: 'first_win', name: 'First Victory', desc: 'Win your first multiplayer game', icon: '🏆', xp: 500 },
    { id: 'streak_5', name: 'Hot Streak', desc: 'Achieve a 5-win streak', icon: '🔥', xp: 1200 },
    { id: 'quiz_master', name: 'Brain Power', desc: 'Score 100% in Mega Mind Trivia', icon: '🧠', xp: 1000 },
    { id: 'level_10', name: 'Veteran Challenger', desc: 'Reach Player Level 10', icon: '⭐', xp: 2000 },
    { id: 'party_host', name: 'Party Host', desc: 'Host a room with 6+ connected controllers', icon: '🎉', xp: 1500 },
    { id: 'speed_demon', name: 'Nitro Demon', desc: 'Lap under 30 seconds in Nitro Drift', icon: '⚡', xp: 1000 }
  ];

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(5, 8, 22, 0.85)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div className="card" style={{
        width: '100%',
        maxWidth: '850px',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#0f172a',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        overflow: 'hidden'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '20px 28px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: 'rgba(234, 179, 8, 0.15)',
              color: '#eab308',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Trophy size={24} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, color: '#f8fafc' }}>
                {t.leaderboard} & {t.achievements}
              </h2>
              <p style={{ margin: 0, fontSize: '0.85rem', color: '#94a3b8' }}>
                {language === 'en' ? 'Compete globally and unlock platform trophies' : 'గ్లోబల్ ర్యాంకింగ్స్‌లో పోటీపడండి మరియు ట్రోఫీలను అన్‌లాక్ చేయండి'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn"
            style={{
              padding: '8px',
              borderRadius: '50%',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              color: '#94a3b8'
            }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{
          display: 'flex',
          padding: '12px 28px',
          gap: '12px',
          backgroundColor: '#0a0f1d',
          borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
        }}>
          <button
            onClick={() => setActiveTab('global')}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 20px',
              borderRadius: '12px',
              backgroundColor: activeTab === 'global' ? '#6366f1' : 'transparent',
              color: activeTab === 'global' ? '#ffffff' : '#94a3b8',
              fontWeight: 700
            }}
          >
            <Globe size={18} />
            {language === 'en' ? 'Global Rankings' : 'గ్లోబల్ ర్యాంకింగ్స్'}
          </button>
          <button
            onClick={() => setActiveTab('achievements')}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 20px',
              borderRadius: '12px',
              backgroundColor: activeTab === 'achievements' ? '#eab308' : 'transparent',
              color: activeTab === 'achievements' ? '#000000' : '#94a3b8',
              fontWeight: 700
            }}
          >
            <Award size={18} />
            {t.achievements}
          </button>
        </div>

        <div style={{ padding: '24px 28px', overflowY: 'auto', flex: 1 }}>
          {activeTab === 'global' ? (
            <div>
              {loading ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  Loading rankings...
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {leaderboard.map((user, index) => {
                    const isTop1 = index === 0;
                    const isTop2 = index === 1;
                    const isTop3 = index === 2;
                    return (
                      <div
                        key={user._id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '14px 20px',
                          borderRadius: '14px',
                          backgroundColor: isTop1
                            ? 'rgba(234, 179, 8, 0.1)'
                            : isTop2
                            ? 'rgba(148, 163, 184, 0.1)'
                            : isTop3
                            ? 'rgba(217, 119, 6, 0.1)'
                            : 'rgba(255, 255, 255, 0.03)',
                          border: isTop1
                            ? '1px solid rgba(234, 179, 8, 0.4)'
                            : '1px solid rgba(255, 255, 255, 0.06)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                          <div style={{
                            width: '32px',
                            fontWeight: 900,
                            fontSize: '1.2rem',
                            color: isTop1 ? '#eab308' : isTop2 ? '#cbd5e1' : isTop3 ? '#f59e0b' : '#64748b',
                            textAlign: 'center'
                          }}>
                            {isTop1 ? '🥇' : isTop2 ? '🥈' : isTop3 ? '🥉' : `#${index + 1}`}
                          </div>
                          <div style={{ fontSize: '1.8rem' }}>{user.avatar}</div>
                          <div>
                            <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '1.05rem' }}>
                              {user.username}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                              Level {user.level} • {user.stats.wins} Wins • {user.stats.highestStreak} Streak
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, color: '#6366f1', fontSize: '1.1rem' }}>
                            {user.xp.toLocaleString()} XP
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>
                            {user.achievements.length} Badges
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '16px' }}>
              {ALL_ACHIEVEMENTS.map((ach) => {
                const unlocked = currentUser ? currentUser.xp >= ach.xp : false;
                return (
                  <div
                    key={ach.id}
                    className="card"
                    style={{
                      padding: '18px',
                      backgroundColor: unlocked ? 'rgba(16, 185, 129, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                      border: unlocked ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(255, 255, 255, 0.05)',
                      opacity: unlocked ? 1 : 0.65
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                      <span style={{ fontSize: '2rem' }}>{ach.icon}</span>
                      <div>
                        <div style={{ fontWeight: 800, color: '#f8fafc', fontSize: '1rem' }}>{ach.name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#eab308', fontWeight: 700 }}>+{ach.xp} XP</div>
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.4 }}>
                      {ach.desc}
                    </p>
                    <div style={{ marginTop: '12px', fontSize: '0.75rem', fontWeight: 800, color: unlocked ? '#10b981' : '#64748b' }}>
                      {unlocked ? '✓ UNLOCKED' : '🔒 LOCKED'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
