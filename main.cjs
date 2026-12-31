const { app, BrowserWindow, session, ipcMain } = require('electron');
const path = require('path');

// Shared Cloudflare Worker endpoint. The account workers.dev subdomain is rustyyakentertainment.
const AI_SERVER_URL = 'https://last-call-ai.rustyyakentertainment.workers.dev/chat';

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

ipcMain.handle('gemini:has-key', () => true);
ipcMain.handle('gemini:save-key', () => true);
ipcMain.handle('speech:transcribe', async (_event, payload) => {
  const response = await fetch('https://last-call-ai.rustyyakentertainment.workers.dev/listen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audioBase64: String(payload?.audioBase64 || ''), mimeType: String(payload?.mimeType || 'audio/webm') }), signal: AbortSignal.timeout(25000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || 'Speech service error (' + response.status + ').');
  return String(data.transcript || '').trim();
});

ipcMain.handle('gemini:chat', async (_event, payload) => {
  const response = await fetch(AI_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      character: String(payload?.character || 'Ollie').slice(0, 40),
      message: String(payload?.message || '').slice(0, 1200),
      history: Array.isArray(payload?.history) ? payload.history.slice(-8) : []
    }),
    signal: AbortSignal.timeout(25000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || 'Shared AI server error (' + response.status + ').');
  if (!data.answer) throw new Error('The shared AI server returned no reply.');
  return data.answer;
});

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'media' || permission === 'pointerLock'));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media' || permission === 'pointerLock');
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 640,
    backgroundColor: '#050609', title: 'LAST CALL: THE MISSING CHILD',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadFile('index.html');
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) win.loadFile('index.html'); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
