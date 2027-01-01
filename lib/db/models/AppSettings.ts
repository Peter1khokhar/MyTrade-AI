import mongoose, { Schema, Model } from 'mongoose';

/** Public contact details, edited under Admin > Settings. There is only ever one row. */
export interface IAppSettings {
  key: 'main';
  supportEmail: string;
  telegramUrl: string;
  twitterUrl: string;
}

const AppSettingsSchema = new Schema<IAppSettings>({
  key: { type: String, default: 'main', unique: true },
  supportEmail: { type: String, default: '' },
  telegramUrl: { type: String, default: '' },
  twitterUrl: { type: String, default: '' },
});

const AppSettings: Model<IAppSettings> = mongoose.models.AppSettings || mongoose.model<IAppSettings>('AppSettings', AppSettingsSchema);

export default AppSettings;
