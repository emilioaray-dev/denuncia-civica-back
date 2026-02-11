import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({
  collection: 'users',
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  versionKey: false,
})
export class User {
  @Prop({ required: true, unique: true, maxlength: 255 })
  email: string;

  @Prop({ required: true, maxlength: 255 })
  name: string;

  @Prop({ maxlength: 512 })
  avatarUrl?: string;

  @Prop({ required: true, default: 'google', maxlength: 50 })
  provider: string;

  @Prop({ required: true, maxlength: 255 })
  providerId: string;

  @Prop({ required: true, default: true })
  isActive: boolean;

  @Prop({ type: [String], enum: ['admin', 'moderator', 'communicator'], default: [] })
  roles: string[];

  @Prop()
  lastLoginAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

UserSchema.index({ provider: 1, providerId: 1 }, { unique: true });
UserSchema.index({ email: 1 });
UserSchema.index({ roles: 1 });
