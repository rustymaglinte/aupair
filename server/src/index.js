import { loadConfig } from './config.js';
import { createLogger } from './logger.js';
import { startServer } from './server.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  createLogger().fatal(error.message); // Names settings, never their values.
  process.exit(1);
}

const logger = createLogger(config.logLevel);
const shutDown = await startServer({ config, logger });

// Railway and Docker send SIGTERM, then kill the process.
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
