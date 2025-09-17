#!/usr/bin/env node

// Set NODE_ENV to production before importing any modules
process.env.NODE_ENV = 'production';

// Import and run the built application
import('./dist/index.js');