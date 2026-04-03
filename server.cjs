const express = require('express');
const { WebSocketServer } = require('ws');
const os = require('os');
const fs = require('fs');
const path = require('path');
const http = require('http');

// In a packaged environment, process.cwd() is the directory where the user runs the executable.
const STATE_FILE = path.join(process.cwd(), 'gameState.json');
const LOGS_DIR = path.join(process.cwd(), 'Logs');

const networkInterfaces = os.networkInterfaces();
const localIp = Object.values(networkInterfaces)
  .flat()
  .find(i => i.family === 'IPv4' && !i.internal)?.address || 'localhost';

const port = process.env.PORT || 5173;

const app = express();
const server = http.createServer(app);

// Serve static assets from dist
app.use(express.static(path.join(__dirname, 'dist')));

// API endpoint for dynamic IP
app.get('/api/ip', (req, res) => {
  res.json({ ip: localIp });
});

// Catch-all for React Router
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Setup WebSocket server
const wss = new WebSocketServer({ noServer: true });
let currentState = null;

const formatGameClock = (ms) => {
  const ceiledTenths = Math.ceil(ms / 100);
  if (ceiledTenths < 600) {
    return (ceiledTenths / 10).toFixed(1);
  }
  const seconds = Math.ceil(ms / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const formatShotClock = (ms) => {
  if (ms < 0) return '';
  const ceiledTenths = Math.ceil(ms / 100);
  if (ceiledTenths < 100) {
    return (ceiledTenths / 10).toFixed(1);
  }
  const seconds = Math.ceil(ms / 1000);
  return seconds.toString();
};

try {
  if (fs.existsSync(STATE_FILE)) {
    currentState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    if (!currentState.logEntries) currentState.logEntries = [];
    console.log(`[INFO] Loaded saved game state from ${STATE_FILE}`);
  }
} catch (e) {
  console.error('[ERROR] Error loading static state:', e);
}

let saveTimeout = null;
let lastFileSaveTime = 0;

const saveStateToDisk = (force = false) => {
  if (!currentState) return;
  const now = Date.now();
  if (!force && (now - lastFileSaveTime < 2000)) {
    if (saveTimeout) return;
    saveTimeout = setTimeout(() => {
      saveStateToDisk(true);
    }, 2000);
    return;
  }

  if (saveTimeout) {
    clearTimeout(saveTimeout);
    saveTimeout = null;
  }

  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(currentState, null, 2));
    lastFileSaveTime = now;
  } catch (e) {
    console.error('[ERROR] Error auto-saving state:', e);
  }
};

const createLogFile = () => {
  if (!currentState || !currentState.logEntries || currentState.logEntries.length === 0) return;
  
  if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR);

  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const logFileName = `Game_Log_${timestamp}.txt`;
  const logFilePath = path.join(LOGS_DIR, logFileName);

  const lines = [
    `GAME LOG: ${currentState.gameTitle || 'Unnamed Game'}`,
    `Generated: ${now.toLocaleString()}`,
    `--------------------------------------------------`,
    `Home Team: ${currentState.leftTeam?.name || 'Home'} (Score: ${currentState.leftTeam?.score || 0})`,
    `Away Team: ${currentState.rightTeam?.name || 'Away'} (Score: ${currentState.rightTeam?.score || 0})`,
    `Period: ${currentState.period || 1}`,
    `--------------------------------------------------`,
    `ACTIVITY LOG:`,
    ...currentState.logEntries.map(entry => `[${entry.systemTime}] [${entry.gameClock}] ${entry.event}`),
    `--------------------------------------------------`,
    `FINAL SCORE: ${currentState.leftTeam?.name || 'Home'} ${currentState.leftTeam?.score || 0} - ${currentState.rightTeam?.score || 0} ${currentState.rightTeam?.name || 'Away'}`,
    `--------------------------------------------------`
  ];

  fs.writeFileSync(logFilePath, lines.join('\n'));
  console.log(`[INFO] Session log saved to ${logFilePath}`);
};

const addLogEntry = (event) => {
  if (!currentState) return;
  if (!currentState.logEntries) currentState.logEntries = [];
  const entry = {
    systemTime: new Date().toLocaleTimeString(),
    gameClock: currentState.clock,
    event: event
  };
  currentState.logEntries.push(entry);
};

