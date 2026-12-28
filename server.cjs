const express = require('express');
const { WebSocketServer } = require('ws');
const os = require('os');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const http = require('http');
const { version } = require('./package.json');
const { GameEngine } = require('./server/gameEngine.cjs');

// In a packaged environment, process.cwd() is the directory where the user runs the executable.
const STATE_FILE = path.join(process.cwd(), 'gameState.json');
const STATE_TMP_FILE = path.join(process.cwd(), 'gameState.json.tmp');
const LOGS_DIR = path.join(process.cwd(), 'Logs');

const getLocalIp = () => {
  const networkInterfaces = os.networkInterfaces();
  return (
    Object.values(networkInterfaces)
      .flat()
      .find((i) => i && i.family === 'IPv4' && !i.internal)?.address || 'localhost'
  );
};

const loadInitialState = () => {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
      console.log(`[INFO] Loaded saved game state from ${STATE_FILE}`);
      return parsed;
    }
  } catch (e) {
    console.error('[ERROR] Error loading saved game state:', e);
  }
  return null;
};

const createServer = () => {
  const localIp = getLocalIp();
  const app = express();
  const server = http.createServer(app);
  const engine = new GameEngine(loadInitialState());

  // Serve static assets from dist
  const distDir = path.join(__dirname, 'dist');
  app.use(express.static(distDir));

  // API endpoints
  app.get('/api/ip', (_req, res) => {
    res.json({ ip: localIp });
  });

  app.get('/api/health', (_req, res) => {
    const state = engine.getState();
    res.json({
      status: 'ok',
      isGameActive: state.isGameActive,
      clients: wss.clients.size,
    });
  });

  // Catch-all for SPA routes
  app.get('*', (_req, res) => {
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).send('Frontend build not found. Run `npm run build` or use `npm run dev`.');
    }
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 2 * 1024 * 1024, // 2 MB cap
  });

  let saveTimeout = null;
  let lastFileSaveTime = 0;
  let writeChain = Promise.resolve();

  const flushStateToDisk = () => {
    const state = engine.getState();
    if (!state.isGameActive) return Promise.resolve();

    const serialized = JSON.stringify(state, null, 2);
    lastFileSaveTime = Date.now();

    writeChain = writeChain
      .then(async () => {
        await fsp.writeFile(STATE_TMP_FILE, serialized, 'utf-8');
        await fsp.rename(STATE_TMP_FILE, STATE_FILE);
      })
      .catch((e) => {
        console.error('[ERROR] Error auto-saving state:', e);
      });

    return writeChain;
  };

  const scheduleSaveStateToDisk = (force = false) => {
    if (!engine.getState().isGameActive) return;

    const now = Date.now();
    if (!force && now - lastFileSaveTime < 2000) {
      if (saveTimeout) return;
      saveTimeout = setTimeout(() => {
        saveTimeout = null;
        flushStateToDisk();
      }, 2000);
      return;
    }

    if (saveTimeout) {
      clearTimeout(saveTimeout);
      saveTimeout = null;
    }

    flushStateToDisk();
  };

  const writeLogFileAsync = (logText) => {
    if (!logText) return;
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const logFilePath = path.join(LOGS_DIR, `Game_Log_${timestamp}.txt`);

    fsp
      .mkdir(LOGS_DIR, { recursive: true })
      .then(() => fsp.writeFile(logFilePath, logText, 'utf-8'))
      .then(() => console.log(`[INFO] Session log saved to ${logFilePath}`))
      .catch((e) => console.error('[ERROR] Failed to write session log:', e));
  };

  const broadcast = (payload, excludeWs = null) => {
    const msg = typeof payload === 'string' ? payload : JSON.stringify(payload);
    wss.clients.forEach((client) => {
      if (client !== excludeWs && client.readyState === 1) {
        client.send(msg);
      }
    });
  };

  server.on('upgrade', (request, socket, head) => {
    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/sync') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  // Authoritative 50ms tick loop; only broadcasts when visible tenths or running flags change (~10Hz max)
  const tickInterval = setInterval(() => {
    const result = engine.tick(performance.now());
    if (!result.changed) return;

    if (result.forceSave) {
      scheduleSaveStateToDisk(true);
    } else if (Date.now() - lastFileSaveTime > 10000) {
      scheduleSaveStateToDisk(false);
    }

    if (result.shouldBroadcast && result.syncPayload) {
      broadcast(result.syncPayload);
    }
  }, 50);

  // Heartbeat to detect and clean up dead LAN/mobile connections
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.isAlive === false) {
        ws.terminate();
        return;
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (message) => {
      let data;
      try {
        data = JSON.parse(message.toString());
      } catch {
        return;
      }

      if (!data || typeof data !== 'object') return;

      if (data.type === 'REQUEST_STATE') {
        ws.send(JSON.stringify({ type: 'LOAD_STATE', state: engine.getState() }));
        return;
      }

      if (data.type === 'SAVE_STATE') {
        const state = engine.startGame(data.state);
        scheduleSaveStateToDisk(true);
        console.log('[INFO] Game started and saved.');
        broadcast({ type: 'LOAD_STATE', state });
        return;
      }

      if (data.type === 'RESET_STATE') {
        const { state, logText } = engine.resetGame();
        if (logText) {
          writeLogFileAsync(logText);
        }
        if (saveTimeout) {
          clearTimeout(saveTimeout);
          saveTimeout = null;
        }
        writeChain = writeChain
          .then(async () => {
            await fsp.rm(STATE_FILE, { force: true });
            await fsp.rm(STATE_TMP_FILE, { force: true });
          })
          .catch((e) => console.error('[ERROR] Failed to remove state file:', e));

        console.log('[INFO] Game state reset by client.');
        broadcast({ type: 'RESET_STATE', state });
        return;
      }

      // Partial state update
      const { changed, broadcastPatch, forceSave } = engine.applyPatch(data, performance.now());
      if (!changed) return;

      if (engine.getState().isGameActive) {
        scheduleSaveStateToDisk(forceSave);
      }

      broadcast(broadcastPatch, ws);
    });
  });

  const close = async () => {
    clearInterval(tickInterval);
    clearInterval(heartbeatInterval);
    if (saveTimeout) {
      clearTimeout(saveTimeout);
      saveTimeout = null;
    }
    await flushStateToDisk();
    wss.clients.forEach((client) => client.terminate());
    await new Promise((resolve) => server.close(() => resolve()));
  };

  return { app, server, wss, engine, localIp, close };
};

