require('dotenv').config();
const XenonClient = require('./core/Client');

const client = new XenonClient();

// Global error handler — zapobiega crashowi bota
process.on('unhandledRejection', (reason) => {
  console.error('UNHANDLED REJECTION:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION:', err.message);
});

client.start(process.env.TOKEN).catch(err => {
  console.error('Failed to start bot:', err);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down...');
  client.destroy();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nShutting down...');
  client.destroy();
  process.exit(0);
});
