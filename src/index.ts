import { loadDotEnv } from './config/index.js';
import { start } from './server.js';

// Must run before the config is read (createServer -> loadConfig).
loadDotEnv();

process.on('unhandledRejection', (err) => {
  console.error(err);
  process.exit(1);
});

await start();
