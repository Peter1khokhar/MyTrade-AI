import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  password?: string;
  image?: string;
  provider?: 'credentials' | 'google';
  
  // Plan & Subscription
  plan: 'free' | 'free_trial' | 'weekly' | 'monthly' | 'special';
  planExpiry?: Date;
  isSpecial: boolean;
  specialNote?: string;
  
  // Stats
  totalSpent: number;
  lastActiveAt: Date;
  
  // Role
  role: 'user' | 'admin';

   // 🆕 Telegram
  telegramChatId?: string;
  telegramUsername?: string;
  telegramConnected: boolean;
  
  watchlist: string[];

  /** Risk rules; anything missing uses the defaults in lib/trades/risk.ts */
  risk?: { balance?: number; riskPct?: number; dailyLossPct?: number; maxOpen?: number; pauseAfterLosses?: number };
  
  // Email Verification
  isActive: boolean;
  isEmailVerified: boolean;
  emailVerificationCode?: string;
  emailVerificationExpiry?: Date;
  emailVerificationAttempts: number;
  lastVerificationSentAt?: Date;
  
  // Password Reset
  passwordResetCode?: string;
  passwordResetExpiry?: Date;
  passwordResetAttempts: number;
  lastPasswordResetSentAt?: Date;
  passwordResetVerified?: boolean;
  
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, // permissive: any TLD length, plus-addressing
        'Enter a valid email address',
      ],
    },
    password: {
      type: String,
      required: false,
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    image: String,
    provider: {
      type: String,
      enum: ['credentials', 'google'],
      default: 'credentials',
    },
    
    // Plan
    plan: {
      type: String,
      enum: ['free', 'free_trial', 'weekly', 'monthly', 'special'],
      default: 'free',
      index: true,
    },
    planExpiry: {
      type: Date,
      index: true,
    },
    isSpecial: {
      type: Boolean,
      default: false,
    },
    specialNote: String,
    
    // Stats
    totalSpent: {
      type: Number,
      default: 0,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
    
    // Role
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
      index: true,
    },

    // 🆕 Telegram
    telegramChatId: {
      type: String,
      index: true,
      sparse: true,
    },
    telegramUsername: String,
    telegramConnected: {
      type: Boolean,
      default: false,
    },
    
    watchlist: {
      type: [String],
      default: ['EURUSD', 'GBPUSD', 'XAUTUSD', 'BTCUSD', 'NAS100'],
    },
    
    risk: {
      balance: Number,
      riskPct: Number,
      dailyLossPct: Number,
      maxOpen: Number,
      pauseAfterLosses: Number,
    },
    
     // 🆕 Account Status
    isActive: {
      type: Boolean,
      default: false,
      index: true,
    },
    
    // Email Verification
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationCode: {
      type: String,
      select: false,
    },
    emailVerificationExpiry: {
      type: Date,
      select: false,
    },
    emailVerificationAttempts: {
      type: Number,
      default: 0,
    },
    lastVerificationSentAt: {
      type: Date,
      select: false,
    },
    
    // Password Reset
    passwordResetCode: {
      type: String,
      select: false,
    },
    passwordResetExpiry: {
      type: Date,
      select: false,
    },
    passwordResetAttempts: {
      type: Number,
      default: 0,
    },
    lastPasswordResetSentAt: {
      type: Date,
      select: false,
    },
    passwordResetVerified: {
      type: Boolean,
      default: false,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

UserSchema.index({ email: 1 });
UserSchema.index({ plan: 1, planExpiry: 1 });
UserSchema.index({ createdAt: -1 });

const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;