(function () {
  const { ThemeEngine, HistoryEngine, FileEngine, Util } = window.KakayCore;
  const FE = window.FormulaEngine;
  ThemeEngine.init();

  const DEFAULT_ROWS = 60;
  const DEFAULT_COLS = 20; // A..T

  let workbook = {
    sheets: [makeSheet('Feuille1', DEFAULT_ROWS, DEFAULT_COLS)],
    activeSheet: 0
  };
  let currentFilePath = null;
  let isDirty = false;
  let zoom = 100;
  let selection = { anchor: 'A1', focus: 'A1' }; // sélection rectangulaire
  let editingRef = null;

  // ---------------------------------------------------------------------
  // Annuler / Rétablir (correctif : les boutons existaient mais n'étaient
  // reliés à rien — aucune action ne les déclenchait ni ne les alimentait)
  // ---------------------------------------------------------------------
  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');
  btnUndo.disabled = true;
  btnRedo.disabled = true;
  const history = new HistoryEngine({
    limit: 100,
    onChange: ({ canUndo, canRedo }) => {
      btnUndo.disabled = !canUndo;
      btnRedo.disabled = !canRedo;
    }
  });
  function snapshotNow() { return JSON.stringify(serializeWorkbook()); }
  function pushHistory() { history.push(snapshotNow()); }
  function doUndo() {
    if (!history.canUndo()) return;
    const prev = history.undo(snapshotNow());
    if (prev) { deserializeWorkbook(JSON.parse(prev)); afterHistoryRestore(); }
  }
  function doRedo() {
    if (!history.canRedo()) return;
    const next = history.redo(snapshotNow());
    if (next) { deserializeWorkbook(JSON.parse(next)); afterHistoryRestore(); }
  }
  function afterHistoryRestore() {
    renderGrid(); renderSheetTabs(); syncFormulaBar(); markDirty();
  }

  function makeSheet(name, rows, cols) {
    return { id: Util.uuid(), name, rows, cols, cells: {}, merges: [], charts: [], protected: false, _cache: new Map() };
  }
  function activeSheet() { return workbook.sheets[workbook.activeSheet]; }

  // ---------------------------------------------------------------------
  // Fusion de cellules : utilitaires
  // ---------------------------------------------------------------------
  function mergeAt(sheet, ref) {
    return (sheet.merges || []).find((m) => m.start === ref);
  }
  function mergeCovering(sheet, ref) {
    const p = parseRef(ref);
    return (sheet.merges || []).find((m) => {
      const s = parseRef(m.start);
      return p.row >= s.row && p.row < s.row + m.rows && p.col >= s.col && p.col < s.col + m.cols;
    });
  }
  function isMergeHidden(sheet, ref) {
    const m = mergeCovering(sheet, ref);
    return !!m && m.start !== ref;
  }

  // ---------------------------------------------------------------------
  // Références : util
  // ---------------------------------------------------------------------
  function refOf(col, row) { return FE.colLetter(col) + (row + 1); }
  function parseRef(ref) {
    const m = ref.toUpperCase().replace(/\$/g, '').match(/^([A-Z]+)(\d+)$/);
    if (!m) return { col: 0, row: 0 };
    return { col: FE.colIndex(m[1]), row: parseInt(m[2], 10) - 1 };
  }
  function normalizeRef(ref) { return ref.toUpperCase().replace(/\$/g, ''); }

  // ---------------------------------------------------------------------
  // Moteur de calcul : évaluation avec cache + détection de cycles
  // ---------------------------------------------------------------------
  function computeValue(sheet, ref, visiting) {
    ref = normalizeRef(ref);
    if (visiting.has(ref)) return new Error('#CIRC!');
    if (sheet._cache.has(ref)) return sheet._cache.get(ref);
    const cell = sheet.cells[ref];
    const raw = cell ? cell.raw : '';
    let result;
    if (raw && raw.startsWith('=')) {
      visiting.add(ref);
      const ctx = new FE.EvalContext(
        (r2) => computeValue(sheet, r2, visiting),
        (rangeRef) => getRangeValues(sheet, rangeRef, visiting)
      );
      result = FE.evaluate(raw, ctx);
      visiting.delete(ref);
    } else if (raw === '' || raw === undefined) {
      result = '';
    } else if (/^-?\d+(\.\d+)?$/.test(String(raw).trim())) {
      result = parseFloat(raw);
    } else {
      result = raw;
    }
    sheet._cache.set(ref, result);
    return result;
  }

  function getRangeValues(sheet, rangeRef, visiting) {
    const [a, b] = rangeRef.split(':');
    const pa = parseRef(a), pb = parseRef(b);
    const r0 = Math.min(pa.row, pb.row), r1 = Math.max(pa.row, pb.row);
    const c0 = Math.min(pa.col, pb.col), c1 = Math.max(pa.col, pb.col);
    const rows = [];
    for (let r = r0; r <= r1; r++) {
      const row = [];
      for (let c = c0; c <= c1; c++) row.push(computeValue(sheet, refOf(c, r), visiting));
      rows.push(row);
    }
    return rows;
  }

  function getDisplayValue(sheet, ref) {
    const val = computeValue(sheet, ref, new Set());
    const cell = sheet.cells[normalizeRef(ref)];
    if (val instanceof Error) return val.message;
    return formatValue(val, cell && cell.numFmt);
  }
  function formatValue(val, fmt) {
    if (typeof val !== 'number') return val === undefined ? '' : String(val);
    switch (fmt) {
      case 'number': return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      case 'currency': return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Ar';
      case 'percent': return (val * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %';
      case 'date': { const d = new Date(val); return isNaN(d) ? String(val) : d.toLocaleDateString('fr-FR'); }
      default: return String(val);
    }
  }

  function invalidateSheet(sheet) { sheet._cache.clear(); }

  // ---------------------------------------------------------------------
  // Rendu de la grille
  // ---------------------------------------------------------------------
  const gridEl = document.getElementById('grid');
  function renderGrid() {
    const sheet = activeSheet();
    const frag = document.createDocumentFragment();

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    headRow.appendChild(document.createElement('th'));
    for (let c = 0; c < sheet.cols; c++) {
      const th = document.createElement('th');
      th.textContent = FE.colLetter(c);
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    frag.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (let r = 0; r < sheet.rows; r++) {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.textContent = r + 1;
      tr.appendChild(th);
      for (let c = 0; c < sheet.cols; c++) {
        const ref = refOf(c, r);
        if (isMergeHidden(sheet, ref)) continue; // cellule couverte par une fusion : pas de <td>
        const td = document.createElement('td');
        td.dataset.ref = ref;
        const m = mergeAt(sheet, ref);
        if (m) { td.rowSpan = m.rows; td.colSpan = m.cols; td.classList.add('merged'); }
        const div = document.createElement('div');
        div.className = 'cell';
        applyCellStyle(div, sheet.cells[ref]);
        div.textContent = getDisplayValue(sheet, ref);
        td.appendChild(div);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    frag.appendChild(tbody);
    gridEl.innerHTML = '';
    gridEl.classList.toggle('protected', !!sheet.protected);
    gridEl.appendChild(frag);
    attachGridEvents();
    highlightSelection();
    renderCharts();
  }

  function applyCellStyle(div, cellData) {
    if (!cellData) return;
    if (cellData.bold) div.style.fontWeight = '700';
    if (cellData.italic) div.style.fontStyle = 'italic';
    if (cellData.underline) div.style.textDecoration = 'underline';
    if (cellData.color) div.style.color = cellData.color;
    if (cellData.bg) div.style.background = cellData.bg;
    if (cellData.align) div.classList.add('align-' + cellData.align);
  }

  function attachGridEvents() {
    gridEl.querySelectorAll('td').forEach((td) => {
      td.addEventListener('mousedown', (e) => {
        const ref = td.dataset.ref;
        selection = { anchor: ref, focus: ref };
        commitActiveEdit();
        highlightSelection();
        syncFormulaBar();
        let dragging = true;
        function onMove(ev) {
          const targetTd = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('td[data-ref]');
          if (targetTd && dragging) { selection.focus = targetTd.dataset.ref; highlightSelection(); syncSelSummary(); }
        }
        function onUp() { dragging = false; document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
      td.addEventListener('dblclick', () => startEdit(td.dataset.ref));
    });
  }

  function selectedRefs() {
    const pa = parseRef(selection.anchor), pb = parseRef(selection.focus);
    const r0 = Math.min(pa.row, pb.row), r1 = Math.max(pa.row, pb.row);
    const c0 = Math.min(pa.col, pb.col), c1 = Math.max(pa.col, pb.col);
    const refs = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) refs.push(refOf(c, r));
    return refs;
  }

  function highlightSelection() {
    gridEl.querySelectorAll('td').forEach((td) => td.classList.remove('selected', 'in-range'));
    const refs = selectedRefs();
    refs.forEach((ref) => {
      const td = gridEl.querySelector(`td[data-ref="${ref}"]`);
      if (td) td.classList.add(ref === selection.focus ? 'selected' : 'in-range');
    });
    syncSelSummary();
  }
  function syncSelSummary() {
    const refs = selectedRefs();
    const summary = document.getElementById('sel-summary');
    summary.textContent = refs.length > 1 ? `${selection.anchor}:${selection.focus} (${refs.length} cellules)` : selection.focus;
    document.getElementById('cell-ref').textContent = selection.focus;
  }

  // ---------------------------------------------------------------------
  // Édition de cellule
  // ---------------------------------------------------------------------
  const formulaInput = document.getElementById('formula-input');

  function startEdit(ref, initialChar) {
    if (activeSheet().protected) { flashProtected(); return; }
    commitActiveEdit();
    editingRef = ref;
    const td = gridEl.querySelector(`td[data-ref="${ref}"]`);
    if (!td) return;
    const div = td.querySelector('.cell');
    const cellData = activeSheet().cells[ref];
    div.contentEditable = 'true';
    div.textContent = initialChar !== undefined ? initialChar : (cellData ? cellData.raw || '' : '');
    div.focus();
    // Place le curseur à la fin (plutôt que de tout sélectionner) : si l'édition démarre par
    // une frappe qui remplace l'ancien contenu, cela évite que la touche suivante n'efface à
    // son tour ce premier caractère (par ex. le "=" d'une formule).
    const range = document.createRange();
    range.selectNodeContents(div);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    formulaInput.value = div.textContent;
    div.addEventListener('input', () => { formulaInput.value = div.textContent; }, { once: false });
    div.addEventListener('keydown', onCellEditorKeydown);
  }

  function onCellEditorKeydown(e) {
    if (e.key === 'Enter') { e.preventDefault(); commitActiveEdit(); moveSelection(1, 0); }
    else if (e.key === 'Tab') { e.preventDefault(); commitActiveEdit(); moveSelection(0, 1); }
    else if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
  }

  function commitActiveEdit() {
    if (!editingRef) return;
    const td = gridEl.querySelector(`td[data-ref="${editingRef}"]`);
    if (td) {
      const div = td.querySelector('.cell');
      const raw = div.textContent;
      const sheet = activeSheet();
      const prevRaw = (sheet.cells[normalizeRef(editingRef)] || {}).raw || '';
      if (raw !== prevRaw) pushHistory();
      setCellRaw(editingRef, raw);
      div.contentEditable = 'false';
    }
    editingRef = null;
    renderGrid();
  }
  function cancelEdit() {
    if (!editingRef) return;
    editingRef = null;
    renderGrid();
  }

  function setCellRaw(ref, raw) {
    if (activeSheet().protected) { flashProtected(); return; }
    ref = normalizeRef(ref);
    const sheet = activeSheet();
    if (!sheet.cells[ref]) sheet.cells[ref] = {};
    sheet.cells[ref].raw = raw;
    invalidateSheet(sheet);
    markDirty();
  }
  let protectedFlashTimer = null;
  function flashProtected() {
    const el = document.getElementById('sel-summary');
    clearTimeout(protectedFlashTimer);
    const prev = el.dataset.prevText || el.textContent;
    el.dataset.prevText = prev;
    el.textContent = 'Feuille protégée — déprotégez-la pour modifier';
    el.classList.add('flash-warning');
    protectedFlashTimer = setTimeout(() => { el.textContent = prev; el.classList.remove('flash-warning'); }, 1800);
  }

  function moveSelection(dr, dc) {
    const p = parseRef(selection.focus);
    const sheet = activeSheet();
    const nr = Math.min(sheet.rows - 1, Math.max(0, p.row + dr));
    const nc = Math.min(sheet.cols - 1, Math.max(0, p.col + dc));
    selection = { anchor: refOf(nc, nr), focus: refOf(nc, nr) };
    highlightSelection();
    syncFormulaBar();
  }

  function syncFormulaBar() {
    const cell = activeSheet().cells[selection.focus];
    formulaInput.value = cell ? cell.raw || '' : '';
  }

  formulaInput.addEventListener('focus', () => {
    if (!editingRef) editingRef = selection.focus;
  });
  formulaInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const sheet = activeSheet();
      const prevRaw = (sheet.cells[normalizeRef(selection.focus)] || {}).raw || '';
      if (formulaInput.value !== prevRaw) pushHistory();
      setCellRaw(selection.focus, formulaInput.value);
      editingRef = null;
      renderGrid();
      moveSelection(1, 0);
    } else if (e.key === 'Escape') {
      syncFormulaBar();
      editingRef = null;
    }
  });

  // Navigation clavier quand aucune cellule n'est en édition
  document.addEventListener('keydown', (e) => {
    if (document.activeElement === formulaInput) return;
    if (editingRef && document.activeElement && document.activeElement.isContentEditable) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveWorkbook(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); doUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); doRedo(); return; }
    const map = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Enter: [1, 0], Tab: [0, 1] };
    if (map[e.key]) { e.preventDefault(); moveSelection(...map[e.key]); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      pushHistory();
      selectedRefs().forEach((ref) => setCellRaw(ref, ''));
      renderGrid();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Correctif : sans preventDefault, le navigateur insérait une seconde
      // fois le même caractère juste après notre insertion manuelle
      // (ex. "=A1+B1" devenait "==A1+B1", cassant le calcul entre cellules ;
      // un simple chiffre se retrouvait dupliqué).
      e.preventDefault();
      startEdit(selection.focus, e.key);
    }
  });

  // ---------------------------------------------------------------------
  // Onglets / Ruban
  // ---------------------------------------------------------------------
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.ribbon-panel').forEach((p) => (p.hidden = true));
      tab.classList.add('active');
      document.querySelector(`.ribbon-panel[data-panel="${tab.dataset.tab}"]`).hidden = false;
    });
  });
  document.getElementById('btn-home').addEventListener('click', () => window.kakay.openLauncher());

  const themeBtn = document.getElementById('btn-theme');
  const themeIcon = document.getElementById('theme-icon');
  function syncTheme() { window.KakayIcons.setIcon(themeIcon, ThemeEngine.current() === 'dark' ? 'sun' : 'moon', 16); }
  syncTheme();
  themeBtn.addEventListener('click', () => { ThemeEngine.toggle(); syncTheme(); });

  btnUndo.addEventListener('click', doUndo);
  btnRedo.addEventListener('click', doRedo);

  // Mise en forme des cellules sélectionnées
  function withSelectedCells(fn) {
    if (activeSheet().protected) { flashProtected(); return; }
    pushHistory();
    const sheet = activeSheet();
    selectedRefs().forEach((ref) => {
      if (!sheet.cells[ref]) sheet.cells[ref] = { raw: '' };
      fn(sheet.cells[ref]);
    });
    invalidateSheet(sheet);
    renderGrid();
    markDirty();
  }
  document.querySelectorAll('[data-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.style;
      withSelectedCells((c) => { c[key] = !c[key]; });
    });
  });
  document.querySelectorAll('[data-align]').forEach((btn) => {
    btn.addEventListener('click', () => withSelectedCells((c) => { c.align = btn.dataset.align; }));
  });
  document.getElementById('cell-color').addEventListener('input', (e) => withSelectedCells((c) => { c.color = e.target.value; }));
  document.getElementById('cell-bg').addEventListener('input', (e) => withSelectedCells((c) => { c.bg = e.target.value; }));
  document.getElementById('num-format').addEventListener('change', (e) => withSelectedCells((c) => { c.numFmt = e.target.value; }));
  document.getElementById('clear-format').addEventListener('click', () => withSelectedCells((c) => {
    delete c.bold; delete c.italic; delete c.underline; delete c.color; delete c.bg; delete c.align; delete c.numFmt;
  }));
  const protectBtn = document.getElementById('protect-sheet');
  const protectIcon = protectBtn.querySelector('[data-icon]');
  document.getElementById('protect-sheet').addEventListener('click', () => {
    const sheet = activeSheet();
    sheet.protected = !sheet.protected;
    protectBtn.classList.toggle('active', sheet.protected);
    window.KakayIcons.setIcon(protectIcon, sheet.protected ? 'lock' : 'lock-open', 14);
    renderGrid();
    markDirty();
  });
  document.getElementById('merge-cells').addEventListener('click', () => {
    const sheet = activeSheet();
    if (sheet.protected) { flashProtected(); return; }
    const refs = selectedRefs();
    // Sélection sur l'ancre d'une fusion existante : on défusionne (bascule).
    if (refs.length === 1) {
      const existing = mergeAt(sheet, selection.focus);
      if (existing) {
        pushHistory();
        sheet.merges = sheet.merges.filter((m) => m !== existing);
        renderGrid(); markDirty();
        return;
      }
      return; // une seule cellule, rien à fusionner
    }
    pushHistory();
    const pa = parseRef(selection.anchor), pb = parseRef(selection.focus);
    const r0 = Math.min(pa.row, pb.row), r1 = Math.max(pa.row, pb.row);
    const c0 = Math.min(pa.col, pb.col), c1 = Math.max(pa.col, pb.col);
    const start = refOf(c0, r0);
    // Retire toute fusion existante qui chevauche la nouvelle zone.
    sheet.merges = (sheet.merges || []).filter((m) => {
      const s = parseRef(m.start);
      const overlap = s.row < r1 + 1 && s.row + m.rows > r0 && s.col < c1 + 1 && s.col + m.cols > c0;
      return !overlap;
    });
    sheet.merges.push({ start, rows: r1 - r0 + 1, cols: c1 - c0 + 1 });
    selection = { anchor: start, focus: start };
    renderGrid();
    markDirty();
  });

  // Grille : ajouter lignes / colonnes
  document.getElementById('add-rows').addEventListener('click', () => { pushHistory(); activeSheet().rows += 10; renderGrid(); markDirty(); });
  document.getElementById('add-cols').addEventListener('click', () => { pushHistory(); activeSheet().cols += 5; renderGrid(); markDirty(); });

  // Fonctions
  const fnPicker = document.getElementById('fn-picker');
  FE.functionNames().forEach((name) => {
    const opt = document.createElement('option');
    opt.value = name; opt.textContent = name;
    fnPicker.appendChild(opt);
  });
  document.getElementById('fn-insert').addEventListener('click', () => {
    const name = fnPicker.value;
    startEdit(selection.focus, `=${name}(`);
  });

  // Tri
  document.getElementById('sort-asc').addEventListener('click', () => sortSelection(1));
  document.getElementById('sort-desc').addEventListener('click', () => sortSelection(-1));
  function sortSelection(dir) {
    pushHistory();
    const sheet = activeSheet();
    const pa = parseRef(selection.anchor), pb = parseRef(selection.focus);
    const r0 = Math.min(pa.row, pb.row), r1 = Math.max(pa.row, pb.row);
    const c0 = Math.min(pa.col, pb.col), c1 = Math.max(pa.col, pb.col);
    const rows = [];
    for (let r = r0; r <= r1; r++) {
      const row = [];
      for (let c = c0; c <= c1; c++) row.push(sheet.cells[refOf(c, r)] || { raw: '' });
      rows.push(row);
    }
    const sortCol = 0;
    rows.sort((ra, rb) => {
      const va = parseFloat(ra[sortCol].raw); const vb = parseFloat(rb[sortCol].raw);
      const bothNum = !isNaN(va) && !isNaN(vb);
      const cmp = bothNum ? va - vb : String(ra[sortCol].raw || '').localeCompare(String(rb[sortCol].raw || ''));
      return cmp * dir;
    });
    rows.forEach((row, ri) => row.forEach((cellData, ci) => { sheet.cells[refOf(c0 + ci, r0 + ri)] = { ...cellData }; }));
    invalidateSheet(sheet);
    renderGrid();
    markDirty();
  }

  // Mise en forme conditionnelle (simplifiée : surligne > seuil dans la sélection)
  document.getElementById('cond-format').addEventListener('click', () => {
    const threshold = prompt('Surligner les cellules sélectionnées dont la valeur est supérieure à :', '0');
    if (threshold === null || threshold === '') return;
    pushHistory();
    const t = parseFloat(threshold);
    const sheet = activeSheet();
    selectedRefs().forEach((ref) => {
      const val = computeValue(sheet, ref, new Set());
      if (typeof val === 'number' && val > t) {
        if (!sheet.cells[ref]) sheet.cells[ref] = { raw: '' };
        sheet.cells[ref].bg = '#E8F5FE';
        sheet.cells[ref].color = '#0C7ABF';
      }
    });
    renderGrid();
    markDirty();
  });

  // CSV
  document.getElementById('import-csv').addEventListener('click', async () => {
    const result = await window.kakay.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv', 'tsv'] }] });
    if (result.canceled || !result.filePaths[0]) return;
    const text = await window.kakay.readText(result.filePaths[0]);
    const rows = FileEngine.parseCSV(text, result.filePaths[0].endsWith('.tsv') ? '\t' : ',');
    pushHistory();
    const sheet = activeSheet();
    sheet.cells = {};
    sheet.rows = Math.max(DEFAULT_ROWS, rows.length + 5);
    sheet.cols = Math.max(DEFAULT_COLS, Math.max(...rows.map((r) => r.length)) + 2);
    rows.forEach((row, r) => row.forEach((val, c) => { sheet.cells[refOf(c, r)] = { raw: val }; }));
    invalidateSheet(sheet);
    renderGrid();
    markDirty();
  });
  document.getElementById('export-csv').addEventListener('click', async () => {
    const sheet = activeSheet();
    const rows = [];
    for (let r = 0; r < sheet.rows; r++) {
      const row = [];
      let hasContent = false;
      for (let c = 0; c < sheet.cols; c++) {
        const v = getDisplayValue(sheet, refOf(c, r));
        if (v !== '') hasContent = true;
        row.push(v);
      }
      if (hasContent) rows.push(row);
    }
    const csv = FileEngine.toCSV(rows);
    const result = await window.kakay.showSaveDialog({ defaultPath: (sheet.name || 'feuille') + '.csv', filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (result.canceled || !result.filePath) return;
    await window.kakay.writeText(result.filePath, csv);
  });

  // Graphiques simples (SVG, sur la plage sélectionnée)
  document.getElementById('ins-chart').addEventListener('click', (e) => openChartPopover(e.currentTarget, 'bar'));
  document.getElementById('ins-linechart').addEventListener('click', (e) => openChartPopover(e.currentTarget, 'line'));
  function buildChartSvg(kind, values, w, h) {
    const pad = 24;
    const max = Math.max(1, ...values, ...values.map((v) => -v));
    let svg;
    if (kind === 'bar') {
      const barW = (w - pad * 2) / Math.max(1, values.length);
      const bars = values.map((v, i) => {
        const bh = (Math.abs(v) / max) * (h - pad * 2);
        return `<rect x="${pad + i * barW + 4}" y="${h - pad - bh}" width="${Math.max(1, barW - 8)}" height="${bh}" fill="var(--k-accent-2)" rx="2"/>`;
      }).join('');
      svg = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none"><line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--k-line-strong)"/>${bars}</svg>`;
    } else {
      const stepX = (w - pad * 2) / Math.max(1, values.length - 1);
      const points = values.map((v, i) => `${pad + i * stepX},${h - pad - (Math.abs(v) / max) * (h - pad * 2)}`).join(' ');
      svg = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none"><line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--k-line-strong)"/><polyline points="${points}" fill="none" stroke="var(--k-accent-2)" stroke-width="2.5"/></svg>`;
    }
    return svg;
  }
  function openChartPopover(anchor, kind) {
    closePopovers();
    const sheet = activeSheet();
    const refs = selectedRefs();
    const values = refs.map((ref) => { const v = computeValue(sheet, ref, new Set()); return typeof v === 'number' ? v : 0; });
    const svg = buildChartSvg(kind, values, 420, 220);
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'popover chart-popover';
    pop.style.top = rect.bottom + 6 + 'px';
    pop.style.left = rect.left + 'px';
    pop.innerHTML = `<div style="font-size:11px;color:var(--k-muted);margin-bottom:8px;">Aperçu généré à partir de la sélection (${refs.length} cellule(s))</div>${svg}`;
    const insertBtn = document.createElement('button');
    insertBtn.className = 'btn btn--accent';
    insertBtn.style.width = '100%';
    insertBtn.style.marginTop = '10px';
    insertBtn.textContent = 'Insérer dans la feuille';
    insertBtn.addEventListener('click', () => {
      pushHistory();
      const n = (sheet.charts || []).length;
      sheet.charts = sheet.charts || [];
      sheet.charts.push({
        id: Util.uuid(), kind, refs,
        x: 24 + (n % 5) * 24, y: 24 + (n % 5) * 24,
        w: 340, h: 190
      });
      markDirty();
      renderCharts();
      closePopovers();
    });
    pop.appendChild(insertBtn);
    document.body.appendChild(pop);
    setTimeout(() => document.addEventListener('click', closePopoversOnce), 0);
  }
  function closePopoversOnce(e) { if (!e.target.closest('.popover') && !e.target.closest('#ins-chart') && !e.target.closest('#ins-linechart')) closePopovers(); }
  function closePopovers() { document.querySelectorAll('.popover').forEach((p) => p.remove()); document.removeEventListener('click', closePopoversOnce); }

  // ---------------------------------------------------------------------
  // Graphiques insérés dans la feuille (objets flottants, déplaçables)
  // ---------------------------------------------------------------------
  const chartLayer = document.getElementById('chart-layer');
  function renderCharts() {
    const sheet = activeSheet();
    chartLayer.innerHTML = '';
    (sheet.charts || []).forEach((chart) => {
      const values = chart.refs.map((ref) => { const v = computeValue(sheet, ref, new Set()); return typeof v === 'number' ? v : 0; });
      const box = document.createElement('div');
      box.className = 'sheet-chart';
      box.style.left = chart.x + 'px';
      box.style.top = chart.y + 'px';
      box.style.width = chart.w + 'px';
      box.style.height = chart.h + 'px';
      box.innerHTML = `
        <div class="sheet-chart__head">
          <span class="sheet-chart__title">${chart.kind === 'bar' ? 'Barres' : 'Ligne'}</span>
          <button type="button" class="sheet-chart__close" title="Supprimer">${window.KakayIcons.svg('xmark', { size: 11 })}</button>
        </div>
        <div class="sheet-chart__body">${buildChartSvg(chart.kind, values, chart.w, chart.h - 26)}</div>`;
      box.querySelector('.sheet-chart__close').addEventListener('click', (e) => {
        e.stopPropagation();
        pushHistory();
        sheet.charts = sheet.charts.filter((c) => c.id !== chart.id);
        markDirty();
        renderCharts();
      });
      const head = box.querySelector('.sheet-chart__head');
      head.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const startX = e.clientX, startY = e.clientY;
        const origX = chart.x, origY = chart.y;
        let moved = false;
        function onMove(ev) {
          moved = true;
          chart.x = Math.max(0, origX + (ev.clientX - startX));
          chart.y = Math.max(0, origY + (ev.clientY - startY));
          box.style.left = chart.x + 'px';
          box.style.top = chart.y + 'px';
        }
        function onUp() {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          if (moved) markDirty();
        }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
      chartLayer.appendChild(box);
    });
  }


  // Affichage
  const zoomValueEl = document.getElementById('zoom-value');
  function applyZoom() { gridEl.style.zoom = zoom / 100; zoomValueEl.textContent = zoom + '%'; }
  document.getElementById('zoom-in').addEventListener('click', () => { zoom = Math.min(200, zoom + 10); applyZoom(); });
  document.getElementById('zoom-out').addEventListener('click', () => { zoom = Math.max(50, zoom - 10); applyZoom(); });
  document.getElementById('toggle-gridlines').addEventListener('change', (e) => gridEl.classList.toggle('no-gridlines', !e.target.checked));
  document.getElementById('toggle-headers').addEventListener('change', (e) => gridEl.classList.toggle('no-headers', !e.target.checked));

  // ---------------------------------------------------------------------
  // Feuilles
  // ---------------------------------------------------------------------
  function renderSheetTabs() {
    const list = document.getElementById('sheettabs-list');
    list.innerHTML = '';
    workbook.sheets.forEach((sheet, i) => {
      const btn = document.createElement('button');
      btn.className = 'sheet-tab' + (i === workbook.activeSheet ? ' active' : '');
      btn.textContent = sheet.name;
      btn.addEventListener('click', () => { workbook.activeSheet = i; renderGrid(); renderSheetTabs(); });
      btn.addEventListener('dblclick', () => {
        const name = prompt('Nom de la feuille :', sheet.name);
        if (name) { sheet.name = name; renderSheetTabs(); markDirty(); }
      });
      list.appendChild(btn);
    });
  }
  document.getElementById('add-sheet').addEventListener('click', () => {
    pushHistory();
    const n = workbook.sheets.length + 1;
    workbook.sheets.push(makeSheet('Feuille' + n, DEFAULT_ROWS, DEFAULT_COLS));
    workbook.activeSheet = workbook.sheets.length - 1;
    renderGrid(); renderSheetTabs(); markDirty();
  });

  // ---------------------------------------------------------------------
  // Sauvegarde / ouverture .kcalc
  // ---------------------------------------------------------------------
  const docTitleInput = document.getElementById('doc-title');
  const dirtyDot = document.getElementById('dirty-dot');
  const saveState = document.getElementById('save-state');

  function markDirty() {
    isDirty = true;
    dirtyDot.classList.add('show');
    saveState.textContent = 'Modifications non enregistrées';
    scheduleAutosave();
  }
  const autosaveKey = () => 'kakay:autosave:calc:' + (currentFilePath || 'untitled');
  const scheduleAutosave = Util.debounce(() => {
    localStorage.setItem(autosaveKey(), JSON.stringify({ workbook: serializeWorkbook(), title: docTitleInput.value, at: Date.now() }));
  }, 800);

  function serializeWorkbook() {
    return {
      activeSheet: workbook.activeSheet,
      sheets: workbook.sheets.map((s) => ({ nom: s.name, lignes: s.rows, colonnes: s.cols, cellules: s.cells, fusions: s.merges, graphiques: s.charts, protegee: s.protected }))
    };
  }
  function deserializeWorkbook(data) {
    const sheets = (data.sheets || []).map((s) => {
      const sheet = makeSheet(s.nom || 'Feuille1', s.lignes || DEFAULT_ROWS, s.colonnes || DEFAULT_COLS);
      sheet.cells = s.cellules || {};
      sheet.merges = s.fusions || [];
      sheet.charts = s.graphiques || [];
      sheet.protected = !!s.protegee;
      return sheet;
    });
    workbook = { sheets: sheets.length ? sheets : [makeSheet('Feuille1', DEFAULT_ROWS, DEFAULT_COLS)], activeSheet: data.activeSheet || 0 };
  }

  async function saveWorkbook(forcePicker = false) {
    let filePath = currentFilePath;
    if (!filePath || forcePicker) {
      const result = await window.kakay.showSaveDialog({
        defaultPath: (docTitleInput.value || 'Classeur1') + '.kcalc',
        filters: [{ name: 'Classeur KAKAY (.kcalc)', extensions: ['kcalc'] }]
      });
      if (result.canceled || !result.filePath) return;
      filePath = result.filePath;
    }
    const serialized = serializeWorkbook();
    const bytes = await FileEngine.buildKCalc({
      workbook: { feuilles: serialized.sheets.map((s) => s.nom), feuilleActive: serialized.activeSheet },
      sheets: serialized.sheets,
      styles: {},
      metadata: {
        titre: docTitleInput.value || 'Classeur1', auteur: '', societe: '', description: '', motsCles: [],
        version: 1, dateCreation: new Date().toISOString(), derniereModification: new Date().toISOString()
      },
      settings: FileEngine.defaultCalcSettings()
    });
    await window.kakay.writeBinary(filePath, bytes);
    currentFilePath = filePath;
    isDirty = false;
    dirtyDot.classList.remove('show');
    saveState.textContent = 'Enregistré';
    document.title = `${docTitleInput.value || 'Classeur1'} — Ka Calc`;
    localStorage.removeItem(autosaveKey());
  }
  document.getElementById('btn-save').addEventListener('click', () => saveWorkbook());
  document.getElementById('btn-export').addEventListener('click', () => window.print());

  async function loadFromPath(filePath) {
    currentFilePath = filePath;
    const ext = (await window.kakay.extname(filePath)).toLowerCase();
    if (ext === '.kcalc') {
      const bytes = await window.kakay.readBinary(filePath);
      const doc = await FileEngine.readKCalc(bytes);
      deserializeWorkbook({
        activeSheet: doc.workbook.feuilleActive || 0,
        sheets: doc.sheets.map((s) => ({ nom: s.nom, lignes: s.lignes, colonnes: s.colonnes, cellules: s.cellules, fusions: s.fusions, graphiques: s.graphiques, protegee: s.protegee }))
      });
      docTitleInput.value = doc.metadata.titre || (await window.kakay.basename(filePath));
    } else if (ext === '.csv' || ext === '.tsv') {
      const text = await window.kakay.readText(filePath);
      const rows = FileEngine.parseCSV(text, ext === '.tsv' ? '\t' : ',');
      const sheet = makeSheet('Feuille1', Math.max(DEFAULT_ROWS, rows.length + 5), Math.max(DEFAULT_COLS, (Math.max(0, ...rows.map((r) => r.length))) + 2));
      rows.forEach((row, r) => row.forEach((val, c) => { sheet.cells[refOf(c, r)] = { raw: val }; }));
      workbook = { sheets: [sheet], activeSheet: 0 };
      docTitleInput.value = await window.kakay.basename(filePath);
    } else {
      alert("La lecture de ce format n'est pas encore prise en charge dans cette version de Ka Calc.\nFormats gérés en lecture/écriture : .kcalc, .csv, .tsv");
    }
    document.title = `${docTitleInput.value || 'Classeur1'} — Ka Calc`;
    history.clear();
    renderGrid(); renderSheetTabs();
    isDirty = false; saveState.textContent = 'Enregistré';
  }

  function restoreAutosave() {
    const raw = localStorage.getItem(autosaveKey());
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (!data.workbook) return;
      showRestoreBanner(() => {
        deserializeWorkbook(data.workbook);
        if (data.title) docTitleInput.value = data.title;
        history.clear();
        renderGrid(); renderSheetTabs();
      });
    } catch { /* ignore */ }
  }

  // Bannière non bloquante (plutôt qu'un confirm() natif, qui gèle le fil JS
  // tant qu'il n'est pas fermé — mauvaise expérience et risqué en usage automatisé).
  function showRestoreBanner(onRestore) {
    const bar = document.createElement('div');
    bar.className = 'restore-banner';
    bar.innerHTML = `
      <span>Une version non enregistrée de ce classeur a été retrouvée.</span>
      <button class="btn" id="restore-yes">Restaurer</button>
      <button class="btn" id="restore-no">Ignorer</button>`;
    document.body.appendChild(bar);
    bar.querySelector('#restore-yes').addEventListener('click', () => { onRestore(); bar.remove(); });
    bar.querySelector('#restore-no').addEventListener('click', () => { localStorage.removeItem(autosaveKey()); bar.remove(); });
  }

  docTitleInput.addEventListener('input', () => { document.title = `${docTitleInput.value || 'Classeur1'} — Ka Calc`; markDirty(); });
  window.addEventListener('beforeunload', (e) => { if (isDirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------------
  // Démarrage
  // ---------------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  const openParam = params.get('open');
  if (openParam) loadFromPath(openParam);
  else { restoreAutosave(); renderGrid(); renderSheetTabs(); }
})();
