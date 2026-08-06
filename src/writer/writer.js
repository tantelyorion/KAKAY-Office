(function () {
  const { ThemeEngine, HistoryEngine, FileEngine, Util } = window.KakayCore;
  ThemeEngine.init();

  const editor = document.getElementById('editor');
  const page = document.getElementById('page');
  const docTitleInput = document.getElementById('doc-title');
  const dirtyDot = document.getElementById('dirty-dot');
  const saveState = document.getElementById('save-state');

  let currentFilePath = null;
  let isDirty = false;
  let zoom = 100;
  let footnoteCounter = 0;

  // ---------------------------------------------------------------------
  // Suivi de sélection + focus fiable avant toute insertion
  // ---------------------------------------------------------------------
  // Correctif : cliquer sur un bouton du ruban (donc hors de la zone
  // éditable) fait perdre le curseur / la sélection du navigateur. Un simple
  // editor.focus() ne suffit pas à la restaurer : insertHTML/execCommand
  // échouaient alors silencieusement (cas rencontré avec l'insertion
  // d'image, de tableau, de lien, etc.). On mémorise la dernière position
  // valide dans l'éditeur, et on la restaure (ou on recrée un curseur en
  // fin de document) juste avant chaque insertion.
  let savedRange = null;
  function trackSelection() {
    const sel = window.getSelection();
    if (sel.rangeCount && editor.contains(sel.anchorNode)) {
      savedRange = sel.getRangeAt(0).cloneRange();
    }
  }
  editor.addEventListener('keyup', trackSelection);
  editor.addEventListener('mouseup', trackSelection);
  editor.addEventListener('blur', trackSelection);

  function focusEditorSelection() {
    editor.focus();
    const sel = window.getSelection();
    if (savedRange && editor.contains(savedRange.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRange);
      return;
    }
    if (sel.rangeCount && editor.contains(sel.anchorNode)) return; // sélection déjà valide
    // Aucune sélection exploitable : on place le curseur en fin de document.
    const r = document.createRange();
    r.selectNodeContents(editor);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
    savedRange = r.cloneRange();
  }

  // ---------------------------------------------------------------------
  // Onglets du ruban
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

  // ---------------------------------------------------------------------
  // Thème
  // ---------------------------------------------------------------------
  const themeBtn = document.getElementById('btn-theme');
  const themeIcon = document.getElementById('theme-icon');
  function syncTheme() { window.KakayIcons.setIcon(themeIcon, ThemeEngine.current() === 'dark' ? 'sun' : 'moon', 16); }
  syncTheme();
  themeBtn.addEventListener('click', () => { ThemeEngine.toggle(); syncTheme(); });

  // ---------------------------------------------------------------------
  // Commandes de mise en forme (execCommand — suffisant pour un éditeur riche léger)
  // ---------------------------------------------------------------------
  document.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      focusEditorSelection();
      document.execCommand(btn.dataset.cmd, false, null);
      markDirty();
      refreshToolbarState();
    });
  });

  document.getElementById('font-family').addEventListener('change', (e) => {
    focusEditorSelection();
    document.execCommand('fontName', false, e.target.value);
    markDirty();
  });
  document.getElementById('font-size').addEventListener('change', (e) => {
    focusEditorSelection();
    // execCommand fontSize ne prend que 1-7 -> on applique une taille CSS via span
    wrapSelectionWithStyle(`font-size:${e.target.value}pt`);
    markDirty();
  });
  document.getElementById('text-color').addEventListener('input', (e) => {
    focusEditorSelection();
    document.execCommand('foreColor', false, e.target.value);
    markDirty();
  });
  document.getElementById('hl-color').addEventListener('input', (e) => {
    focusEditorSelection();
    document.execCommand('hiliteColor', false, e.target.value);
    markDirty();
  });
  document.getElementById('block-style').addEventListener('change', (e) => {
    focusEditorSelection();
    document.execCommand('formatBlock', false, e.target.value);
    markDirty();
  });

  function wrapSelectionWithStyle(style) {
    const sel = window.getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const span = document.createElement('span');
    span.setAttribute('style', style);
    try {
      range.surroundContents(span);
    } catch {
      const content = range.extractContents();
      span.appendChild(content);
      range.insertNode(span);
    }
    sel.removeAllRanges();
    const newRange = document.createRange();
    newRange.selectNodeContents(span);
    sel.addRange(newRange);
  }

  function refreshToolbarState() {
    const states = { bold: 'bold', italic: 'italic', underline: 'underline', strikeThrough: 'strikeThrough' };
    Object.entries(states).forEach(([cmd, key]) => {
      const btn = document.querySelector(`[data-cmd="${cmd}"]`);
      if (btn) btn.classList.toggle('active', document.queryCommandState(key));
    });
  }
  editor.addEventListener('keyup', refreshToolbarState);
  editor.addEventListener('mouseup', refreshToolbarState);

  // ---------------------------------------------------------------------
  // Insertion : tableau
  // ---------------------------------------------------------------------
  document.getElementById('ins-table').addEventListener('click', (e) => openTablePicker(e.currentTarget));
  function openTablePicker(anchor) {
    closePopovers();
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'popover';
    pop.style.top = rect.bottom + 6 + 'px';
    pop.style.left = rect.left + 'px';
    const grid = document.createElement('div');
    grid.className = 'grid-picker';
    const label = document.createElement('div');
    label.className = 'grid-picker-label';
    label.textContent = '1 × 1';
    const ROWS = 6, COLS = 8;
    for (let r = 1; r <= ROWS; r++) {
      for (let c = 1; c <= COLS; c++) {
        const cell = document.createElement('div');
        cell.dataset.r = r; cell.dataset.c = c;
        cell.addEventListener('mouseenter', () => {
          grid.querySelectorAll('div').forEach((d) => {
            d.classList.toggle('on', +d.dataset.r <= r && +d.dataset.c <= c);
          });
          label.textContent = `${r} × ${c}`;
          rowsInput.value = r; colsInput.value = c;
        });
        cell.addEventListener('click', () => { insertTable(r, c); closePopovers(); });
        grid.appendChild(cell);
      }
    }
    pop.appendChild(grid);
    pop.appendChild(label);

    // Méthode simple : saisir directement le nombre de lignes / colonnes
    // (la grille ci-dessus est limitée à 8 × 6 — utile pour les tableaux plus grands).
    const manual = document.createElement('div');
    manual.className = 'table-manual';
    manual.innerHTML = `
      <div class="table-manual__row">
        <label>Lignes <input type="number" id="table-rows-input" min="1" max="100" value="3" /></label>
        <label>Colonnes <input type="number" id="table-cols-input" min="1" max="26" value="3" /></label>
      </div>
      <button class="btn btn--accent" id="table-manual-insert" type="button">Insérer le tableau</button>`;
    pop.appendChild(manual);
    const rowsInput = manual.querySelector('#table-rows-input');
    const colsInput = manual.querySelector('#table-cols-input');
    manual.querySelector('#table-manual-insert').addEventListener('click', () => {
      const r = Math.max(1, Math.min(100, parseInt(rowsInput.value, 10) || 1));
      const c = Math.max(1, Math.min(26, parseInt(colsInput.value, 10) || 1));
      insertTable(r, c);
      closePopovers();
    });

    document.body.appendChild(pop);
    setTimeout(() => document.addEventListener('click', closePopoversOnce), 0);
  }
  function closePopoversOnce(e) {
    if (!e.target.closest('.popover')) closePopovers();
  }
  function closePopovers() {
    document.querySelectorAll('.popover').forEach((p) => p.remove());
    document.removeEventListener('click', closePopoversOnce);
  }
  function insertTable(rows, cols) {
    let html = '<table>';
    for (let r = 0; r < rows; r++) {
      html += '<tr>' + Array(cols).fill('<td>&nbsp;</td>').join('') + '</tr>';
    }
    html += '</table><p><br></p>';
    focusEditorSelection();
    document.execCommand('insertHTML', false, html);
    markDirty();
  }

  // ---------------------------------------------------------------------
  // Insertion : image
  // ---------------------------------------------------------------------
  document.getElementById('ins-image').addEventListener('click', async () => {
    const result = await window.kakay.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }]
    });
    if (result.canceled || !result.filePaths[0]) return;
    const filePath = result.filePaths[0];
    const bytes = await window.kakay.readBinary(filePath);
    const ext = (await window.kakay.extname(filePath)).replace('.', '') || 'png';
    const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const b64 = arrayBufferToBase64(bytes);
    const dataUrl = `data:${mime};base64,${b64}`;
    focusEditorSelection();
    document.execCommand('insertHTML', false, `<img src="${dataUrl}" alt="image" data-mime="${mime}"/>`);
    markDirty();
  });

  function arrayBufferToBase64(buf) {
    let binary = '';
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  // ---------------------------------------------------------------------
  // Insertion : lien
  // ---------------------------------------------------------------------
  document.getElementById('ins-link').addEventListener('click', () => {
    const url = prompt('Adresse du lien (https://…) :');
    if (!url) return;
    focusEditorSelection();
    document.execCommand('createLink', false, url);
    markDirty();
  });

  // ---------------------------------------------------------------------
  // Insertion : saut de page / ligne / symbole
  // ---------------------------------------------------------------------
  document.getElementById('ins-pagebreak').addEventListener('click', () => {
    focusEditorSelection();
    document.execCommand('insertHTML', false, '<div class="page-break"></div><p><br></p>');
    markDirty();
  });
  document.getElementById('ins-hr').addEventListener('click', () => {
    focusEditorSelection();
    document.execCommand('insertHorizontalRule', false, null);
    markDirty();
  });
  document.getElementById('ins-symbol').addEventListener('click', (e) => openSymbolPicker(e.currentTarget));
  const SYMBOL_GROUPS = [
    { label: 'Courants', symbols: ['©', '®', '™', '§', '¶', '•', '†', '‡', '…', '№'] },
    { label: 'Monnaies', symbols: ['€', '£', '¥', '$', '¢', 'Ar', '₽', '₹'] },
    { label: 'Mathématiques', symbols: ['±', '×', '÷', '≈', '≠', '≤', '≥', '∞', '√', '∑', 'π', 'Δ'] },
    { label: 'Flèches', symbols: ['←', '→', '↑', '↓', '↔', '⇒', '⇔'] },
    { label: 'Ponctuation', symbols: ['«', '»', '“', '”', '‘', '’', '—', '–'] }
  ];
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
          focusEditorSelection();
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

  // ---------------------------------------------------------------------
  // Insertion : formes
  // ---------------------------------------------------------------------
  const SHAPES = {
    'shape-square': { label: 'Rectangle', svg: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="4" y="4" width="92" height="92" fill="#1D9BF0" fill-opacity="0.18" stroke="#1D9BF0" stroke-width="4"/></svg>' },
    'shape-circle': { label: 'Ellipse', svg: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><ellipse cx="50" cy="50" rx="46" ry="46" fill="#1D9BF0" fill-opacity="0.18" stroke="#1D9BF0" stroke-width="4"/></svg>' },
    'shape-triangle': { label: 'Triangle', svg: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,4 96,96 4,96" fill="#1D9BF0" fill-opacity="0.18" stroke="#1D9BF0" stroke-width="4" stroke-linejoin="round"/></svg>' },
    'shape-line': { label: 'Ligne', svg: '<svg viewBox="0 0 100 30" preserveAspectRatio="none"><line x1="4" y1="15" x2="96" y2="15" stroke="#1D9BF0" stroke-width="4" stroke-linecap="round"/></svg>' },
    'shape-arrow': { label: 'Flèche', svg: '<svg viewBox="0 0 100 40" preserveAspectRatio="none"><line x1="4" y1="20" x2="80" y2="20" stroke="#1D9BF0" stroke-width="4" stroke-linecap="round"/><polygon points="72,8 96,20 72,32" fill="#1D9BF0"/></svg>' }
  };
  document.getElementById('ins-shape').addEventListener('click', (e) => openShapePicker(e.currentTarget));
  function openShapePicker(anchor) {
    closePopovers();
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'popover shape-popover';
    pop.style.top = rect.bottom + 6 + 'px';
    pop.style.left = rect.left + 'px';
    Object.entries(SHAPES).forEach(([key, shape]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shape-btn';
      btn.innerHTML = `${window.KakayIcons.svg(key, { size: 22 })}<span>${shape.label}</span>`;
      btn.addEventListener('click', () => { insertShape(key); closePopovers(); });
      pop.appendChild(btn);
    });
    document.body.appendChild(pop);
    setTimeout(() => document.addEventListener('click', closePopoversOnce), 0);
  }
  function insertShape(key) {
    const shape = SHAPES[key];
    if (!shape) return;
    const isLine = key === 'shape-line' || key === 'shape-arrow';
    const w = isLine ? 220 : 160;
    const h = isLine ? 60 : 160;
    // resize:both (natif, sans JS) permet de redimensionner la forme en la
    // sélectionnant puis en tirant sur le coin inférieur droit.
    const html = `<div class="doc-shape" contenteditable="false" style="width:${w}px;height:${h}px;">${shape.svg}</div>`;
    focusEditorSelection();
    document.execCommand('insertHTML', false, html);
    markDirty();
  }

  // ---------------------------------------------------------------------
  // Table des matières (générée à partir des titres H1/H2/H3)
  // ---------------------------------------------------------------------
  document.getElementById('ins-toc').addEventListener('click', () => {
    const headings = editor.querySelectorAll('h1, h2, h3');
    const items = [];
    headings.forEach((h, i) => {
      const id = h.id || `heading-${i}-${Util.uuid().slice(0, 6)}`;
      h.id = id;
      items.push({ level: h.tagName === 'H1' ? 1 : h.tagName === 'H2' ? 2 : 3, text: h.textContent, id });
    });
    const list = items.length
      ? items.map((it) => `<li data-level="${it.level}"><a href="#${it.id}">${escapeHtml(it.text) || '(sans titre)'}</a></li>`).join('')
      : '<li>Ajoutez des titres (Titre 1/2/3) pour générer la table des matières.</li>';
    const html = `<div class="toc-block" contenteditable="false"><div class="toc-block__title">Table des matières</div><ul>${list}</ul></div><p><br></p>`;
    focusEditorSelection();
    document.execCommand('insertHTML', false, html);
    markDirty();
  });

  // ---------------------------------------------------------------------
  // Notes de bas de page
  // ---------------------------------------------------------------------
  document.getElementById('ins-footnote').addEventListener('click', () => {
    const text = prompt('Texte de la note de bas de page :');
    if (text === null) return;
    footnoteCounter += 1;
    const n = footnoteCounter;
    focusEditorSelection();
    document.execCommand('insertHTML', false, `<sup class="footnote-ref" data-note="${n}">${n}</sup>`);
    const footnotes = document.getElementById('footnotes');
    footnotes.hidden = false;
    let ol = footnotes.querySelector('ol');
    if (!ol) {
      footnotes.innerHTML = '<strong>Notes</strong><ol></ol>';
      ol = footnotes.querySelector('ol');
    }
    const li = document.createElement('li');
    li.textContent = text;
    ol.appendChild(li);
    markDirty();
  });

  // ---------------------------------------------------------------------
  // Mise en page : papier / marges / en-têtes / pieds de page
  // ---------------------------------------------------------------------
  const PAPER_SIZES = { A4: { w: 210, h: 297 }, Letter: { w: 216, h: 279 }, A5: { w: 148, h: 210 } };
  const MARGINS = { normal: 25, narrow: 12.5, wide: 38 };
  let paperState = { size: 'A4', orientation: 'portrait', margin: 'normal' };

  function applyPaper() {
    const dims = PAPER_SIZES[paperState.size];
    const w = paperState.orientation === 'portrait' ? dims.w : dims.h;
    const h = paperState.orientation === 'portrait' ? dims.h : dims.w;
    page.style.width = w + 'mm';
    page.style.minHeight = h + 'mm';
    page.style.padding = MARGINS[paperState.margin] + 'mm';
  }
  document.getElementById('paper-size').addEventListener('change', (e) => { paperState.size = e.target.value; applyPaper(); markDirty(); });
  document.getElementById('paper-orientation').addEventListener('change', (e) => { paperState.orientation = e.target.value; applyPaper(); markDirty(); });
  document.getElementById('margins-preset').addEventListener('change', (e) => { paperState.margin = e.target.value; applyPaper(); markDirty(); });

  document.getElementById('show-header').addEventListener('change', (e) => {
    document.getElementById('page-header').hidden = !e.target.checked; markDirty();
  });
  document.getElementById('show-footer').addEventListener('change', (e) => {
    document.getElementById('page-footer').hidden = !e.target.checked; markDirty();
  });
  document.getElementById('show-pagenum').addEventListener('change', (e) => {
    const footer = document.getElementById('page-footer');
    if (e.target.checked) {
      footer.hidden = false;
      document.getElementById('show-footer').checked = true;
      if (!footer.querySelector('.pagenum-tag')) {
        footer.insertAdjacentHTML('beforeend', '<span class="pagenum-tag" contenteditable="false"> — Page 1</span>');
      }
    }
    markDirty();
  });

  // ---------------------------------------------------------------------
  // Affichage : zoom / règle / marques / plein écran
  // ---------------------------------------------------------------------
  const zoomValue = document.getElementById('zoom-value');
  function applyZoom() {
    page.style.transform = `scale(${zoom / 100})`;
    zoomValue.textContent = zoom + '%';
  }
  document.getElementById('zoom-in').addEventListener('click', () => { zoom = Math.min(200, zoom + 10); applyZoom(); });
  document.getElementById('zoom-out').addEventListener('click', () => { zoom = Math.max(50, zoom - 10); applyZoom(); });
  document.getElementById('toggle-ruler').addEventListener('change', (e) => {
    document.getElementById('ruler').style.display = e.target.checked ? '' : 'none';
  });
  document.getElementById('toggle-formatting').addEventListener('change', (e) => {
    editor.classList.toggle('show-marks', e.target.checked);
  });
  document.getElementById('btn-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  });

  // ---------------------------------------------------------------------
  // Recherche / Remplacement
  // ---------------------------------------------------------------------
  const findbar = document.getElementById('findbar');
  const findInput = document.getElementById('find-input');
  const replaceInput = document.getElementById('replace-input');
  const findCount = document.getElementById('find-count');
  let matches = [], matchIndex = -1;

  document.getElementById('btn-find').addEventListener('click', () => { findbar.hidden = false; findInput.focus(); });
  document.getElementById('find-close').addEventListener('click', () => { findbar.hidden = true; clearHighlights(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); findbar.hidden = false; findInput.focus(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveDocument(); }
  });
  findInput.addEventListener('input', () => runSearch());
  document.getElementById('find-next').addEventListener('click', () => stepMatch(1));
  document.getElementById('find-prev').addEventListener('click', () => stepMatch(-1));
  document.getElementById('replace-one').addEventListener('click', () => replaceCurrent());
  document.getElementById('replace-all').addEventListener('click', () => replaceAll());

  function clearHighlights() {
    editor.querySelectorAll('mark.search-hit').forEach((m) => {
      const parent = m.parentNode;
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    });
    matches = []; matchIndex = -1; findCount.textContent = '';
  }
  function runSearch() {
    clearHighlights();
    const q = findInput.value;
    if (!q) return;
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    let n;
    while ((n = walker.nextNode())) textNodes.push(n);
    textNodes.forEach((node) => {
      const text = node.nodeValue;
      const lower = text.toLowerCase();
      const ql = q.toLowerCase();
      let idx = 0, found = false, frag = document.createDocumentFragment();
      let pos;
      while ((pos = lower.indexOf(ql, idx)) !== -1) {
        found = true;
        frag.appendChild(document.createTextNode(text.slice(idx, pos)));
        const mark = document.createElement('mark');
        mark.className = 'search-hit';
        mark.textContent = text.slice(pos, pos + q.length);
        frag.appendChild(mark);
        matches.push(mark);
        idx = pos + q.length;
      }
      if (found) {
        frag.appendChild(document.createTextNode(text.slice(idx)));
        node.parentNode.replaceChild(frag, node);
      }
    });
    findCount.textContent = matches.length ? `${matches.length} résultat(s)` : 'Aucun résultat';
    if (matches.length) { matchIndex = 0; focusMatch(); }
  }
  function stepMatch(dir) {
    if (!matches.length) return;
    matchIndex = (matchIndex + dir + matches.length) % matches.length;
    focusMatch();
  }
  function focusMatch() {
    matches.forEach((m) => (m.style.background = ''));
    const m = matches[matchIndex];
    if (!m) return;
    m.style.background = 'var(--k-accent-2)';
    m.scrollIntoView({ block: 'center', behavior: 'smooth' });
    findCount.textContent = `${matchIndex + 1} / ${matches.length}`;
  }
  function replaceCurrent() {
    if (!matches.length || matchIndex < 0) return;
    matches[matchIndex].textContent = replaceInput.value;
    matches[matchIndex].classList.remove('search-hit');
    markDirty();
    runSearch();
  }
  function replaceAll() {
    if (!matches.length) return;
    const val = replaceInput.value;
    matches.forEach((m) => { m.textContent = val; });
    markDirty();
    clearHighlights();
    findInput.value = '';
  }

  // ---------------------------------------------------------------------
  // Comptage mots / caractères / pages (estimation)
  // ---------------------------------------------------------------------
  const wordCountEl = document.getElementById('word-count');
  const charCountEl = document.getElementById('char-count');
  const pageCountEl = document.getElementById('page-count');
  function updateCounts() {
    const text = editor.innerText.trim();
    const words = text.length ? text.split(/\s+/).length : 0;
    wordCountEl.textContent = `${words} mot${words === 1 ? '' : 's'}`;
    charCountEl.textContent = `${text.length} caractère${text.length === 1 ? '' : 's'}`;
    const pxHeight = editor.scrollHeight;
    const approxPageHeight = (page.clientHeight || 1123);
    const pages = Math.max(1, Math.ceil(pxHeight / approxPageHeight));
    pageCountEl.textContent = `${pages} page${pages === 1 ? '' : 's'}`;
  }

  // ---------------------------------------------------------------------
  // État "modifié" + auto-enregistrement (récupération après fermeture inattendue)
  // ---------------------------------------------------------------------
  const history = new HistoryEngine({ limit: 100 });
  const autosaveKey = () => 'kakay:autosave:writer:' + (currentFilePath || 'untitled');

  function markDirty() {
    isDirty = true;
    dirtyDot.classList.add('show');
    saveState.textContent = 'Modifications non enregistrées';
    updateCounts();
    scheduleAutosave();
  }
  const scheduleAutosave = Util.debounce(() => {
    localStorage.setItem(autosaveKey(), JSON.stringify({
      html: editor.innerHTML,
      title: docTitleInput.value,
      at: Date.now()
    }));
  }, 800);

  editor.addEventListener('input', markDirty);
  document.getElementById('page-header').addEventListener('input', markDirty);
  document.getElementById('page-footer').addEventListener('input', markDirty);
  docTitleInput.addEventListener('input', () => {
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Writer`;
    markDirty();
  });

  function restoreAutosave() {
    const raw = localStorage.getItem(autosaveKey());
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (!data.html) return;
      showRestoreBanner(() => {
        editor.innerHTML = data.html;
        if (data.title) docTitleInput.value = data.title;
        updateCounts();
      });
    } catch { /* ignore */ }
  }

  // Bannière non bloquante (plutôt qu'un confirm() natif, qui gèle le fil JS
  // tant qu'il n'est pas fermé — mauvaise expérience et risqué en usage automatisé).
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
  // Enregistrement / ouverture au format .kdoc
  // ---------------------------------------------------------------------
  async function saveDocument(forcePicker = false) {
    let filePath = currentFilePath;
    if (!filePath || forcePicker) {
      const result = await window.kakay.showSaveDialog({
        defaultPath: (docTitleInput.value || 'Sans titre') + '.kdoc',
        filters: [{ name: 'Document KAKAY (.kdoc)', extensions: ['kdoc'] }]
      });
      if (result.canceled || !result.filePath) return;
      filePath = result.filePath;
    }
    const bytes = await FileEngine.buildKDoc({
      content: { html: editor.innerHTML, headerHtml: document.getElementById('page-header').innerHTML, footerHtml: document.getElementById('page-footer').innerHTML },
      styles: { fontFamily: document.getElementById('font-family').value },
      metadata: {
        titre: docTitleInput.value || 'Sans titre',
        auteur: '', societe: '', description: '', motsCles: [],
        version: 1, dateCreation: new Date().toISOString(), derniereModification: new Date().toISOString()
      },
      settings: { ...FileEngine.defaultWriterSettings(), taillePapier: paperState.size, orientation: paperState.orientation, zoom }
    });
    await window.kakay.writeBinary(filePath, bytes);
    currentFilePath = filePath;
    isDirty = false;
    dirtyDot.classList.remove('show');
    saveState.textContent = 'Enregistré';
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Writer`;
    localStorage.removeItem(autosaveKey());
  }
  document.getElementById('btn-save').addEventListener('click', () => saveDocument());

  async function loadFromPath(filePath) {
    currentFilePath = filePath;
    const ext = (await window.kakay.extname(filePath)).toLowerCase();
    if (ext === '.kdoc') {
      const bytes = await window.kakay.readBinary(filePath);
      const doc = await FileEngine.readKDoc(bytes);
      editor.innerHTML = doc.content.html || '';
      if (doc.content.headerHtml) document.getElementById('page-header').innerHTML = doc.content.headerHtml;
      if (doc.content.footerHtml) document.getElementById('page-footer').innerHTML = doc.content.footerHtml;
      docTitleInput.value = doc.metadata.titre || (await window.kakay.basename(filePath));
      if (doc.settings) {
        paperState.size = doc.settings.taillePapier || 'A4';
        paperState.orientation = doc.settings.orientation || 'portrait';
        applyPaper();
      }
    } else if (['.txt', '.md'].includes(ext)) {
      const text = await window.kakay.readText(filePath);
      editor.innerText = text;
      docTitleInput.value = await window.kakay.basename(filePath);
    } else if (ext === '.html') {
      const text = await window.kakay.readText(filePath);
      editor.innerHTML = text;
      docTitleInput.value = await window.kakay.basename(filePath);
    } else {
      // .docx / .odt / .rtf / .doc : import basique non pris en charge dans ce prototype
      alert("La lecture de ce format n'est pas encore prise en charge dans cette version de Ka Writer.\nFormats gérés en lecture/écriture : .kdoc, .txt, .md, .html");
    }
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Writer`;
    updateCounts();
    isDirty = false;
    saveState.textContent = 'Enregistré';
  }

  // ---------------------------------------------------------------------
  // Export
  // ---------------------------------------------------------------------
  async function exportAs(kind) {
    const defaultName = (docTitleInput.value || 'Sans titre');
    if (kind === 'pdf') {
      window.print(); // Impression système -> "Enregistrer en PDF" est proposé par l'OS
      return;
    }
    const extMap = { txt: 'txt', md: 'md', html: 'html' };
    const result = await window.kakay.showSaveDialog({
      defaultPath: `${defaultName}.${extMap[kind]}`,
      filters: [{ name: kind.toUpperCase(), extensions: [extMap[kind]] }]
    });
    if (result.canceled || !result.filePath) return;
    let content;
    if (kind === 'html') content = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(defaultName)}</title></head><body>${editor.innerHTML}</body></html>`;
    else content = editor.innerText;
    await window.kakay.writeText(result.filePath, content);
  }

  window.addEventListener('beforeprint', () => {});
  window.kakayExport = exportAs;

  // ---------------------------------------------------------------------
  // Menu d'export (accessible depuis la barre de titre et le ruban)
  // ---------------------------------------------------------------------
  document.getElementById('ins-export-pdf').addEventListener('click', () => exportAs('pdf'));
  document.getElementById('ins-export-html').addEventListener('click', () => exportAs('html'));
  document.getElementById('ins-export-text').addEventListener('click', (e) => openExportSubmenu(e.currentTarget));
  document.getElementById('btn-export').addEventListener('click', (e) => openExportMenu(e.currentTarget));

  function openExportMenu(anchor) {
    closePopovers();
    const items = [
      { label: 'Exporter en PDF (imprimer)', icon: 'file-pdf', run: () => exportAs('pdf') },
      { label: 'Exporter en HTML', icon: 'file-export', run: () => exportAs('html') },
      { label: 'Exporter en Texte (.txt)', icon: 'file-export', run: () => exportAs('txt') },
      { label: 'Exporter en Markdown (.md)', icon: 'file-export', run: () => exportAs('md') }
    ];
    showMenuPopover(anchor, items);
  }
  function openExportSubmenu(anchor) {
    closePopovers();
    const items = [
      { label: 'Texte (.txt)', icon: 'file-export', run: () => exportAs('txt') },
      { label: 'Markdown (.md)', icon: 'file-export', run: () => exportAs('md') }
    ];
    showMenuPopover(anchor, items);
  }
  function showMenuPopover(anchor, items) {
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'popover menu-popover';
    pop.style.top = rect.bottom + 6 + 'px';
    pop.style.right = Math.max(8, window.innerWidth - rect.right) + 'px';
    items.forEach((it) => {
      const btn = document.createElement('button');
      btn.className = 'menu-item';
      btn.innerHTML = `${window.KakayIcons.svg(it.icon, { size: 14 })}<span>${it.label}</span>`;
      btn.addEventListener('click', () => { it.run(); closePopovers(); });
      pop.appendChild(btn);
    });
    document.body.appendChild(pop);
    setTimeout(() => document.addEventListener('click', closePopoversOnce), 0);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Avertir avant fermeture si des modifications ne sont pas enregistrées
  window.addEventListener('beforeunload', (e) => {
    if (isDirty) { e.preventDefault(); e.returnValue = ''; }
  });

  // ---------------------------------------------------------------------
  // Démarrage : ouverture d'un fichier passé en paramètre (?open=...)
  // ---------------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  const openParam = params.get('open');
  if (openParam) loadFromPath(openParam);
  else restoreAutosave();

  updateCounts();
})();
