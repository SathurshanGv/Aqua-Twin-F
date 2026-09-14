import mongoose, { Schema, Document } from 'mongoose';
import { User } from '../types';

export interface UserDocument extends User, Document {
  uid: string;
}

const UserSchema = new Schema<UserDocument>(
  {
    uid: { type: String, unique: true, index: true, sparse: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String },
    role: { type: String, enum: ['farmer', 'trainer', 'admin'], default: 'farmer' },
    farmId: { type: String },
    phone: { type: String },
    profileImageUrl: { type: String },
    notificationPrefs: {
      sms: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<UserDocument>('User', UserSchema);
