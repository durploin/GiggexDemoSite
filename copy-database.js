// Simple script to copy development database to production
// Usage: node copy-database.js

const { exec } = require('child_process');

console.log('🚀 Starting database copy from development to production...');
console.log('This will overwrite all existing user data in production with current development data.');

// Set environment variable and restart the application
process.env.IMPORT_DEV_DATABASE = 'true';

// Import the database function directly
const { importDevelopmentDatabase } = require('./server/database-export.ts');

async function copyDatabase() {
  try {
    await importDevelopmentDatabase();
    console.log('✅ Database copy completed successfully!');
    console.log('Production database now matches development exactly.');
  } catch (error) {
    console.error('❌ Database copy failed:', error);
  }
}

copyDatabase();