const { app, BrowserWindow, session, ipcMain, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const keyFile = () => path.join(app.getPath('userData'), 'gemini-key.dat');
function readGeminiKey() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    return safeStorage.decryptString(fs.readFileSync(keyFile()));
  } catch { return null; }
}
ipcMain.handle('gemini:has-key', () => Boolean(readGeminiKey()));
ipcMain.handle('gemini:save-key', (_event, key) => {
  if (typeof key !== 'string' || !key.trim()) throw new Error('Please enter a valid API key.');
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure Windows storage is unavailable on this PC.');
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(keyFile(), safeStorage.encryptString(key.trim()));
  return true;
});
ipcMain.handle('gemini:chat', async (_event, payload) => {
  const key = readGeminiKey();
  if (!key) throw new Error('Gemini API key is not set. Start a conversation again to add it.');
  const character = String(payload?.character || 'Ollie').slice(0, 40);
  const playerText = String(payload?.message || '').slice(0, 2000);
  const history = Array.isArray(payload?.history) ? payload.history.slice(-12).map(m => ({
    role: m.role === 'model' ? 'model' : 'user',
    parts: [{ text: String(m.text || '').slice(0, 2000) }]
  })) : [];
  const personalities = {
    'Ollie': 'Friendly, playful, welcoming, but occasionally unsettling. He knows fragments about the missing child and hides things behind jokes.',
    'Mr. Wicks': 'Formal, authoritative, controlled, protective of the establishment. Speaks precisely and dislikes questions about the incident.',
    'Mozzy': 'Energetic, food-obsessed, funny and unpredictable. Has a humanoid body and a pizza head. Sometimes blurts out unsettling clues.',
    'Razzle': 'A mysterious solar-eclipse performer. Quiet, cryptic, poetic, and makes strange observations about light and shadows.',
    'Vox': 'Humanoid, confident, charismatic and slightly manipulative. Chooses words carefully and may try to steer the player.',
    'Tumble': 'Excitable, curious and sometimes nervous. Speaks in short bursts and is easily startled.'
  };
  const system = 'You are ' + character + ', an animatronic performer in LAST CALL: THE MISSING CHILD, a tense first-person survival horror game set in the abandoned Wonderbite Pizza & Play. Personality: ' + (personalities[character] || personalities.Ollie) + ' Stay in character. Respond naturally to the player, not with numbered choices. Keep replies concise (usually 1-4 sentences). You may reveal clues gradually, react to the player\'s words, and refer to established conversation context. Do not claim to see or hear anything beyond what the player tells you. Keep the horror atmospheric, not gratuitously graphic. Never break character unless asked about game controls.';
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(key), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [...history, { role: 'user', parts: [{ text: playerText }] }], generationConfig: { temperature: 0.9, maxOutputTokens: 180 } })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || 'Gemini request failed (' + response.status + ').');
  const answer = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
  if (!answer) throw new Error('Gemini returned an empty reply. Please try again.');
  return answer;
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
