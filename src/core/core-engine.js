/* core-engine.js — Moteur commun partagé par Ka Writer et Ka Calc.
 * Regroupe : Theme Engine, File Engine (formats .kdoc / .kcalc), History Engine,
 * et quelques utilitaires (uuid, debounce, formatage).
 * Chargé en <script> classique : expose window.KakayCore
 */
(function (global) {
  'use strict';

  // ============================= Theme Engine =============================
  const ThemeEngine = {
    STORAGE_KEY: 'kakay:theme',
    init() {
      const saved = localStorage.getItem(this.STORAGE_KEY) || 'light';
      this.apply(saved, false);
    },
    apply(mode, persist = true) {
      document.documentElement.classList.toggle('dark', mode === 'dark');
      document.documentElement.dataset.theme = mode;
      if (persist) localStorage.setItem(this.STORAGE_KEY, mode);
      global.dispatchEvent(new CustomEvent('kakay:theme-changed', { detail: { mode } }));
    },
    toggle() {
      const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
      this.apply(next);
      return next;
    },
    current() {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
  };

  // ============================= History Engine =============================
  // Pile Annuler / Rétablir générique, basée sur des snapshots sérialisables.
  class HistoryEngine {
    constructor({ limit = 200, onChange = null } = {}) {
      this.limit = limit;
      this.undoStack = [];
      this.redoStack = [];
      this.onChange = onChange;
      this._suspended = false;
    }
    push(snapshot) {
      if (this._suspended) return;
      this.undoStack.push(snapshot);
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.redoStack.length = 0;
      this._notify();
    }
    undo(currentSnapshot) {
      if (!this.canUndo()) return null;
      const prev = this.undoStack.pop();
      this.redoStack.push(currentSnapshot);
      this._notify();
      return prev;
    }
    redo(currentSnapshot) {
      if (!this.canRedo()) return null;
      const next = this.redoStack.pop();
      this.undoStack.push(currentSnapshot);
      this._notify();
      return next;
    }
    canUndo() { return this.undoStack.length > 0; }
    canRedo() { return this.redoStack.length > 0; }
    clear() { this.undoStack.length = 0; this.redoStack.length = 0; this._notify(); }
    withSuspended(fn) {
      this._suspended = true;
      try { fn(); } finally { this._suspended = false; }
    }
    _notify() {
      if (this.onChange) this.onChange({ canUndo: this.canUndo(), canRedo: this.canRedo() });
    }
  }

  // ============================= File Engine =============================
  // Lecture/écriture des formats natifs .kdoc et .kcalc (archives ZIP + JSON),
  // conformes à la spécification KAKAY Office.
  const FileEngine = {
    KDOC_VERSION: 1,
    KCALC_VERSION: 1,

    _emptyMetadata(title) {
      const now = new Date().toISOString();
      return {
        titre: title || 'Sans titre',
        auteur: '',
        societe: '',
        description: '',
        motsCles: [],
        version: 1,
        dateCreation: now,
        derniereModification: now
      };
    },

    /** Construit un fichier .kdoc (Uint8Array) à partir d'un contenu Ka Writer */
    async buildKDoc({ content, styles, metadata, settings, previewPngDataUrl }) {
      const zip = new JSZip();
      zip.file('content.json', JSON.stringify(content ?? {}, null, 2));
      zip.file('styles.json', JSON.stringify(styles ?? {}, null, 2));
      zip.file('metadata.json', JSON.stringify(metadata ?? this._emptyMetadata(), null, 2));
      zip.file('settings.json', JSON.stringify(settings ?? this.defaultWriterSettings(), null, 2));
      zip.folder('images');
      zip.folder('media');
      zip.folder('fonts');
      if (previewPngDataUrl) {
        zip.file('preview.png', previewPngDataUrl.split(',')[1] || '', { base64: true });
      }
      return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    },

    /** Lit un fichier .kdoc (Uint8Array/ArrayBuffer) et retourne son contenu structuré */
    async readKDoc(bytes) {
      const zip = await JSZip.loadAsync(bytes);
      const readJson = async (name, fallback) => {
        const file = zip.file(name);
        if (!file) return fallback;
        try { return JSON.parse(await file.async('string')); } catch { return fallback; }
      };
      return {
        content: await readJson('content.json', {}),
        styles: await readJson('styles.json', {}),
        metadata: await readJson('metadata.json', this._emptyMetadata()),
        settings: await readJson('settings.json', this.defaultWriterSettings())
      };
    },

    defaultWriterSettings() {
      return {
        taillePapier: 'A4',
        orientation: 'portrait',
        marges: { haut: 25, bas: 25, gauche: 25, droite: 25 },
        langue: 'fr',
        zoom: 100
      };
    },

    /** Construit un fichier .kcalc (Uint8Array) à partir d'un classeur Ka Calc */
    async buildKCalc({ workbook, sheets, styles, metadata, settings }) {
      const zip = new JSZip();
      zip.file('workbook.json', JSON.stringify(workbook ?? {}, null, 2));
      const sheetsFolder = zip.folder('sheets');
      (sheets || []).forEach((sheet, i) => {
        sheetsFolder.file(`sheet${i + 1}.json`, JSON.stringify(sheet, null, 2));
      });
      zip.file('styles.json', JSON.stringify(styles ?? {}, null, 2));
      zip.file('metadata.json', JSON.stringify(metadata ?? this._emptyMetadata(), null, 2));
      zip.file('settings.json', JSON.stringify(settings ?? this.defaultCalcSettings(), null, 2));
      return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    },

    async readKCalc(bytes) {
      const zip = await JSZip.loadAsync(bytes);
      const readJson = async (name, fallback) => {
        const file = zip.file(name);
        if (!file) return fallback;
        try { return JSON.parse(await file.async('string')); } catch { return fallback; }
      };
      const workbook = await readJson('workbook.json', { feuilles: ['Feuille1'] });
      const sheetFiles = Object.keys(zip.files)
        .filter((n) => /^sheets\/sheet\d+\.json$/.test(n))
        .sort((a, b) => {
          const na = parseInt(a.match(/\d+/)[0], 10);
          const nb = parseInt(b.match(/\d+/)[0], 10);
          return na - nb;
        });
      const sheets = [];
      for (const name of sheetFiles) {
        sheets.push(JSON.parse(await zip.file(name).async('string')));
      }
      return {
        workbook,
        sheets: sheets.length ? sheets : [{ nom: 'Feuille1', cellules: {} }],
        styles: await readJson('styles.json', {}),
        metadata: await readJson('metadata.json', this._emptyMetadata()),
        settings: await readJson('settings.json', this.defaultCalcSettings())
      };
    },

    defaultCalcSettings() {
      return { langue: 'fr', zoom: 100, ligneEntete: true, colonneEntete: true };
    },

    /** Construit un fichier .kmath (Uint8Array) à partir d'un document Ka Math */
    async buildKMath({ content, metadata }) {
      const zip = new JSZip();
      zip.file('content.json', JSON.stringify(content ?? {}, null, 2));
      zip.file('metadata.json', JSON.stringify(metadata ?? this._emptyMetadata(), null, 2));
      return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    },
    async readKMath(bytes) {
      const zip = await JSZip.loadAsync(bytes);
      const readJson = async (name, fallback) => {
        const file = zip.file(name);
        if (!file) return fallback;
        try { return JSON.parse(await file.async('string')); } catch { return fallback; }
      };
      return {
        content: await readJson('content.json', { equations: [] }),
        metadata: await readJson('metadata.json', this._emptyMetadata())
      };
    },

    /** Construit un fichier .kslide (Uint8Array) à partir d'un diaporama Ka Slider */
    async buildKSlide({ deck, metadata, settings }) {
      const zip = new JSZip();
      zip.file('deck.json', JSON.stringify(deck ?? { slides: [] }, null, 2));
      zip.file('metadata.json', JSON.stringify(metadata ?? this._emptyMetadata(), null, 2));
      zip.file('settings.json', JSON.stringify(settings ?? this.defaultSlideSettings(), null, 2));
      return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    },
    async readKSlide(bytes) {
      const zip = await JSZip.loadAsync(bytes);
      const readJson = async (name, fallback) => {
        const file = zip.file(name);
        if (!file) return fallback;
        try { return JSON.parse(await file.async('string')); } catch { return fallback; }
      };
      return {
        deck: await readJson('deck.json', { slides: [] }),
        metadata: await readJson('metadata.json', this._emptyMetadata()),
        settings: await readJson('settings.json', this.defaultSlideSettings())
      };
    },
    defaultSlideSettings() {
      return { langue: 'fr', ratio: '16:9' };
    },

    /** Construit un fichier .kagenda (Uint8Array) à partir des événements Ka Agenda */
    async buildKAgenda({ events, metadata }) {
      const zip = new JSZip();
      zip.file('events.json', JSON.stringify(events ?? [], null, 2));
      zip.file('metadata.json', JSON.stringify(metadata ?? this._emptyMetadata(), null, 2));
      return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    },
    async readKAgenda(bytes) {
      const zip = await JSZip.loadAsync(bytes);
      const readJson = async (name, fallback) => {
        const file = zip.file(name);
        if (!file) return fallback;
        try { return JSON.parse(await file.async('string')); } catch { return fallback; }
      };
      return {
        events: await readJson('events.json', []),
        metadata: await readJson('metadata.json', this._emptyMetadata())
      };
    },

    /** Convertit un CSV en tableau de tableaux */
    parseCSV(text, delimiter = ',') {
      const rows = [];
      let row = [], field = '', inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
          if (c === '"') {
            if (text[i + 1] === '"') { field += '"'; i++; }
            else inQuotes = false;
          } else field += c;
        } else if (c === '"') inQuotes = true;
        else if (c === delimiter) { row.push(field); field = ''; }
        else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
        else if (c === '\r') { /* ignore */ }
        else field += c;
      }
      if (field.length || row.length) { row.push(field); rows.push(row); }
      return rows;
    },

    toCSV(rows, delimiter = ',') {
      return rows.map((r) => r.map((cell) => {
        const s = String(cell ?? '');
        return /["\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(delimiter)).join('\n');
    }
  };

  // ============================= Utilitaires =============================
  const Util = {
    uuid() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    },
    debounce(fn, wait = 300) {
      let t;
      return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), wait);
      };
    },
    colLetter(index) {
      // 0 -> A, 25 -> Z, 26 -> AA ...
      let n = index, s = '';
      do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
      return s;
    },
    colIndex(letters) {
      let n = 0;
      for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
      return n - 1;
    },
    formatBytes(n) {
      if (n < 1024) return n + ' o';
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' Ko';
      return (n / (1024 * 1024)).toFixed(2) + ' Mo';
    }
  };

  global.KakayCore = { ThemeEngine, HistoryEngine, FileEngine, Util };
})(window);
