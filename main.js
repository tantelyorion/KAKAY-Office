// main.js — Processus principal Electron pour KAKAY Office
// Gère les fenêtres (Launcher, Ka Writer, Ka Calc), les dialogues natifs
// et les échanges IPC avec le Core Engine côté renderer.

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs/promises');

const isMac = process.platform === 'darwin';
const windows = new Set();

function baseWindowOptions(extra = {}) {
  return {
    width: 1280,
    height: 820,
    minWidth: 860,
    minHeight: 560,
    backgroundColor: '#FFFFFF',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    ...extra
  };
}

function createLauncherWindow() {
  const win = new BrowserWindow(baseWindowOptions({ width: 980, height: 660, minWidth: 700, minHeight: 480 }));
  win.loadFile(path.join(__dirname, 'src/launcher/index.html'));
  win.once('ready-to-show', () => win.show());
  windows.add(win);
  win.on('closed', () => windows.delete(win));
  return win;
}

function createWriterWindow(filePath) {
  const win = new BrowserWindow(baseWindowOptions());
  const query = filePath ? `?open=${encodeURIComponent(filePath)}` : '';
  win.loadFile(path.join(__dirname, 'src/writer/index.html'), { search: query.replace('?', '') });
  win.once('ready-to-show', () => win.show());
  windows.add(win);
  win.on('closed', () => windows.delete(win));
  return win;
}

function createCalcWindow(filePath) {
  const win = new BrowserWindow(baseWindowOptions());
  const query = filePath ? `?open=${encodeURIComponent(filePath)}` : '';
  win.loadFile(path.join(__dirname, 'src/calc/index.html'), { search: query.replace('?', '') });
  win.once('ready-to-show', () => win.show());
  windows.add(win);
  win.on('closed', () => windows.delete(win));
  return win;
}

function createMathWindow(filePath) {
  const win = new BrowserWindow(baseWindowOptions());
  const query = filePath ? `?open=${encodeURIComponent(filePath)}` : '';
  win.loadFile(path.join(__dirname, 'src/math/index.html'), { search: query.replace('?', '') });
  win.once('ready-to-show', () => win.show());
  windows.add(win);
  win.on('closed', () => windows.delete(win));
  return win;
}

function createSliderWindow(filePath) {
  const win = new BrowserWindow(baseWindowOptions());
  const query = filePath ? `?open=${encodeURIComponent(filePath)}` : '';
  win.loadFile(path.join(__dirname, 'src/slider/index.html'), { search: query.replace('?', '') });
  win.once('ready-to-show', () => win.show());
  windows.add(win);
  win.on('closed', () => windows.delete(win));
  return win;
}

function createPdfWindow(filePath) {
  const win = new BrowserWindow(baseWindowOptions());
  const query = filePath ? `?open=${encodeURIComponent(filePath)}` : '';
  win.loadFile(path.join(__dirname, 'src/pdf/index.html'), { search: query.replace('?', '') });
  win.once('ready-to-show', () => win.show());
  windows.add(win);
  win.on('closed', () => windows.delete(win));
  return win;
}

function createAgendaWindow(filePath) {
  const win = new BrowserWindow(baseWindowOptions());
  const query = filePath ? `?open=${encodeURIComponent(filePath)}` : '';
  win.loadFile(path.join(__dirname, 'src/agenda/index.html'), { search: query.replace('?', '') });
  win.once('ready-to-show', () => win.show());
  windows.add(win);
  win.on('closed', () => windows.delete(win));
  return win;
}

function openPathInProperApp(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const calcExts = ['.kcalc', '.csv', '.tsv', '.xlsx', '.xls', '.ods'];
  const mathExts = ['.kmath'];
  const slideExts = ['.kslide'];
  const pdfExts = ['.pdf'];
  const agendaExts = ['.kagenda'];
  if (calcExts.includes(ext)) createCalcWindow(filePath);
  else if (mathExts.includes(ext)) createMathWindow(filePath);
  else if (slideExts.includes(ext)) createSliderWindow(filePath);
  else if (pdfExts.includes(ext)) createPdfWindow(filePath);
  else if (agendaExts.includes(ext)) createAgendaWindow(filePath);
  else createWriterWindow(filePath);
}

