import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type VerificationRecordDocument = HydratedDocument<VerificationRecord>;

@Schema({
  collection: 'verification_records',
  timestamps: false,
  versionKey: false,
})
export class VerificationRecord {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Case' })
  caseId: Types.ObjectId;

  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  moderatorId: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['verify', 'reject', 'request_info', 'reassign', 'reopen'],
  })
  action: string;

  @Prop({ required: true, maxlength: 20 })
  previousStatus: string;

  @Prop({ required: true, maxlength: 20 })
  newStatus: string;

  @Prop()
  reason?: string;

  @Prop()
  notes?: string;

  @Prop({ required: true, default: () => new Date() })
  createdAt: Date;
}

export const VerificationRecordSchema = SchemaFactory.createForClass(VerificationRecord);

VerificationRecordSchema.index({ caseId: 1 });
VerificationRecordSchema.index({ moderatorId: 1 });
VerificationRecordSchema.index({ createdAt: -1 });
