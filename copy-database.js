#!/usr/bin/env node

// Simple script to copy development database to production
// Usage: npm run copy-database

const { exec } = require('child_process');

console.log('🚀 Starting database copy from development to production...');
console.log('This will overwrite all existing user data in production with current development data.');

console.log('Running database import...');
exec('npx tsx -e "import(\'./server/database-export.js\').then(m => m.importDevelopmentDatabase())"', (error, stdout, stderr) => {
  if (error) {
    console.error('❌ Database copy failed:', error);
    console.error('stderr:', stderr);
    return;
  }
  
  console.log(stdout);
  console.log('✅ Database copy completed successfully!');
  console.log('Production database now matches development exactly.');
});