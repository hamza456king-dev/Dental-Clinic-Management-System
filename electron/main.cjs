const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const net = require('net');
const http = require('http');

let serverProc = null;
let mainWindow = null;

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = addr && typeof addr === 'object' ? addr.port : 3000;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function waitForHealth(port, timeoutMs = 15000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          resolve();
        } else if (Date.now() - started > timeoutMs) {
          reject(new Error('Local server health check timed out'));
        } else {
          setTimeout(tick, 250);
        }
      });
      req.on('error', () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error('Local server failed to start'));
        } else {
          setTimeout(tick, 250);
        }
      });
    };
    tick();
  });
}

function loadOrCreateDesktopJwtSecret(userDataDir) {
  const fs = require('fs');
  const crypto = require('crypto');
  const secretPath = path.join(userDataDir, '.jwt_secret');
  fs.mkdirSync(userDataDir, { recursive: true, mode: 0o700 });
  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

async function startLocalBackend() {
  const port = await findFreePort();
  const userDataDir = app.getPath('userData');
  const dataDir = path.join(userDataDir, 'data');
  const serverEntry = path.join(__dirname, '..', 'dist-server', 'server.js');
  const fallbackEntry = path.join(__dirname, '..', 'server.ts');

  const rawJwtSecret = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  const disabledSentinels = new Set(['disabled', 'false', 'off', 'none']);
  const normalizedJwtSecret =
    rawJwtSecret && !disabledSentinels.has(rawJwtSecret.toLowerCase()) ? rawJwtSecret : null;

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    DEPLOYMENT_MODE: 'electron',
    JWT_SECRET: normalizedJwtSecret || loadOrCreateDesktopJwtSecret(userDataDir),
    BIND_HOST: '127.0.0.1',
    PORT: String(port),
    DATA_DIR: dataDir,
  };

  serverProc = spawn(
    process.execPath,
    require('fs').existsSync(serverEntry) ? [serverEntry] : ['--import', 'tsx', fallbackEntry],
    { env, stdio: 'inherit' },
  );

  await waitForHealth(port);
  return port;
}

async function createWindow() {
  const port = await startLocalBackend();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Dental Clinic OS',
    backgroundColor: '#F3F8FC',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`http://127.0.0.1:${port}`)) {
      return { action: 'allow' };
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        shell.openExternal(parsed.toString());
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);
}

app.whenReady().then(createWindow).catch((err) => {
  console.error('Electron boot error:', err);
  app.quit();
});

app.on('window-all-closed', () => {
  if (serverProc) {
    serverProc.kill();
    serverProc = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (serverProc) {
    serverProc.kill();
    serverProc = null;
  }
});
