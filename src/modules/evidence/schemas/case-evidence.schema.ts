import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CaseEvidenceDocument = HydratedDocument<CaseEvidence>;

@Schema({
  collection: 'case_evidence',
  timestamps: false,
  versionKey: false,
})
export class CaseEvidence {
  @Prop({ required: true, type: Types.ObjectId, ref: 'Case' })
  caseId: Types.ObjectId;

  @Prop({ required: true, maxlength: 512 })
  fileKey: string;

  @Prop({ required: true, maxlength: 255 })
  fileName: string;

  @Prop({ required: true, maxlength: 100 })
  fileType: string;

  @Prop({ required: true })
  fileSize: number;

  @Prop({ required: true, default: false })
  isVerified: boolean;

  @Prop({ required: true, default: () => new Date() })
  uploadedAt: Date;
}

export const CaseEvidenceSchema = SchemaFactory.createForClass(CaseEvidence);

CaseEvidenceSchema.index({ caseId: 1 });
