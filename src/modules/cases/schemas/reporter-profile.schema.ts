import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ReporterProfileDocument = HydratedDocument<ReporterProfile>;

@Schema({
  collection: 'reporter_profiles',
  timestamps: false,
  versionKey: false,
})
export class ReporterProfile {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Case', unique: true })
  caseId: Types.ObjectId;

  @Prop({ type: Buffer })
  encryptedName?: Buffer;

  @Prop({ required: true, type: Buffer })
  encryptedEmail: Buffer;

  @Prop({ type: Buffer })
  encryptedPhone?: Buffer;

  @Prop({ maxlength: 100 })
  relationship?: string;

  @Prop({ required: true, default: false })
  isAnonymous: boolean;

  @Prop({ required: true, maxlength: 100 })
  encryptionKeyId: string;

  @Prop({ required: true, default: () => new Date() })
  createdAt: Date;
}

export const ReporterProfileSchema = SchemaFactory.createForClass(ReporterProfile);

ReporterProfileSchema.index({ caseId: 1 }, { unique: true });
