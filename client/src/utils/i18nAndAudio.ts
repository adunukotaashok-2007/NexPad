export type LanguageCode = 'en' | 'te';

export const TRANSLATIONS: Record<LanguageCode, Record<string, string>> = {
  en: {
    brandSubtitle: '100% Free TV & PC Gaming - Smartphone is the Controller',
    freeBadge: '100% FREE - NO ADS - NO IN-APP PURCHASES',
    tvScreenMode: 'PC / Smart TV Screen',
    phoneControllerMode: 'Smartphone Controller',
    createRoom: 'Create Room',
    joinRoom: 'Join Room with PIN',
    featuredGames: 'Featured Multiplayer Games',
    gameCategories: '10 Game Categories',
    globalLeaderboard: 'Global Leaderboard',
    friendsOnline: 'Friends & Public Rooms',
    playerProfile: 'Player Profile & Achievements',
    customGameCreator: 'Create Custom Game',
    roomPinLabel: 'Enter 6-Digit Room PIN shown on TV/PC',
    connectController: 'Connect Smartphone Controller',
    spectatorMode: 'Join as Spectator',
    addAiBot: '+ Add AI Bot',
    startMatch: 'START MATCH',
    waitingForPlayers: 'Scan QR Code or Enter PIN on Smartphones (2-8 Players)',
    customControllerBtn: 'Customize Pad',
    tiltControlBtn: 'Tilt Steering',
    voteNextGame: 'Vote Next Game'
  },
  te: {
    brandSubtitle: '100% ఉచిత గేమింగ్ - మీ స్మార్ట్‌ఫోనే గేమ్ కంట్రోలర్',
    freeBadge: '100% ఉచితం - ప్రకటనలు లేవు',
    tvScreenMode: 'PC / స్మార్ట్ టీవీ స్క్రీన్',
    phoneControllerMode: 'స్మార్ట్‌ఫోన్ కంట్రోలర్',
    createRoom: 'రూమ్ క్రియేట్ చేయండి',
    joinRoom: 'PIN తో జాయిన్ అవ్వండి',
    featuredGames: 'ప్రత్యేక మల్టీప్లేయర్ గేమ్స్',
    gameCategories: '10 గేమ్ విభాగాలు',
    globalLeaderboard: 'గ్లోబల్ లీడర్‌బోర్డ్',
    friendsOnline: 'ఆన్‌లైన్ స్నేహితులు & రూమ్స్',
    playerProfile: 'ప్లేయర్ ప్రొఫైల్ & విజయాలు',
    customGameCreator: 'కస్టమ్ గేమ్ తయారు చేయండి',
    roomPinLabel: 'టీవీపై ఉన్న 6-అంకెల PIN నమోదు చేయండి',
    connectController: 'ఫోన్ కంట్రోలర్ కనెక్ట్ చేయండి',
    spectatorMode: 'ప్రేక్షకుడిగా చేరండి',
    addAiBot: '+ AI బాట్ జోడించండి',
    startMatch: 'గేమ్ ప్రారంభించండి',
    waitingForPlayers: 'QR కోడ్ స్కాన్ చేయండి లేదా PIN నమోదు చేయండి (2-8 మంది)',
    customControllerBtn: 'కంట్రోలర్ మార్పులు',
    tiltControlBtn: 'టిల్ట్ కంట్రోల్',
    voteNextGame: 'తదుపరి గేమ్ ఓటు'
  }
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  public bgmPlaying = false;
  private bgmInterval: any = null;

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
  }

  public playTone(freq: number, duration = 0.1, type: OscillatorType = 'sine', volume = 0.1) {
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch {
      // Ignore audio lock
    }
  }

  public playButtonPress() {
    this.playTone(520, 0.08, 'triangle', 0.12);
  }

  public playScore() {
    this.playTone(587, 0.1, 'sine', 0.14);
    setTimeout(() => this.playTone(880, 0.18, 'sine', 0.16), 90);
  }

  public toggleBackgroundMusic(): boolean {
    if (this.bgmPlaying) {
      clearInterval(this.bgmInterval);
      this.bgmPlaying = false;
      return false;
    }
    this.bgmPlaying = true;
    const notes = [261.6, 329.6, 392.0, 523.2, 392.0, 329.6];
    let idx = 0;
    this.bgmInterval = setInterval(() => {
      if (!this.bgmPlaying) return;
      this.playTone(notes[idx % notes.length], 0.25, 'sine', 0.04);
      idx += 1;
    }, 400);
    return true;
  }
}

export const soundFX = new SoundEngine();
