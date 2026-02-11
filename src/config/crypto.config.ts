import { registerAs } from '@nestjs/config';

export default registerAs('crypto', () => ({
  masterKey: process.env.ENCRYPTION_MASTER_KEY,
}));
