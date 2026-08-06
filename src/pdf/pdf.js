(function () {
  const { ThemeEngine, Util } = window.KakayCore;
  const { PDFDocument, degrees } = window.PDFLib;
  ThemeEngine.init();

  const frame = document.getElementById('pdf-frame');
  const emptyState = document.getElementById('viewer-empty');
  const railList = document.getElementById('pages-rail-list');
  const docTitleInput = document.getElementById('doc-title');
  const dirtyDot = document.getElementById('dirty-dot');
  const saveState = document.getElementById('save-state');
  const pageCountEl = document.getElementById('page-count');
  const selCountEl = document.getElementById('sel-count');

  let pdfDoc = null;       // instance PDFDocument (pdf-lib) actuellement chargée
  let currentFilePath = null;
  let isDirty = false;
  let currentBlobUrl = null;
  let selected = new Set();
  let refreshToken = 0;

  const A4 = [595.28, 841.89];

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
  // Rendu : liste des pages + aperçu (iframe = moteur PDF natif de Chromium)
  // ---------------------------------------------------------------------
  async function refresh(keepScroll) {
    const myToken = ++refreshToken;
    if (!pdfDoc) {
      frame.hidden = true;
      emptyState.hidden = false;
      railList.innerHTML = '<div class="pages-rail__empty">Aucune page</div>';
      pageCountEl.textContent = '0 page';
      selCountEl.textContent = '0 sélectionnée(s)';
      return;
    }
    const bytes = await pdfDoc.save();
    if (myToken !== refreshToken) return; // une opération plus récente a démarré entre-temps
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const oldUrl = currentBlobUrl;
    currentBlobUrl = url;
    frame.hidden = false;
    emptyState.hidden = true;
    frame.src = url;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    renderPagesRail();
    const n = pdfDoc.getPageCount();
    pageCountEl.textContent = `${n} page${n === 1 ? '' : 's'}`;
  }

  function renderPagesRail() {
    railList.innerHTML = '';
    const n = pdfDoc.getPageCount();
    for (let i = 0; i < n; i++) {
      const page = pdfDoc.getPage(i);
      const angle = page.getRotation().angle;
      const card = document.createElement('div');
      card.className = 'page-card' + (selected.has(i) ? ' selected' : '');
      card.innerHTML = `
        <span class="page-card__icon" style="transform:rotate(${angle}deg)">${window.KakayIcons.svg('file-pdf', { size: 34 })}</span>
        <span class="page-card__num">Page ${i + 1}</span>
        <span class="page-card__move">
          <button type="button" data-move="up" title="Monter" ${i === 0 ? 'disabled' : ''}>${window.KakayIcons.svg('chevron-up', { size: 11 })}</button>
          <button type="button" data-move="down" title="Descendre" ${i === n - 1 ? 'disabled' : ''}>${window.KakayIcons.svg('chevron-down', { size: 11 })}</button>
        </span>`;
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-move]')) return;
        if (selected.has(i)) selected.delete(i); else selected.add(i);
        renderPagesRail();
        selCountEl.textContent = `${selected.size} sélectionnée(s)`;
      });
      card.querySelector('[data-move="up"]')?.addEventListener('click', (e) => { e.stopPropagation(); movePage(i, i - 1); });
      card.querySelector('[data-move="down"]')?.addEventListener('click', (e) => { e.stopPropagation(); movePage(i, i + 1); });
      railList.appendChild(card);
    }
    selCountEl.textContent = `${selected.size} sélectionnée(s)`;
  }

  // ---------------------------------------------------------------------
  // Réorganisation (pdf-lib n'expose pas de déplacement direct : on
  // reconstruit un document dans le nouvel ordre via copyPages)
  // ---------------------------------------------------------------------
  async function reorderTo(newOrder) {
    const newDoc = await PDFDocument.create();
    const pages = await newDoc.copyPages(pdfDoc, newOrder);
    pages.forEach((p) => newDoc.addPage(p));
    pdfDoc = newDoc;
    selected = new Set();
    markDirty();
    await refresh();
  }
  async function movePage(from, to) {
    const n = pdfDoc.getPageCount();
    if (to < 0 || to >= n) return;
    const order = Array.from({ length: n }, (_, i) => i);
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    await reorderTo(order);
  }

  // ---------------------------------------------------------------------
  // Actions sur les pages sélectionnées
  // ---------------------------------------------------------------------
  document.getElementById('page-add').addEventListener('click', async () => {
    if (!pdfDoc) return;
    const at = selected.size ? Math.max(...selected) + 1 : pdfDoc.getPageCount();
    pdfDoc.insertPage(at, A4);
    selected = new Set();
    markDirty();
    await refresh();
  });
  document.getElementById('page-rotate-left').addEventListener('click', () => rotateSelected(-90));
  document.getElementById('page-rotate-right').addEventListener('click', () => rotateSelected(90));
  async function rotateSelected(delta) {
    if (!pdfDoc || !selected.size) return;
    selected.forEach((i) => {
      const page = pdfDoc.getPage(i);
      const current = page.getRotation().angle;
      page.setRotation(degrees(((current + delta) % 360 + 360) % 360));
    });
    markDirty();
    await refresh();
  }
  document.getElementById('page-delete').addEventListener('click', async () => {
    if (!pdfDoc || !selected.size) return;
    if (selected.size >= pdfDoc.getPageCount()) { alert('Impossible de supprimer toutes les pages : le document doit garder au moins une page.'); return; }
    Array.from(selected).sort((a, b) => b - a).forEach((i) => pdfDoc.removePage(i));
    selected = new Set();
    markDirty();
    await refresh();
  });

  // ---------------------------------------------------------------------
  // Fusion / extraction
  // ---------------------------------------------------------------------
  document.getElementById('btn-merge').addEventListener('click', async () => {
    const result = await window.kakay.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (result.canceled || !result.filePaths[0]) return;
    const bytes = await window.kakay.readBinary(result.filePaths[0]);
    try {
      const otherDoc = await PDFDocument.load(bytes);
      if (!pdfDoc) pdfDoc = await PDFDocument.create();
      const pages = await pdfDoc.copyPages(otherDoc, otherDoc.getPageIndices());
      pages.forEach((p) => pdfDoc.addPage(p));
      markDirty();
      await refresh();
    } catch (err) {
      alert("Ce fichier PDF n'a pas pu être fusionné (fichier corrompu, chiffré, ou protégé par mot de passe).");
    }
  });

  document.getElementById('btn-extract').addEventListener('click', async () => {
    if (!pdfDoc || !selected.size) { alert('Sélectionnez au moins une page dans la colonne de gauche avant d’extraire.'); return; }
    const order = Array.from(selected).sort((a, b) => a - b);
    const newDoc = await PDFDocument.create();
    const pages = await newDoc.copyPages(pdfDoc, order);
    pages.forEach((p) => newDoc.addPage(p));
    const bytes = await newDoc.save();
    const result = await window.kakay.showSaveDialog({
      defaultPath: (docTitleInput.value || 'Sans titre') + '-extrait.pdf',
      filters: [{ name: 'Document PDF (.pdf)', extensions: ['pdf'] }]
    });
    if (result.canceled || !result.filePath) return;
    await window.kakay.writeBinary(result.filePath, bytes);
  });

  // ---------------------------------------------------------------------
  // Fichier : nouveau / ouvrir / enregistrer
  // ---------------------------------------------------------------------
  document.getElementById('btn-new').addEventListener('click', async () => {
    if (isDirty && !confirm('Créer un nouveau document PDF ? Les modifications non enregistrées seront perdues.')) return;
    pdfDoc = await PDFDocument.create();
    pdfDoc.addPage(A4);
    currentFilePath = null;
    selected = new Set();
    docTitleInput.value = 'Sans titre';
    document.title = 'Sans titre — Ka PDF';
    isDirty = false;
    saveState.textContent = 'Enregistré';
    await refresh();
  });

  document.getElementById('btn-open').addEventListener('click', async () => {
    const result = await window.kakay.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (result.canceled || !result.filePaths[0]) return;
    await loadFromPath(result.filePaths[0]);
  });

  async function loadFromPath(filePath) {
    const bytes = await window.kakay.readBinary(filePath);
    try {
      pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    } catch (err) {
      alert("Ce fichier PDF n'a pas pu être ouvert (fichier corrompu ou format non pris en charge).");
      return;
    }
    currentFilePath = filePath;
    selected = new Set();
    docTitleInput.value = await window.kakay.basename(filePath);
    document.title = `${docTitleInput.value} — Ka PDF`;
    isDirty = false;
    saveState.textContent = 'Enregistré';
    await refresh();
  }

  async function saveDocument(forcePicker = false) {
    if (!pdfDoc) return;
    let filePath = currentFilePath;
    if (!filePath || forcePicker) {
      const result = await window.kakay.showSaveDialog({
        defaultPath: (docTitleInput.value || 'Sans titre') + '.pdf',
        filters: [{ name: 'Document PDF (.pdf)', extensions: ['pdf'] }]
      });
      if (result.canceled || !result.filePath) return;
      filePath = result.filePath;
    }
    const bytes = await pdfDoc.save();
    await window.kakay.writeBinary(filePath, bytes);
    currentFilePath = filePath;
    isDirty = false;
    dirtyDot.classList.remove('show');
    saveState.textContent = 'Enregistré';
    docTitleInput.value = await window.kakay.basename(filePath);
    document.title = `${docTitleInput.value} — Ka PDF`;
  }
  document.getElementById('btn-save').addEventListener('click', () => saveDocument());
  document.getElementById('btn-save-as').addEventListener('click', () => saveDocument(true));

  function markDirty() {
    isDirty = true;
    dirtyDot.classList.add('show');
    saveState.textContent = 'Modifications non enregistrées';
  }
  docTitleInput.addEventListener('input', () => {
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka PDF`;
    markDirty();
  });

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
    (async () => {
      pdfDoc = await PDFDocument.create();
      pdfDoc.addPage(A4);
      await refresh();
    })();
  }
})();
