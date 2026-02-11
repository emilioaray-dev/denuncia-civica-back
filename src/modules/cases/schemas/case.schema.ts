import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CaseDocument = HydratedDocument<Case>;

@Schema({
  collection: 'cases',
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  versionKey: false,
})
export class Case {
  @Prop({ required: true, unique: true, maxlength: 20 })
  trackingCode: string;

  @Prop({ required: true, maxlength: 255 })
  detaineeName: string;

  @Prop({ min: 1, max: 120 })
  detaineeAge?: number;

  @Prop({ required: true, type: Date })
  detentionDate: Date;

  @Prop({ required: true, maxlength: 255 })
  location: string;

  @Prop({ required: true, maxlength: 2 })
  country: string;

  @Prop({
    required: true,
    enum: [
      'peaceful_protest',
      'freedom_of_expression',
      'human_rights',
      'community_leadership',
      'student_protest',
      'legal_defense',
      'journalism',
      'other',
    ],
  })
  category: string;

  @Prop({ required: true })
  circumstances: string;

  @Prop({
    required: true,
    default: 'submitted',
    enum: ['draft', 'submitted', 'under_review', 'verified', 'rejected', 'info_requested'],
  })
  status: string;

  @Prop({ required: true, default: false })
  isAnonymized: boolean;

  @Prop({ required: true, default: 0 })
  supportCount: number;

  @Prop()
  publishedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const CaseSchema = SchemaFactory.createForClass(Case);

CaseSchema.index({ trackingCode: 1 }, { unique: true });
CaseSchema.index({ status: 1 });
CaseSchema.index({ country: 1 });
CaseSchema.index({ category: 1 });
CaseSchema.index({ status: 1, publishedAt: -1 });
CaseSchema.index({ createdAt: -1 });
CaseSchema.index(
  { detaineeName: 'text', location: 'text', circumstances: 'text' },
  { name: 'cases_text_search', default_language: 'spanish' },
);