if (require.main === module) {
  const port = Number(process.env.PORT) || 5173;
  const { server, localIp, close } = createServer();

  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`[ERROR] Port ${port} is already in use by another process.`);
      console.error(`[INFO] Stop the other app or restart with a different port (e.g. PORT=5174 npm run server).`);
    } else {
      console.error('[ERROR] Server failed to start:', err);
    }
    process.exit(1);
  });

  server.listen(port, '0.0.0.0', () => {
    console.log('====================================================');
    console.log(`🏆 KGJL SCOREBUG Version ${version} STARTED`);
    console.log('----------------------------------------------------');
    console.log('Access the Control Panel from this device:');
    console.log(`👉 http://localhost:${port}/`);
    console.log('');
    console.log('Access the OBS Overlay dynamically from this device:');
    console.log(`👉 http://localhost:${port}/?overlay=true`);
    console.log('----------------------------------------------------');
    console.log('For other devices on your local network (e.g. phones/tablets):');
    console.log(`👉 http://${localIp}:${port}/`);
    console.log('====================================================');
  });

  const handleShutdown = (signal) => {
    console.log(`\n[INFO] Received ${signal}, saving state and shutting down...`);
    close()
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  };

  process.on('SIGINT', () => handleShutdown('SIGINT'));
  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
}

module.exports = { createServer };
