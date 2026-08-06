(function () {
  const { ThemeEngine, FileEngine, Util } = window.KakayCore;
  ThemeEngine.init();

  const SLIDE_W = 960, SLIDE_H = 540;

  const slideEl = document.getElementById('slide');
  const stageEl = document.getElementById('slide-stage');
  const railList = document.getElementById('slides-rail-list');
  const docTitleInput = document.getElementById('doc-title');
  const dirtyDot = document.getElementById('dirty-dot');
  const saveState = document.getElementById('save-state');
  const slidePos = document.getElementById('slide-pos');

  let currentFilePath = null;
  let isDirty = false;
  let zoom = 100;
  let deck = { slides: [] };
  let activeIndex = 0;
  let selectedObjectId = null;

  function activeSlide() { return deck.slides[activeIndex]; }
  function uid() { return Util.uuid().slice(0, 8); }

  // ---------------------------------------------------------------------
  // Modèle : diapositives
  // ---------------------------------------------------------------------
  function makeSlide() { return { id: uid(), bg: '#ffffff', objects: [] }; }
  function makeObject(type, extra) {
    return Object.assign({ id: uid(), type, x: 300, y: 220, w: 320, h: 100, z: (activeSlide().objects.length + 1) }, extra);
  }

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
  // Rendu : bandeau de diapositives (miniatures vivantes)
  // ---------------------------------------------------------------------
  function renderRail() {
    railList.innerHTML = '';
    deck.slides.forEach((slide, i) => {
      const thumb = document.createElement('div');
      thumb.className = 'slide-thumb' + (i === activeIndex ? ' active' : '');
      thumb.innerHTML = `<span class="slide-thumb__num">${i + 1}</span>`;
      const preview = document.createElement('div');
      preview.className = 'slide-thumb__preview';
      preview.style.width = SLIDE_W + 'px';
      preview.style.height = SLIDE_H + 'px';
      preview.style.background = slide.bg;
      const scale = 166 / SLIDE_W;
      preview.style.transform = `scale(${scale})`;
      slide.objects.slice().sort((a, b) => a.z - b.z).forEach((obj) => {
        preview.appendChild(buildObjectEl(obj, true));
      });
      thumb.appendChild(preview);
      thumb.addEventListener('click', () => { activeIndex = i; selectedObjectId = null; renderAll(); });
      railList.appendChild(thumb);
    });
    slidePos.textContent = `Diapositive ${activeIndex + 1} / ${deck.slides.length}`;
  }

  // ---------------------------------------------------------------------
  // Rendu : diapositive active (éditable)
  // ---------------------------------------------------------------------
  function buildObjectEl(obj, readonly) {
    const el = document.createElement('div');
    el.className = 'slide-object';
    el.dataset.id = obj.id;
    el.dataset.type = obj.type;
    el.style.left = obj.x + 'px';
    el.style.top = obj.y + 'px';
    el.style.width = obj.w + 'px';
    el.style.height = obj.h + 'px';
    el.style.zIndex = obj.z;
    if (obj.type === 'text') {
      el.innerHTML = obj.html || '<span>Texte</span>';
      el.style.fontSize = (obj.fontSize || 20) + 'px';
      el.style.color = obj.color || '#0f1419';
      if (!readonly) el.contentEditable = 'false';
    } else if (obj.type === 'image') {
      el.innerHTML = `<img src="${obj.src}" alt="" draggable="false"/>`;
    } else if (obj.type === 'shape') {
      el.innerHTML = SHAPES[obj.shapeKey] ? SHAPES[obj.shapeKey].svg : '';
    }
    if (!readonly) {
      el.innerHTML += '<span class="obj-handle" title="Supprimer">✕</span>';
      attachObjectInteractions(el, obj);
    }
    return el;
  }

  function renderSlide() {
    const slide = activeSlide();
    slideEl.style.background = slide.bg;
    slideEl.innerHTML = '';
    document.getElementById('slide-bg').value = rgbToHex(slide.bg);
    slide.objects.slice().sort((a, b) => a.z - b.z).forEach((obj) => {
      const el = buildObjectEl(obj, false);
      if (obj.id === selectedObjectId) el.classList.add('selected');
      slideEl.appendChild(el);
    });
  }
  function rgbToHex(c) {
    if (!c || c[0] !== '#') return '#ffffff';
    return c;
  }

  function renderAll() { renderRail(); renderSlide(); }

  // ---------------------------------------------------------------------
  // Interactions sur les objets (sélection, déplacement, redimensionnement)
  // ---------------------------------------------------------------------
  function attachObjectInteractions(el, obj) {
    el.addEventListener('mousedown', (e) => {
      if (e.target.closest('.obj-handle')) return;
      if (obj.type === 'text' && el.isContentEditable) return; // en cours d'édition : laisser le texte gérer le clic
      e.preventDefault();
      selectObject(obj.id);
      const startX = e.clientX, startY = e.clientY;
      const origX = obj.x, origY = obj.y;
      const scale = slideEl.getBoundingClientRect().width / SLIDE_W;
      let moved = false;
      function onMove(ev) {
        moved = true;
        obj.x = Math.round(origX + (ev.clientX - startX) / scale);
        obj.y = Math.round(origY + (ev.clientY - startY) / scale);
        el.style.left = obj.x + 'px';
        el.style.top = obj.y + 'px';
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        if (moved) { markDirty(); renderRail(); }
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
    if (obj.type === 'text') {
      el.addEventListener('dblclick', () => {
        el.contentEditable = 'true';
        el.focus();
      });
      el.addEventListener('blur', () => {
        el.contentEditable = 'false';
        obj.html = el.innerHTML.replace(/<span class="obj-handle"[^>]*>[^<]*<\/span>/, '');
        markDirty();
        renderRail();
      });
      el.addEventListener('input', () => { obj.html = el.innerHTML; scheduleAutosave(); });
    }
    el.querySelector('.obj-handle').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteObject(obj.id);
    });
    // Redimensionnement natif (resize:both) : on synchronise le modèle après coup.
    const ro = new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (w !== obj.w || h !== obj.h) { obj.w = w; obj.h = h; markDirty(); renderRail(); }
    });
    ro.observe(el);
  }

  function selectObject(id) {
    selectedObjectId = id;
    slideEl.querySelectorAll('.slide-object').forEach((el) => {
      el.classList.toggle('selected', el.dataset.id === id);
    });
  }
  slideEl.addEventListener('mousedown', (e) => { if (e.target === slideEl) selectObject(null); });

  function deleteObject(id) {
    const slide = activeSlide();
    slide.objects = slide.objects.filter((o) => o.id !== id);
    if (selectedObjectId === id) selectedObjectId = null;
    markDirty();
    renderAll();
  }
  document.getElementById('obj-delete').addEventListener('click', () => { if (selectedObjectId) deleteObject(selectedObjectId); });
  document.getElementById('bring-front').addEventListener('click', () => {
    if (!selectedObjectId) return;
    const slide = activeSlide();
    const maxZ = Math.max(0, ...slide.objects.map((o) => o.z));
    const obj = slide.objects.find((o) => o.id === selectedObjectId);
    if (obj) { obj.z = maxZ + 1; markDirty(); renderSlide(); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && selectedObjectId) {
      const active = document.activeElement;
      if (active && active.isContentEditable) return; // laisser la suppression de texte fonctionner normalement
      deleteObject(selectedObjectId);
    }
  });

  // ---------------------------------------------------------------------
  // Ajout d'objets
  // ---------------------------------------------------------------------
  document.getElementById('add-text').addEventListener('click', () => {
    const obj = makeObject('text', { x: 260, y: 230, w: 440, h: 90, html: '<span>Nouveau texte</span>', fontSize: 24, color: '#0f1419' });
    activeSlide().objects.push(obj);
    markDirty(); renderAll(); selectObject(obj.id);
  });
  document.getElementById('add-image').addEventListener('click', async () => {
    const result = await window.kakay.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'] }]
    });
    if (result.canceled || !result.filePaths[0]) return;
    const filePath = result.filePaths[0];
    const bytes = await window.kakay.readBinary(filePath);
    const ext = (await window.kakay.extname(filePath)).replace('.', '').toLowerCase() || 'png';
    const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const b64 = arrayBufferToBase64(bytes);
    const src = `data:${mime};base64,${b64}`;
    const obj = makeObject('image', { x: 280, y: 160, w: 400, h: 260, src });
    activeSlide().objects.push(obj);
    markDirty(); renderAll(); selectObject(obj.id);
  });
  function arrayBufferToBase64(buf) {
    let binary = '';
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(binary);
  }

  const SHAPES = {
    'shape-square': { svg: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="4" y="4" width="92" height="92" fill="#1D9BF0" fill-opacity="0.18" stroke="#1D9BF0" stroke-width="4"/></svg>' },
    'shape-circle': { svg: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><ellipse cx="50" cy="50" rx="46" ry="46" fill="#1D9BF0" fill-opacity="0.18" stroke="#1D9BF0" stroke-width="4"/></svg>' },
    'shape-triangle': { svg: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,4 96,96 4,96" fill="#1D9BF0" fill-opacity="0.18" stroke="#1D9BF0" stroke-width="4" stroke-linejoin="round"/></svg>' },
    'shape-line': { svg: '<svg viewBox="0 0 100 30" preserveAspectRatio="none"><line x1="4" y1="15" x2="96" y2="15" stroke="#1D9BF0" stroke-width="4" stroke-linecap="round"/></svg>' },
    'shape-arrow': { svg: '<svg viewBox="0 0 100 40" preserveAspectRatio="none"><line x1="4" y1="20" x2="80" y2="20" stroke="#1D9BF0" stroke-width="4" stroke-linecap="round"/><polygon points="72,8 96,20 72,32" fill="#1D9BF0"/></svg>' }
  };
  document.getElementById('add-shape').addEventListener('click', (e) => openShapePicker(e.currentTarget));
  function openShapePicker(anchor) {
    closePopovers();
    const rect = anchor.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'popover shape-popover';
    pop.style.position = 'fixed';
    pop.style.top = rect.bottom + 6 + 'px';
    pop.style.left = rect.left + 'px';
    pop.style.background = 'var(--k-paper-raised)';
    pop.style.border = '1px solid var(--k-line)';
    pop.style.borderRadius = 'var(--k-radius)';
    pop.style.boxShadow = 'var(--k-shadow-lg)';
    pop.style.padding = '10px';
    pop.style.display = 'flex';
    pop.style.gap = '6px';
    pop.style.zIndex = '50';
    pop.style.maxHeight = 'calc(100vh - 48px)';
    pop.style.overflowY = 'auto';
    Object.entries(SHAPES).forEach(([key]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--icon';
      btn.innerHTML = window.KakayIcons.svg(key, { size: 18 });
      btn.addEventListener('click', () => {
        const isLine = key === 'shape-line' || key === 'shape-arrow';
        const obj = makeObject('shape', { shapeKey: key, w: isLine ? 260 : 180, h: isLine ? 60 : 180 });
        activeSlide().objects.push(obj);
        markDirty(); renderAll(); selectObject(obj.id);
        closePopovers();
      });
      pop.appendChild(btn);
    });
    document.body.appendChild(pop);
    setTimeout(() => document.addEventListener('click', closePopoversOnce), 0);
  }
  function closePopoversOnce(e) { if (!e.target.closest('.popover')) closePopovers(); }
  function closePopovers() { document.querySelectorAll('.popover').forEach((p) => p.remove()); document.removeEventListener('click', closePopoversOnce); }

  document.getElementById('slide-bg').addEventListener('input', (e) => {
    activeSlide().bg = e.target.value;
    slideEl.style.background = e.target.value;
    markDirty(); renderRail();
  });

  // ---------------------------------------------------------------------
  // Gestion des diapositives
  // ---------------------------------------------------------------------
  document.getElementById('add-slide').addEventListener('click', () => {
    deck.slides.splice(activeIndex + 1, 0, makeSlide());
    activeIndex++; selectedObjectId = null;
    markDirty(); renderAll();
  });
  document.getElementById('dup-slide').addEventListener('click', () => {
    const clone = JSON.parse(JSON.stringify(activeSlide()));
    clone.id = uid();
    clone.objects.forEach((o) => (o.id = uid()));
    deck.slides.splice(activeIndex + 1, 0, clone);
    activeIndex++; selectedObjectId = null;
    markDirty(); renderAll();
  });
  document.getElementById('del-slide').addEventListener('click', () => {
    if (deck.slides.length <= 1) return;
    deck.slides.splice(activeIndex, 1);
    activeIndex = Math.max(0, activeIndex - 1);
    selectedObjectId = null;
    markDirty(); renderAll();
  });

  // ---------------------------------------------------------------------
  // Zoom (édition)
  // ---------------------------------------------------------------------
  const zoomValue = document.getElementById('zoom-value');
  function applyZoom() { stageEl.style.transform = `scale(${zoom / 100})`; zoomValue.textContent = zoom + '%'; }
  document.getElementById('zoom-in').addEventListener('click', () => { zoom = Math.min(200, zoom + 10); applyZoom(); });
  document.getElementById('zoom-out').addEventListener('click', () => { zoom = Math.max(30, zoom - 10); applyZoom(); });

  // ---------------------------------------------------------------------
  // Mode présentation
  // ---------------------------------------------------------------------
  const presentLayer = document.getElementById('present-layer');
  const presentSlide = document.getElementById('present-slide');
  const presentPos = document.getElementById('present-pos');
  let presentIndex = 0;
  function enterPresent() {
    presentIndex = activeIndex;
    presentLayer.hidden = false;
    renderPresent();
  }
  function exitPresent() { presentLayer.hidden = true; }
  function renderPresent() {
    const scale = Math.min((window.innerWidth - 80) / SLIDE_W, (window.innerHeight - 120) / SLIDE_H);
    presentSlide.style.width = SLIDE_W + 'px';
    presentSlide.style.height = SLIDE_H + 'px';
    presentSlide.style.transform = `scale(${scale})`;
    const slide = deck.slides[presentIndex];
    presentSlide.style.background = slide.bg;
    presentSlide.innerHTML = '';
    slide.objects.slice().sort((a, b) => a.z - b.z).forEach((obj) => presentSlide.appendChild(buildObjectEl(obj, true)));
    presentPos.textContent = `${presentIndex + 1} / ${deck.slides.length}`;
  }
  document.getElementById('btn-present').addEventListener('click', enterPresent);
  document.getElementById('present-exit').addEventListener('click', exitPresent);
  document.getElementById('present-next').addEventListener('click', () => { if (presentIndex < deck.slides.length - 1) { presentIndex++; renderPresent(); } });
  document.getElementById('present-prev').addEventListener('click', () => { if (presentIndex > 0) { presentIndex--; renderPresent(); } });
  document.addEventListener('keydown', (e) => {
    if (presentLayer.hidden) { if (e.key === 'F5') { e.preventDefault(); enterPresent(); } return; }
    if (e.key === 'Escape') exitPresent();
    else if (e.key === 'ArrowRight' || e.key === ' ') { document.getElementById('present-next').click(); }
    else if (e.key === 'ArrowLeft') { document.getElementById('present-prev').click(); }
  });
  presentLayer.addEventListener('click', (e) => { if (e.target === presentLayer) document.getElementById('present-next').click(); });

  // ---------------------------------------------------------------------
  // État modifié + autosauvegarde
  // ---------------------------------------------------------------------
  const autosaveKey = () => 'kakay:autosave:slider:' + (currentFilePath || 'untitled');
  function markDirty() {
    isDirty = true;
    dirtyDot.classList.add('show');
    saveState.textContent = 'Modifications non enregistrées';
    scheduleAutosave();
  }
  const scheduleAutosave = Util.debounce(() => {
    localStorage.setItem(autosaveKey(), JSON.stringify({ deck, title: docTitleInput.value, at: Date.now() }));
  }, 800);
  docTitleInput.addEventListener('input', () => {
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Slider`;
    markDirty();
  });

  function restoreAutosave() {
    const raw = localStorage.getItem(autosaveKey());
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (!data.deck || !data.deck.slides || !data.deck.slides.length) return;
      showRestoreBanner(() => {
        deck = data.deck; activeIndex = 0; selectedObjectId = null;
        if (data.title) docTitleInput.value = data.title;
        renderAll();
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
  // Enregistrement / ouverture .kslide
  // ---------------------------------------------------------------------
  async function saveDocument(forcePicker = false) {
    let filePath = currentFilePath;
    if (!filePath || forcePicker) {
      const result = await window.kakay.showSaveDialog({
        defaultPath: (docTitleInput.value || 'Sans titre') + '.kslide',
        filters: [{ name: 'Diaporama KAKAY Slider (.kslide)', extensions: ['kslide'] }]
      });
      if (result.canceled || !result.filePath) return;
      filePath = result.filePath;
    }
    const bytes = await FileEngine.buildKSlide({
      deck,
      metadata: {
        titre: docTitleInput.value || 'Sans titre', auteur: '', societe: '', description: '', motsCles: [],
        version: 1, dateCreation: new Date().toISOString(), derniereModification: new Date().toISOString()
      },
      settings: FileEngine.defaultSlideSettings()
    });
    await window.kakay.writeBinary(filePath, bytes);
    currentFilePath = filePath;
    isDirty = false;
    dirtyDot.classList.remove('show');
    saveState.textContent = 'Enregistré';
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Slider`;
    localStorage.removeItem(autosaveKey());
  }
  document.getElementById('btn-save').addEventListener('click', () => saveDocument());
  document.getElementById('btn-export').addEventListener('click', () => window.print());

  async function loadFromPath(filePath) {
    currentFilePath = filePath;
    const ext = (await window.kakay.extname(filePath)).toLowerCase();
    if (ext === '.kslide') {
      const bytes = await window.kakay.readBinary(filePath);
      const doc = await FileEngine.readKSlide(bytes);
      deck = (doc.deck && doc.deck.slides && doc.deck.slides.length) ? doc.deck : { slides: [makeSlide()] };
      docTitleInput.value = doc.metadata.titre || (await window.kakay.basename(filePath));
    } else {
      alert("La lecture de ce format n'est pas prise en charge dans cette version de Ka Slider.\nFormat géré : .kslide");
      deck = { slides: [makeSlide()] };
    }
    activeIndex = 0; selectedObjectId = null;
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Slider`;
    isDirty = false;
    saveState.textContent = 'Enregistré';
    renderAll();
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveDocument(); }
  });
  window.addEventListener('beforeunload', (e) => { if (isDirty) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('resize', () => { if (!presentLayer.hidden) renderPresent(); });

  // ---------------------------------------------------------------------
  // Démarrage
  // ---------------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  const openParam = params.get('open');
  if (openParam) {
    loadFromPath(openParam);
  } else {
    deck = { slides: [makeSlide()] };
    restoreAutosave();
    renderAll();
  }
  applyZoom();
})();
