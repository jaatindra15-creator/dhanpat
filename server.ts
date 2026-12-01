import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createApiRouter, startTaskSchedulerLoop } from './server/routes.ts';
import { attachLiveWebSocketServer } from './server/liveBridge.ts';
import { loadStore } from './server/store.ts';

async function startServer() {
  await loadStore();
  startTaskSchedulerLoop();

  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.use('/api', createApiRouter());

  const server = http.createServer(app);
  attachLiveWebSocketServer(server);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MAYA AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MAYA AI server:', err);
  process.exit(1);
});
