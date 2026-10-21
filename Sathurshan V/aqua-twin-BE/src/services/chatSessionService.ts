import mongoose from 'mongoose';
import { ChatSessionModel, ChatMessage } from '../models/ChatSession';
import { logger } from '../utils/logger';

export interface ChatSession {
  sessionId: string;
  userId: string;
  title: string;
  speciesKey?: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export async function createSession(
  userId: string,
  title: string,
  speciesKey?: string,
  firstMessage?: ChatMessage
): Promise<ChatSession> {
  const sessionId = new mongoose.Types.ObjectId().toString();
  const doc = await ChatSessionModel.create({
    sessionId,
    userId,
    title,
    speciesKey,
    messages: firstMessage ? [firstMessage] : [],
  });
  logger.info(`Chat session created: ${sessionId}`);
  return mapDoc(doc);
}

export async function getSessions(userId: string): Promise<ChatSession[]> {
  const docs = await ChatSessionModel
    .find({ userId })
    .sort({ updatedAt: -1 })
    .lean();
  return docs.map(mapDoc);
}

export async function getSession(sessionId: string, userId?: string): Promise<ChatSession | null> {
  const query: Record<string, unknown> = { sessionId };
  if (userId) query.userId = userId;
  const doc = await ChatSessionModel.findOne(query).lean();
  return doc ? mapDoc(doc) : null;
}

export async function addMessage(sessionId: string, message: ChatMessage): Promise<ChatSession | null> {
  const doc = await ChatSessionModel.findOneAndUpdate(
    { sessionId },
    { $push: { messages: message }, $set: { updatedAt: new Date() } },
    { new: true, lean: true }
  );
  return doc ? mapDoc(doc) : null;
}

export async function updateSession(
  sessionId: string,
  updates: Partial<{ title: string; speciesKey: string }>
): Promise<ChatSession | null> {
  const doc = await ChatSessionModel.findOneAndUpdate(
    { sessionId },
    { $set: { ...updates, updatedAt: new Date() } },
    { new: true, lean: true }
  );
  return doc ? mapDoc(doc) : null;
}

export async function deleteSession(sessionId: string): Promise<boolean> {
  const result = await ChatSessionModel.deleteOne({ sessionId });
  return result.deletedCount > 0;
}

export async function deleteAllSessions(userId: string): Promise<number> {
  const result = await ChatSessionModel.deleteMany({ userId });
  return result.deletedCount;
}

function mapDoc(doc: any): ChatSession {
  return {
    sessionId: doc.sessionId,
    userId: doc.userId,
    title: doc.title,
    speciesKey: doc.speciesKey,
    messages: doc.messages || [],
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
