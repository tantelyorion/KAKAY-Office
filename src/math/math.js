(function () {
  const { ThemeEngine, FileEngine, Util } = window.KakayCore;
  ThemeEngine.init();

  const canvas = document.getElementById('math-canvas');
  const page = document.getElementById('page');
  const docTitleInput = document.getElementById('doc-title');
  const dirtyDot = document.getElementById('dirty-dot');
  const saveState = document.getElementById('save-state');
  const eqCountEl = document.getElementById('eq-count');

  let currentFilePath = null;
  let isDirty = false;
  let zoom = 100;

  // ---------------------------------------------------------------------
  // Thème / navigation
  // ---------------------------------------------------------------------
  document.getElementById('btn-home').addEventListener('click', () => window.kakay.openLauncher());
  const themeBtn = document.getElementById('btn-theme');
  const themeIcon = document.getElementById('theme-icon');
  function syncTheme() { window.KakayIcons.setIcon(themeIcon, ThemeEngine.current() === 'dark' ? 'sun' : 'moon', 16); }
  syncTheme();
  themeBtn.addEventListener('click', () => { ThemeEngine.toggle(); syncTheme(); });

  // ---------------------------------------------------------------------
  // Suivi de sélection (même principe que Ka Writer) : nécessaire car
  // cliquer sur un bouton du ruban fait perdre le curseur dans le canevas.
  // ---------------------------------------------------------------------
  let savedRange = null;
  function trackSelection() {
    const sel = window.getSelection();
    if (sel.rangeCount && canvas.contains(sel.anchorNode)) savedRange = sel.getRangeAt(0).cloneRange();
  }
  canvas.addEventListener('keyup', trackSelection);
  canvas.addEventListener('mouseup', trackSelection);
  canvas.addEventListener('blur', trackSelection);

  function focusCanvasSelection() {
    canvas.focus();
    const sel = window.getSelection();
    if (savedRange && canvas.contains(savedRange.startContainer)) {
      sel.removeAllRanges(); sel.addRange(savedRange); return;
    }
    if (sel.rangeCount && canvas.contains(sel.anchorNode)) return;
    const r = document.createRange();
    r.selectNodeContents(canvas);
    r.collapse(false);
    sel.removeAllRanges(); sel.addRange(r);
    savedRange = r.cloneRange();
  }

  // ---------------------------------------------------------------------
  // Équations : ajout de ligne
  // ---------------------------------------------------------------------
  function newEquationLine(focus = true) {
    const id = 'ph-' + Util.uuid().slice(0, 8);
    const div = document.createElement('div');
    div.className = 'eq-line';
    div.innerHTML = `<math><mrow id="${id}">&#8203;</mrow></math>`;
    canvas.appendChild(div);
    if (focus) {
      const el = document.getElementById(id);
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(r);
      savedRange = r.cloneRange();
      canvas.focus();
    }
    updateCounts();
    return div;
  }
  document.getElementById('new-eq').addEventListener('click', () => { newEquationLine(); markDirty(); });

  // ---------------------------------------------------------------------
  // Insertion de gabarits MathML
  // ---------------------------------------------------------------------
  function insertTemplate(html, focusId) {
    focusEditorOrCreateLine();
    document.execCommand('insertHTML', false, html);
    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) {
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(r);
        savedRange = r.cloneRange();
      }
    }
    markDirty();
  }
  function focusEditorOrCreateLine() {
    if (!canvas.querySelector('.eq-line')) { newEquationLine(false); }
    focusCanvasSelection();
  }
  function ph() { return 'ph-' + Util.uuid().slice(0, 8); }

  const TEMPLATES = {
    frac: () => { const a = ph(), b = ph(); return { html: `<mfrac><mrow id="${a}">&#8203;</mrow><mrow id="${b}">&#8203;</mrow></mfrac>`, focus: a }; },
    sup: () => { const a = ph(), b = ph(); return { html: `<msup><mrow id="${a}">&#8203;</mrow><mrow id="${b}">&#8203;</mrow></msup>`, focus: a }; },
    sub: () => { const a = ph(), b = ph(); return { html: `<msub><mrow id="${a}">&#8203;</mrow><mrow id="${b}">&#8203;</mrow></msub>`, focus: a }; },
    sqrt: () => { const a = ph(); return { html: `<msqrt><mrow id="${a}">&#8203;</mrow></msqrt>`, focus: a }; },
    nroot: () => { const a = ph(), b = ph(); return { html: `<mroot><mrow id="${a}">&#8203;</mrow><mrow id="${b}">n</mrow></mroot>`, focus: a }; },
    sum: () => { const a = ph(), b = ph(), c = ph(); return { html: `<mrow><munderover><mo>&#8721;</mo><mrow id="${b}">i=1</mrow><mrow id="${c}">n</mrow></munderover><mrow id="${a}">&#8203;</mrow></mrow>`, focus: a }; },
    prod: () => { const a = ph(), b = ph(), c = ph(); return { html: `<mrow><munderover><mo>&#8719;</mo><mrow id="${b}">i=1</mrow><mrow id="${c}">n</mrow></munderover><mrow id="${a}">&#8203;</mrow></mrow>`, focus: a }; },
    int: () => { const a = ph(), b = ph(), c = ph(); return { html: `<mrow><msubsup><mo>&#8747;</mo><mrow id="${b}">a</mrow><mrow id="${c}">b</mrow></msubsup><mrow id="${a}">&#8203;</mrow></mrow>`, focus: a }; },
    lim: () => { const a = ph(), b = ph(); return { html: `<mrow><munder><mo>lim</mo><mrow id="${b}">x&#8594;0</mrow></munder><mrow id="${a}">&#8203;</mrow></mrow>`, focus: a }; }
  };
  document.querySelectorAll('[data-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = TEMPLATES[btn.dataset.tpl]();
      insertTemplate(t.html, t.focus);
    });
  });

  // ---------------------------------------------------------------------
  // Matrice (nombre de lignes / colonnes saisi directement)
  // ---------------------------------------------------------------------
  document.getElementById('ins-matrix').addEventListener('click', (e) => openMatrixPicker(e.currentTarget));
  function openMatrixPicker(anchor) {
    closePopovers();
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'popover';
    pop.style.top = rect.bottom + 6 + 'px';
    pop.style.left = rect.left + 'px';
    pop.innerHTML = `
      <div class="matrix-manual">
        <div class="matrix-manual__row">
          <label>Lignes <input type="number" id="mat-rows" min="1" max="8" value="2" /></label>
          <label>Colonnes <input type="number" id="mat-cols" min="1" max="8" value="2" /></label>
        </div>
        <button class="btn btn--accent" id="mat-insert" type="button">Insérer la matrice</button>
      </div>`;
    document.body.appendChild(pop);
    pop.querySelector('#mat-insert').addEventListener('click', () => {
      const rows = Math.max(1, Math.min(8, parseInt(pop.querySelector('#mat-rows').value, 10) || 1));
      const cols = Math.max(1, Math.min(8, parseInt(pop.querySelector('#mat-cols').value, 10) || 1));
      insertMatrix(rows, cols);
      closePopovers();
    });
    setTimeout(() => document.addEventListener('click', closePopoversOnce), 0);
  }
  function insertMatrix(rows, cols) {
    let firstId = null;
    let mtable = '<mrow><mo>(</mo><mtable>';
    for (let r = 0; r < rows; r++) {
      mtable += '<mtr>';
      for (let c = 0; c < cols; c++) {
        const id = ph();
        if (!firstId) firstId = id;
        mtable += `<mtd><mrow id="${id}">&#8203;</mrow></mtd>`;
      }
      mtable += '</mtr>';
    }
    mtable += '</mtable><mo>)</mo></mrow>';
    insertTemplate(mtable, firstId);
  }

  // ---------------------------------------------------------------------
  // Symboles & lettres grecques
  // ---------------------------------------------------------------------
  const SYMBOL_GROUPS = [
    { label: 'Grec minuscules', symbols: ['α', 'β', 'γ', 'δ', 'ε', 'θ', 'λ', 'μ', 'π', 'ρ', 'σ', 'τ', 'φ', 'ψ', 'ω'] },
    { label: 'Grec majuscules', symbols: ['Γ', 'Δ', 'Θ', 'Λ', 'Ξ', 'Π', 'Σ', 'Φ', 'Ψ', 'Ω'] },
    { label: 'Opérateurs', symbols: ['±', '∓', '×', '÷', '·', '∘', '∗', '⊕', '⊗'] },
    { label: 'Relations', symbols: ['=', '≠', '≈', '≡', '<', '>', '≤', '≥', '≪', '≫', '∝'] },
    { label: 'Ensembles', symbols: ['∈', '∉', '⊂', '⊆', '∪', '∩', '∅', '∀', '∃', 'ℝ', 'ℕ', 'ℤ', 'ℚ', 'ℂ'] },
    { label: 'Divers', symbols: ['∞', '∇', '∂', '°', '′', '″', '→', '⇒', '⇔', '√'] }
  ];
  document.getElementById('btn-symbols').addEventListener('click', (e) => openSymbolPicker(e.currentTarget));
  function openSymbolPicker(anchor) {
    closePopovers();
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'popover symbol-popover';
    pop.style.top = rect.bottom + 6 + 'px';
    pop.style.left = rect.left + 'px';
    SYMBOL_GROUPS.forEach((group) => {
      const title = document.createElement('div');
      title.className = 'symbol-popover__label';
      title.textContent = group.label;
      pop.appendChild(title);
      const row = document.createElement('div');
      row.className = 'symbol-popover__row';
      group.symbols.forEach((s) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'symbol-btn';
        btn.textContent = s;
        btn.addEventListener('click', () => {
          focusEditorOrCreateLine();
          document.execCommand('insertText', false, s);
          markDirty();
          closePopovers();
        });
        row.appendChild(btn);
      });
      pop.appendChild(row);
    });
    document.body.appendChild(pop);
    setTimeout(() => document.addEventListener('click', closePopoversOnce), 0);
  }
  function closePopoversOnce(e) { if (!e.target.closest('.popover')) closePopovers(); }
  function closePopovers() { document.querySelectorAll('.popover').forEach((p) => p.remove()); document.removeEventListener('click', closePopoversOnce); }

  // ---------------------------------------------------------------------
  // Zoom
  // ---------------------------------------------------------------------
  const zoomValue = document.getElementById('zoom-value');
  function applyZoom() { page.style.transform = `scale(${zoom / 100})`; zoomValue.textContent = zoom + '%'; }
  document.getElementById('zoom-in').addEventListener('click', () => { zoom = Math.min(200, zoom + 10); applyZoom(); });
  document.getElementById('zoom-out').addEventListener('click', () => { zoom = Math.max(50, zoom - 10); applyZoom(); });

  // ---------------------------------------------------------------------
  // Comptage
  // ---------------------------------------------------------------------
  function updateCounts() {
    const n = canvas.querySelectorAll('.eq-line').length;
    eqCountEl.textContent = `${n} équation${n === 1 ? '' : 's'}`;
  }

  // ---------------------------------------------------------------------
  // État modifié + autosauvegarde
  // ---------------------------------------------------------------------
  const autosaveKey = () => 'kakay:autosave:math:' + (currentFilePath || 'untitled');
  function markDirty() {
    isDirty = true;
    dirtyDot.classList.add('show');
    saveState.textContent = 'Modifications non enregistrées';
    updateCounts();
    scheduleAutosave();
  }
  const scheduleAutosave = Util.debounce(() => {
    localStorage.setItem(autosaveKey(), JSON.stringify({ html: canvas.innerHTML, title: docTitleInput.value, at: Date.now() }));
  }, 800);
  canvas.addEventListener('input', markDirty);
  docTitleInput.addEventListener('input', () => {
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Math`;
    markDirty();
  });

  function restoreAutosave() {
    const raw = localStorage.getItem(autosaveKey());
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (!data.html) return;
      showRestoreBanner(() => {
        canvas.innerHTML = data.html;
        if (data.title) docTitleInput.value = data.title;
        updateCounts();
      });
    } catch { /* ignore */ }
  }
  function showRestoreBanner(onRestore) {
    const bar = document.createElement('div');
    bar.className = 'restore-banner';
    bar.innerHTML = `
      <span>Une version non enregistrée de ce document a été retrouvée.</span>
      <button class="btn" id="restore-yes">Restaurer</button>
      <button class="btn" id="restore-no">Ignorer</button>`;
    document.body.appendChild(bar);
    bar.querySelector('#restore-yes').addEventListener('click', () => { onRestore(); bar.remove(); });
    bar.querySelector('#restore-no').addEventListener('click', () => { localStorage.removeItem(autosaveKey()); bar.remove(); });
  }

  // ---------------------------------------------------------------------
  // Enregistrement / ouverture .kmath
  // ---------------------------------------------------------------------
  async function saveDocument(forcePicker = false) {
    let filePath = currentFilePath;
    if (!filePath || forcePicker) {
      const result = await window.kakay.showSaveDialog({
        defaultPath: (docTitleInput.value || 'Sans titre') + '.kmath',
        filters: [{ name: 'Document KAKAY Math (.kmath)', extensions: ['kmath'] }]
      });
      if (result.canceled || !result.filePath) return;
      filePath = result.filePath;
    }
    const bytes = await FileEngine.buildKMath({
      content: { html: canvas.innerHTML },
      metadata: {
        titre: docTitleInput.value || 'Sans titre', auteur: '', societe: '', description: '', motsCles: [],
        version: 1, dateCreation: new Date().toISOString(), derniereModification: new Date().toISOString()
      }
    });
    await window.kakay.writeBinary(filePath, bytes);
    currentFilePath = filePath;
    isDirty = false;
    dirtyDot.classList.remove('show');
    saveState.textContent = 'Enregistré';
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Math`;
    localStorage.removeItem(autosaveKey());
  }
  document.getElementById('btn-save').addEventListener('click', () => saveDocument());
  document.getElementById('btn-export').addEventListener('click', () => window.print());

  async function loadFromPath(filePath) {
    currentFilePath = filePath;
    const ext = (await window.kakay.extname(filePath)).toLowerCase();
    if (ext === '.kmath') {
      const bytes = await window.kakay.readBinary(filePath);
      const doc = await FileEngine.readKMath(bytes);
      canvas.innerHTML = (doc.content && doc.content.html) || '';
      docTitleInput.value = doc.metadata.titre || (await window.kakay.basename(filePath));
    } else {
      alert("La lecture de ce format n'est pas prise en charge dans cette version de Ka Math.\nFormat géré : .kmath");
    }
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Math`;
    updateCounts();
    isDirty = false;
    saveState.textContent = 'Enregistré';
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveDocument(); }
  });
  window.addEventListener('beforeunload', (e) => { if (isDirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------------
  // Démarrage
  // ---------------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  const openParam = params.get('open');
  if (openParam) {
    loadFromPath(openParam);
  } else {
    restoreAutosave();
    if (!canvas.querySelector('.eq-line')) newEquationLine(true);
  }
  updateCounts();
})();
