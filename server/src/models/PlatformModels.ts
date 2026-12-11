import mongoose, { Document, Schema } from 'mongoose';

// 1. User Model (Supports Guest & Registered Players, Controller Layouts, Achievements, Privacy)
export interface IUser extends Document {
  username: string;
  displayName: string;
  passwordHash?: string;
  isGuest: boolean;
  avatar: string;
  language: 'en' | 'te';
  xp: number;
  level: number;
  gamesPlayed: number;
  wins: number;
  achievements: string[];
  friends: string[];
  blockedUsers: string[];
  privacy: {
    showOnlineStatus: boolean;
    allowFriendRequests: boolean;
    publicProfile: boolean;
  };
  controllerConfig: {
    joystickSide: 'left' | 'right';
    buttonScale: number;
    vibrationEnabled: boolean;
    tiltSensitivity: number;
    themeColor: string;
  };
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    passwordHash: { type: String },
    isGuest: { type: Boolean, default: false },
    avatar: { type: String, default: '🎮' },
    language: { type: String, enum: ['en', 'te'], default: 'en' },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 1 },
    gamesPlayed: { type: Number, default: 0 },
    wins: { type: Number, default: 0 },
    achievements: { type: [String], default: ['Welcome to NexPad Arena!'] },
    friends: { type: [String], default: [] },
    blockedUsers: { type: [String], default: [] },
    privacy: {
      showOnlineStatus: { type: Boolean, default: true },
      allowFriendRequests: { type: Boolean, default: true },
      publicProfile: { type: Boolean, default: true },
    },
    controllerConfig: {
      joystickSide: { type: String, enum: ['left', 'right'], default: 'left' },
      buttonScale: { type: Number, default: 1.0 },
      vibrationEnabled: { type: Boolean, default: true },
      tiltSensitivity: { type: Number, default: 5 },
      themeColor: { type: String, default: '#6366F1' },
    },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

// 2. Custom Game / User-Created Mode Model
export interface ICustomGame extends Document {
  title: string;
  creator: string;
  category: string;
  description: string;
  controllerType: 'joystick' | 'dpad' | 'quiz' | 'tilt' | 'board' | 'sports';
  questions?: Array<{
    questionEn: string;
    questionTe: string;
    optionsEn: string[];
    optionsTe: string[];
    correctIndex: number;
  }>;
  plays: number;
}

const CustomGameSchema = new Schema<ICustomGame>(
  {
    title: { type: String, required: true },
    creator: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, default: 'Custom community game mode' },
    controllerType: {
      type: String,
      enum: ['joystick', 'dpad', 'quiz', 'tilt', 'board', 'sports'],
      default: 'quiz',
    },
    questions: { type: Array, default: [] },
    plays: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const CustomGameModel =
  mongoose.models.CustomGame || mongoose.model<ICustomGame>('CustomGame', CustomGameSchema);

// 3. Report & Safety Audit Log Model
export interface IReport extends Document {
  reporterUsername: string;
  reportedUsername: string;
  roomCode: string;
  reason: string;
  createdAt: Date;
}

const ReportSchema = new Schema<IReport>(
  {
    reporterUsername: { type: String, required: true },
    reportedUsername: { type: String, required: true },
    roomCode: { type: String, required: true },
    reason: { type: String, required: true },
  },
  { timestamps: true }
);

export const ReportModel = mongoose.models.Report || mongoose.model<IReport>('Report', ReportSchema);
