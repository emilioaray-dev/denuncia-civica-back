import mongoose from 'mongoose';
import * as dotenv from 'dotenv';

dotenv.config();

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI not set');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;
  if (!db) {
    console.error('Database not available');
    process.exit(1);
  }

  // Ensure collections exist with validation
  const collections = await db.listCollections().toArray();
  const collectionNames = collections.map((c) => c.name);

  const requiredCollections = [
    'users',
    'cases',
    'reporter_profiles',
    'case_evidence',
    'verification_records',
    'support_actions',
    'audit_logs',
  ];

  for (const name of requiredCollections) {
    if (!collectionNames.includes(name)) {
      await db.createCollection(name);
      console.log(`Created collection: ${name}`);
    }
  }

  // Seed admin user (placeholder - will be created on first Google OAuth login)
  console.log('Collections verified. Seed completed.');
  console.log('Note: Admin user will be created on first Google OAuth login.');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