server.on('upgrade', (request, socket, head) => {
  if (request.url === '/sync') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

setInterval(() => {
  if (currentState && (currentState.clockRunning || currentState.shotClockRunning)) {
    const now = Date.now();
    const delta = currentState.lastTick ? now - currentState.lastTick : 16;
    
    let newGameTimeMs = currentState.gameTimeMs;
    let newShotClockMs = currentState.shotClockMs;
    
    let stateChanged = false;

    if (currentState.clockRunning) {
      newGameTimeMs -= delta;
      if (newGameTimeMs <= 0) {
        newGameTimeMs = 0;
        currentState.clockRunning = false;
        saveStateToDisk(true);
      }
      currentState.gameTimeMs = newGameTimeMs;
      currentState.clock = formatGameClock(newGameTimeMs);
      stateChanged = true;
    }

    if (currentState.shotClockRunning) {
      newShotClockMs -= delta;
      if (newShotClockMs <= 0) {
        if (newGameTimeMs <= 24000) {
          newShotClockMs = -1;
        } else {
          newShotClockMs = 0;
        }
        currentState.shotClockRunning = false;
      }
      currentState.shotClockMs = newShotClockMs;
      currentState.shotClock = formatShotClock(newShotClockMs);
      stateChanged = true;
    }

    if (newGameTimeMs <= 24000 && newShotClockMs === 0) {
      newShotClockMs = -1;
      currentState.shotClockMs = newShotClockMs;
      currentState.shotClock = formatShotClock(newShotClockMs);
      stateChanged = true;
    }

    if (stateChanged) {
      currentState.lastTick = now;

      if (Date.now() - lastFileSaveTime > 10000) {
        saveStateToDisk();
      }

      const syncMsg = JSON.stringify({
        gameTimeMs: currentState.gameTimeMs,
        shotClockMs: currentState.shotClockMs,
        clock: currentState.clock,
        shotClock: currentState.shotClock,
        clockRunning: currentState.clockRunning,
        shotClockRunning: currentState.shotClockRunning,
        lastTick: currentState.lastTick
      });

      wss.clients.forEach((client) => {
        if (client.readyState === 1) {
          client.send(syncMsg);
        }
      });
    }
  }
}, 16);

wss.on('connection', (ws) => {
  ws.on('message', (message) => {
    const str = message.toString();
    let data;
    try {
        data = JSON.parse(str);
    } catch(e) { return; }

    if (data.type === 'REQUEST_STATE') {
        if (currentState != null) {
          ws.send(JSON.stringify({ type: 'LOAD_STATE', state: currentState }));
        } else {
          ws.send(JSON.stringify({ type: 'NO_STATE' }));
        }
        return;
    } else if (data.type === 'SAVE_STATE') {
        currentState = { ...data.state, logEntries: (data.state.logEntries || []) };
        if (currentState.logEntries.length === 0) {
          addLogEntry('GAME STARTED');
        }
        saveStateToDisk(true);
        console.log('[INFO] Game state saved from client.');
        wss.clients.forEach((client) => {
          if (client.readyState === 1) {
            client.send(JSON.stringify({ type: 'LOAD_STATE', state: currentState }));
          }
        });
        return;
    } else if (data.type === 'RESET_STATE') {
        if (currentState) {
          addLogEntry('GAME ENDED');
          createLogFile();
        }
        currentState = null;
        if (fs.existsSync(STATE_FILE)) fs.unlinkSync(STATE_FILE);
        console.log('[INFO] Game state reset by client.');
        wss.clients.forEach((client) => {
          if (client.readyState === 1) {
            client.send(JSON.stringify({ type: 'RESET_STATE' }));
          }
        });
        return;
    }

    if (data.leftTeam || data.rightTeam || data.clock !== undefined) {
        const wasRunning = currentState?.clockRunning;
        const oldLeftScore = currentState?.leftTeam?.score;
        const oldRightScore = currentState?.rightTeam?.score;

        currentState = { ...currentState, ...data };
        
        const scoreChanged = (oldLeftScore !== undefined && data.leftTeam?.score !== undefined && oldLeftScore !== data.leftTeam.score) ||
                            (oldRightScore !== undefined && data.rightTeam?.score !== undefined && oldRightScore !== data.rightTeam.score);

        if (scoreChanged) {
          const team = (oldLeftScore !== data.leftTeam?.score) ? 
            (data.leftTeam?.name || 'Home') : (data.rightTeam?.name || 'Away');
          const oldScore = (oldLeftScore !== data.leftTeam?.score) ? oldLeftScore : oldRightScore;
          const newScore = (oldLeftScore !== data.leftTeam?.score) ? data.leftTeam.score : data.rightTeam.score;
          addLogEntry(`${team} Score Changed: ${oldScore} -> ${newScore}`);
          saveStateToDisk(true);
        } else if (wasRunning && !currentState.clockRunning) {
          addLogEntry(`Game Clock Stopped`);
          saveStateToDisk(true);
        } else if (!wasRunning && currentState.clockRunning) {
          addLogEntry(`Game Clock Started`);
          saveStateToDisk();
        } else {
          saveStateToDisk();
        }
    }

    wss.clients.forEach((client) => {
      if (client !== ws && client.readyState === 1) {
        client.send(str);
      }
    });
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log('====================================================');
  console.log(`🏆 SKBL SCOREBUG Version 0.1 alpha 1 STARTED`);
  console.log(`----------------------------------------------------`);
  console.log(`Access the Control Panel from this device:`);
  console.log(`👉 http://localhost:${port}/`);
  console.log(``);
  console.log(`Access the OBS Overlay dynamically from this device:`);
  console.log(`👉 http://localhost:${port}/?overlay=true`);
  console.log(`----------------------------------------------------`);
  console.log(`For other devices on your local network (e.g. phones/tablets):`);
  console.log(`👉 http://${localIp}:${port}/`);
  console.log(`====================================================`);
});
