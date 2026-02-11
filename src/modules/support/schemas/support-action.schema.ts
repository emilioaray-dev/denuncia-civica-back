import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SupportActionDocument = HydratedDocument<SupportAction>;

@Schema({
  collection: 'support_actions',
  timestamps: false,
  versionKey: false,
})
export class SupportAction {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Case' })
  caseId: Types.ObjectId;

  @Prop({ required: true, maxlength: 64 })
  fingerprint: string;

  @Prop({ required: true, default: () => new Date() })
  createdAt: Date;
}

export const SupportActionSchema = SchemaFactory.createForClass(SupportAction);

SupportActionSchema.index({ caseId: 1, fingerprint: 1 }, { unique: true });
SupportActionSchema.index({ caseId: 1 });
