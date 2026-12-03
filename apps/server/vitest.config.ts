import { defineConfig } from 'vitest/config';
// Colyseus détecte process.send (intégration pm2) : on évite le pool « forks » de vitest.
export default defineConfig({ test: { pool: 'threads', testTimeout: 20000, fileParallelism: false } });
