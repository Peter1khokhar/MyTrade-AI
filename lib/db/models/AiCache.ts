import mongoose, { Schema, Model } from 'mongoose';

/** Saved AI replies, so the same question is not paid for twice. Expired rows are removed by MongoDB. */
export interface IAiCache {
  key: string;
  text: string;
  expiresAt: Date;
}

const AiCacheSchema = new Schema<IAiCache>({
  key: { type: String, required: true, unique: true },
  text: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

const AiCache: Model<IAiCache> = mongoose.models.AiCache || mongoose.model<IAiCache>('AiCache', AiCacheSchema);

export default AiCache;