// ---------- Menu applicatif ----------
function buildMenu() {
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'Fichier',
      submenu: [
        { label: 'Nouveau document (Ka Writer)', accelerator: 'CmdOrCtrl+N', click: () => createWriterWindow() },
        { label: 'Nouveau classeur (Ka Calc)', accelerator: 'CmdOrCtrl+Shift+N', click: () => createCalcWindow() },
        { label: 'Nouvelle feuille de calculs (Ka Math)', click: () => createMathWindow() },
        { label: 'Nouveau diaporama (Ka Slider)', click: () => createSliderWindow() },
        { label: 'Nouveau document PDF (Ka PDF)', click: () => createPdfWindow() },
        { label: 'Nouvel agenda (Ka Agenda)', click: () => createAgendaWindow() },
        { type: 'separator' },
        {
          label: 'Ouvrir…',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const { canceled, filePaths } = await dialog.showOpenDialog({
              properties: ['openFile'],
              filters: [
                { name: 'Documents KAKAY', extensions: ['kdoc', 'kcalc', 'kmath', 'kslide', 'kagenda', 'pdf'] },
                { name: 'Tous les fichiers', extensions: ['*'] }
              ]
            });
            if (!canceled && filePaths[0]) openPathInProperApp(filePaths[0]);
          }
        },
        { type: 'separator' },
        { label: 'Accueil KAKAY Office', click: () => createLauncherWindow() },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Édition',
      submenu: [
        { role: 'undo', label: 'Annuler' },
        { role: 'redo', label: 'Rétablir' },
        { type: 'separator' },
        { role: 'cut', label: 'Couper' },
        { role: 'copy', label: 'Copier' },
        { role: 'paste', label: 'Coller' },
        { role: 'selectAll', label: 'Tout sélectionner' }
      ]
    },
    {
      label: 'Affichage',
      submenu: [
        { role: 'reload', label: 'Recharger' },
        { role: 'toggleDevTools', label: 'Outils de développement' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Zoom réel' },
        { role: 'zoomIn', label: 'Zoom avant' },
        { role: 'zoomOut', label: 'Zoom arrière' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Plein écran' }
      ]
    },
    {
      label: 'Aide',
      submenu: [
        {
          label: 'À propos de KAKAY Office',
          click: () => dialog.showMessageBox({
            title: 'KAKAY Office',
            message: 'KAKAY Office ' + app.getVersion(),
            detail: 'Une suite bureautique moderne, rapide et 100% hors ligne.\nKa Writer • Ka Calc • Ka Math • Ka Slider • Ka PDF • Ka Agenda'
          })
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  buildMenu();
  createLauncherWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createLauncherWindow();
  });
});

app.on('window-all-closed', () => {
  if (!isMac) app.quit();
});

// ---------- IPC : navigation entre applications ----------
ipcMain.handle('app:open-writer', (_e, filePath) => { createWriterWindow(filePath); });
ipcMain.handle('app:open-calc', (_e, filePath) => { createCalcWindow(filePath); });
ipcMain.handle('app:open-math', (_e, filePath) => { createMathWindow(filePath); });
ipcMain.handle('app:open-slider', (_e, filePath) => { createSliderWindow(filePath); });
ipcMain.handle('app:open-pdf', (_e, filePath) => { createPdfWindow(filePath); });
ipcMain.handle('app:open-agenda', (_e, filePath) => { createAgendaWindow(filePath); });
ipcMain.handle('app:open-launcher', () => { createLauncherWindow(); });
ipcMain.handle('app:get-version', () => app.getVersion());
ipcMain.handle('app:open-external', (_e, url) => shell.openExternal(url));

// ---------- IPC : dialogues fichiers ----------
ipcMain.handle('dialog:open', async (_e, options) => {
  const result = await dialog.showOpenDialog(options || {});
  return result;
});

ipcMain.handle('dialog:save', async (_e, options) => {
  const result = await dialog.showSaveDialog(options || {});
  return result;
});

// ---------- IPC : lecture / écriture fichiers ----------
ipcMain.handle('fs:readBinary', async (_e, filePath) => {
  const buf = await fs.readFile(filePath);
  return buf; // Buffer sérialisé automatiquement -> Uint8Array côté renderer
});

ipcMain.handle('fs:writeBinary', async (_e, filePath, data) => {
  await fs.writeFile(filePath, Buffer.from(data));
  return true;
});

ipcMain.handle('fs:readText', async (_e, filePath) => {
  return fs.readFile(filePath, 'utf-8');
});

ipcMain.handle('fs:writeText', async (_e, filePath, text) => {
  await fs.writeFile(filePath, text, 'utf-8');
  return true;
});

ipcMain.handle('fs:basename', (_e, filePath) => path.basename(filePath));
ipcMain.handle('fs:extname', (_e, filePath) => path.extname(filePath));
