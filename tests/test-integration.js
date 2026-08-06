const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// Enregistre les mêmes handlers IPC que main.js (ce script de test est un point
// d'entrée séparé et ne passe donc pas par main.js).
ipcMain.handle('dialog:save', async (_e, options) => {
  // Pour le test : évite d'invoquer le vrai dialogue natif (impossible à piloter en headless).
  if (process.env.TEST_FORCE_SAVE_PATH) return { canceled: false, filePath: process.env.TEST_FORCE_SAVE_PATH };
  return dialog.showSaveDialog(options || {});
});
ipcMain.handle('dialog:open', async (_e, options) => dialog.showOpenDialog(options || {}));
ipcMain.handle('fs:readBinary', async (_e, p) => fs.promises.readFile(p));
ipcMain.handle('fs:writeBinary', async (_e, p, data) => { await fs.promises.writeFile(p, Buffer.from(data)); return true; });
ipcMain.handle('fs:readText', async (_e, p) => fs.promises.readFile(p, 'utf-8'));
ipcMain.handle('fs:writeText', async (_e, p, text) => { await fs.promises.writeFile(p, text, 'utf-8'); return true; });
ipcMain.handle('fs:basename', (_e, p) => path.basename(p));
ipcMain.handle('fs:extname', (_e, p) => path.extname(p));
ipcMain.handle('app:open-launcher', () => {});

const TEST_FILE = path.join(__dirname, '.tmp-test.kcalc');
if (fs.existsSync(TEST_FILE)) fs.unlinkSync(TEST_FILE);

function log(...args) {
  const line = args.map(String).join(' ');
  console.log(line);
  fs.appendFileSync(path.join(__dirname, '.tmp-test.log'), line + '\n');
}

app.whenReady().then(async () => {
  log('ready');
  const win = new BrowserWindow({ width: 1280, height: 820, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true } });
  win.webContents.on('did-fail-load', (e, code, desc) => log('did-fail-load', code, desc));
  win.webContents.on('console-message', (e, level, message) => log('CONSOLE:', message));
  try { await win.loadFile(path.join(__dirname, '..', 'src/calc/index.html')); }
  catch (e) { log('loadFile error, retrying...', e.message); await new Promise((r) => setTimeout(r, 1000)); await win.loadFile(path.join(__dirname, '..', 'src/calc/index.html')); }
  log('calc window loaded');

  // 1) Simuler une vraie saisie clavier : A1=5, A2=7, A3==A1+A2*2
  await win.webContents.executeJavaScript(`
    (function(){
      function click(ref){ document.querySelector('td[data-ref="'+ref+'"]').dispatchEvent(new MouseEvent('mousedown', {bubbles:true})); document.dispatchEvent(new MouseEvent('mouseup', {bubbles:true})); }
      // Dispatcher un vrai KeyboardEvent ne déclenche pas l'insertion de texte native dans un
      // contenteditable (comportement volontaire des navigateurs). On simule donc la frappe en
      // déclenchant la première touche (qui ouvre l'édition, comme un vrai clavier), puis on insère
      // le reste via execCommand('insertText'), qui déclenche les mêmes événements 'input' qu'une frappe réelle.
      function type(text){
        document.dispatchEvent(new KeyboardEvent('keydown', {key: text[0], bubbles:true}));
        if (text.length > 1) document.execCommand('insertText', false, text.slice(1));
      }
      function enter(){ document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true})); }
      click('A1'); type('5'); enter();
      click('A2'); type('7'); enter();
      click('A3'); type('=A1+A2*2'); enter();
    })();
  `);

  log('typing simulated');
  const debugInfo = await win.webContents.executeJavaScript(`
    JSON.stringify({
      a1: document.querySelector('td[data-ref="A1"] .cell').textContent,
      a2: document.querySelector('td[data-ref="A2"] .cell').textContent,
      a3: document.querySelector('td[data-ref="A3"] .cell').textContent
    })
  `);
  log('Détail A1/A2/A3 =>', debugInfo);

  // 2) Sauvegarder via le bouton réel (le chemin est fourni par la variable d'env ci-dessus,
  // interceptée côté process principal — impossible de patcher window.kakay, qui est gelé par contextBridge)
  process.env.TEST_FORCE_SAVE_PATH = TEST_FILE;
  const saveResult = await win.webContents.executeJavaScript(`
    (function(){ document.getElementById('btn-save').click(); return 'clicked'; })();
  `);
  log('save button click =>', saveResult);
  await new Promise((r) => setTimeout(r, 1500));
  log('Fichier .kcalc créé :', fs.existsSync(TEST_FILE), fs.existsSync(TEST_FILE) ? fs.statSync(TEST_FILE).size + ' octets' : '');

  // 3) Rouvrir le fichier dans une nouvelle fenêtre via ?open=... (chemin réel de chargement de l'app)
  const win2 = new BrowserWindow({ width: 1280, height: 820, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true } });
  await win2.loadFile(path.join(__dirname, '..', 'src/calc/index.html'), { search: 'open=' + encodeURIComponent(TEST_FILE) });
  await new Promise((r) => setTimeout(r, 500));
  const a3Reloaded = await win2.webContents.executeJavaScript(`document.querySelector('td[data-ref="A3"] .cell').textContent`);
  const a1Reloaded = await win2.webContents.executeJavaScript(`document.querySelector('td[data-ref="A1"] .cell').textContent`);
  log('Après réouverture — A1 (attendu 5) =>', a1Reloaded, ' | A3 (attendu 19) =>', a3Reloaded);

  // 4) Ka Writer : frappe réelle + gras + sauvegarde
  const TEST_KDOC = path.join(__dirname, '.tmp-test.kdoc');
  if (fs.existsSync(TEST_KDOC)) fs.unlinkSync(TEST_KDOC);
  const win3 = new BrowserWindow({ width: 1280, height: 820, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true } });
  await win3.loadFile(path.join(__dirname, '..', 'src/writer/index.html'));
  await win3.webContents.executeJavaScript(`
    (function(){
      const ed = document.getElementById('editor');
      ed.focus();
      document.execCommand('insertText', false, 'Bonjour KAKAY Office');
      document.execCommand('selectAll', false, null);
      document.execCommand('bold', false, null);
    })();
  `);
  const writerHtml = await win3.webContents.executeJavaScript(`document.getElementById('editor').innerHTML`);
  log('Contenu Ka Writer après frappe+gras =>', writerHtml);
  process.env.TEST_FORCE_SAVE_PATH = TEST_KDOC;
  await win3.webContents.executeJavaScript(`document.getElementById('btn-save').click();`);
  await new Promise((r) => setTimeout(r, 1500));
  log('Fichier .kdoc créé :', fs.existsSync(TEST_KDOC), fs.existsSync(TEST_KDOC) ? fs.statSync(TEST_KDOC).size + ' octets' : '');

  const win4 = new BrowserWindow({ width: 1280, height: 820, show: true, webPreferences: { preload: path.join(__dirname, '..', 'preload.js'), contextIsolation: true } });
  await win4.loadFile(path.join(__dirname, '..', 'src/writer/index.html'), { search: 'open=' + encodeURIComponent(TEST_KDOC) });
  await new Promise((r) => setTimeout(r, 500));
  const reloadedHtml = await win4.webContents.executeJavaScript(`document.getElementById('editor').innerHTML`);
  log('Contenu Ka Writer après réouverture =>', reloadedHtml);

  [TEST_FILE, TEST_KDOC].forEach((f) => { try { fs.unlinkSync(f); } catch {} });
  app.quit();
});
