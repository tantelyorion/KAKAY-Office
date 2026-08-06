(function () {
  const { ThemeEngine, FileEngine, Util } = window.KakayCore;
  ThemeEngine.init();

  const monthLabel = document.getElementById('month-label');
  const monthGrid = document.getElementById('month-grid');
  const weekdayRow = document.getElementById('weekday-row');
  const dayPanelTitle = document.getElementById('day-panel-title');
  const dayPanelList = document.getElementById('day-panel-list');
  const docTitleInput = document.getElementById('doc-title');
  const dirtyDot = document.getElementById('dirty-dot');
  const saveState = document.getElementById('save-state');
  const eventCountEl = document.getElementById('event-count');

  let currentFilePath = null;
  let isDirty = false;
  let events = []; // { id, title, date:'YYYY-MM-DD', start, end, color, notes }
  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth(); // 0-11
  let selectedDate = isoDate(today);
  let editingEventId = null;

  const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const COLORS = ['#1D9BF0', '#E0245E', '#17BF63', '#7C5CFC', '#F45D22', '#F4738A', '#657786'];

  function isoDate(d) {
    const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function uid() { return Util.uuid().slice(0, 8); }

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
  // Rendu du calendrier
  // ---------------------------------------------------------------------
  WEEKDAYS.forEach((w) => { const s = document.createElement('span'); s.textContent = w; weekdayRow.appendChild(s); });

  function renderAll() { renderMonthGrid(); renderDayPanel(); updateCounts(); }

  function renderMonthGrid() {
    monthLabel.textContent = `${MONTHS[viewMonth]} ${viewYear}`;
    monthGrid.innerHTML = '';
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    // Lundi = début de semaine : on recule jusqu'au lundi précédent (ou le jour même).
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);
    const todayIso = isoDate(today);

    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const iso = isoDate(d);
      const cell = document.createElement('div');
      cell.className = 'day-cell';
      if (d.getMonth() !== viewMonth) cell.classList.add('outside');
      if (iso === todayIso) cell.classList.add('today');
      if (iso === selectedDate) cell.classList.add('selected');

      const dayEvents = eventsForDate(iso).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
      const chips = dayEvents.slice(0, 3).map((ev) => `<span class="day-cell__chip" style="background:${ev.color || '#1D9BF0'}">${escapeHtml(ev.title || 'Sans titre')}</span>`).join('');
      const more = dayEvents.length > 3 ? `<span class="day-cell__more">+${dayEvents.length - 3} de plus</span>` : '';
      cell.innerHTML = `<span class="day-cell__num">${d.getDate()}</span><div class="day-cell__events">${chips}${more}</div>`;
      cell.addEventListener('click', () => { selectedDate = iso; renderAll(); });
      cell.addEventListener('dblclick', () => openEventModal(null, iso));
      monthGrid.appendChild(cell);
    }
  }

  function eventsForDate(iso) { return events.filter((e) => e.date === iso); }

  function renderDayPanel() {
    const d = new Date(selectedDate + 'T00:00:00');
    dayPanelTitle.textContent = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    const list = eventsForDate(selectedDate).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    dayPanelList.innerHTML = '';
    if (!list.length) {
      dayPanelList.innerHTML = '<div class="day-panel__empty">Aucun événement ce jour. Cliquez sur « Nouvel événement » pour en ajouter un.</div>';
      return;
    }
    list.forEach((ev) => {
      const card = document.createElement('div');
      card.className = 'event-card';
      card.style.borderLeftColor = ev.color || '#1D9BF0';
      const time = ev.start ? `${ev.start}${ev.end ? ' – ' + ev.end : ''}` : 'Toute la journée';
      card.innerHTML = `<div class="event-card__title">${escapeHtml(ev.title || 'Sans titre')}</div><div class="event-card__time">${time}</div>`;
      card.addEventListener('click', () => openEventModal(ev.id));
      dayPanelList.appendChild(card);
    });
  }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function updateCounts() {
    eventCountEl.textContent = `${events.length} événement${events.length === 1 ? '' : 's'}`;
  }

  // ---------------------------------------------------------------------
  // Navigation mois / aujourd'hui
  // ---------------------------------------------------------------------
  document.getElementById('nav-prev').addEventListener('click', () => { viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } renderMonthGrid(); });
  document.getElementById('nav-next').addEventListener('click', () => { viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } renderMonthGrid(); });
  document.getElementById('btn-today').addEventListener('click', () => {
    viewYear = today.getFullYear(); viewMonth = today.getMonth(); selectedDate = isoDate(today);
    renderAll();
  });

  // ---------------------------------------------------------------------
  // Fenêtre modale : créer / éditer un événement
  // ---------------------------------------------------------------------
  const modal = document.getElementById('event-modal');
  const modalTitle = document.getElementById('modal-title');
  const evTitle = document.getElementById('ev-title');
  const evDate = document.getElementById('ev-date');
  const evStart = document.getElementById('ev-start');
  const evEnd = document.getElementById('ev-end');
  const evNotes = document.getElementById('ev-notes');
  const deleteBtn = document.getElementById('ev-delete');
  const swatchesEl = document.getElementById('color-swatches');
  let pickedColor = COLORS[0];

  COLORS.forEach((c) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'color-swatch';
    sw.style.background = c;
    sw.dataset.color = c;
    sw.addEventListener('click', () => { pickedColor = c; syncSwatches(); });
    swatchesEl.appendChild(sw);
  });
  function syncSwatches() {
    swatchesEl.querySelectorAll('.color-swatch').forEach((el) => el.classList.toggle('active', el.dataset.color === pickedColor));
  }

  function openEventModal(eventId, defaultDate) {
    editingEventId = eventId || null;
    const ev = eventId ? events.find((e) => e.id === eventId) : null;
    modalTitle.textContent = ev ? 'Modifier l’événement' : 'Nouvel événement';
    evTitle.value = ev ? ev.title : '';
    evDate.value = ev ? ev.date : (defaultDate || selectedDate);
    evStart.value = ev ? (ev.start || '') : '09:00';
    evEnd.value = ev ? (ev.end || '') : '10:00';
    evNotes.value = ev ? (ev.notes || '') : '';
    pickedColor = ev ? (ev.color || COLORS[0]) : COLORS[0];
    syncSwatches();
    deleteBtn.hidden = !ev;
    modal.hidden = false;
    evTitle.focus();
  }
  function closeModal() { modal.hidden = true; editingEventId = null; }

  document.getElementById('btn-new-event').addEventListener('click', () => openEventModal(null, selectedDate));
  document.getElementById('day-panel-add').addEventListener('click', () => openEventModal(null, selectedDate));
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('ev-cancel').addEventListener('click', closeModal);
  modal.addEventListener('mousedown', (e) => { if (e.target === modal) closeModal(); });

  document.getElementById('ev-save').addEventListener('click', () => {
    if (!evTitle.value.trim()) { evTitle.focus(); return; }
    if (!evDate.value) { evDate.focus(); return; }
    if (editingEventId) {
      const ev = events.find((e) => e.id === editingEventId);
      Object.assign(ev, { title: evTitle.value.trim(), date: evDate.value, start: evStart.value, end: evEnd.value, color: pickedColor, notes: evNotes.value });
    } else {
      events.push({ id: uid(), title: evTitle.value.trim(), date: evDate.value, start: evStart.value, end: evEnd.value, color: pickedColor, notes: evNotes.value });
    }
    selectedDate = evDate.value;
    const d = new Date(evDate.value + 'T00:00:00');
    viewYear = d.getFullYear(); viewMonth = d.getMonth();
    markDirty();
    closeModal();
    renderAll();
  });
  deleteBtn.addEventListener('click', () => {
    if (!editingEventId) return;
    events = events.filter((e) => e.id !== editingEventId);
    markDirty();
    closeModal();
    renderAll();
  });
  document.addEventListener('keydown', (e) => { if (!modal.hidden && e.key === 'Escape') closeModal(); });

  // ---------------------------------------------------------------------
  // État modifié + autosauvegarde
  // ---------------------------------------------------------------------
  const autosaveKey = () => 'kakay:autosave:agenda:' + (currentFilePath || 'untitled');
  function markDirty() {
    isDirty = true;
    dirtyDot.classList.add('show');
    saveState.textContent = 'Modifications non enregistrées';
    scheduleAutosave();
  }
  const scheduleAutosave = Util.debounce(() => {
    localStorage.setItem(autosaveKey(), JSON.stringify({ events, title: docTitleInput.value, at: Date.now() }));
  }, 800);
  docTitleInput.addEventListener('input', () => {
    document.title = `${docTitleInput.value || 'Sans titre'} — Ka Agenda`;
    markDirty();
  });

  function restoreAutosave() {
    const raw = localStorage.getItem(autosaveKey());
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (!data.events) return;
      showRestoreBanner(() => {
        events = data.events;
        if (data.title) docTitleInput.value = data.title;
        renderAll();
      });
    } catch { /* ignore */ }
  }
  function showRestoreBanner(onRestore) {
    const bar = document.createElement('div');
    bar.className = 'restore-banner';
    bar.innerHTML = `
      <span>Une version non enregistrée de cet agenda a été retrouvée.</span>
      <button class="btn" id="restore-yes">Restaurer</button>
      <button class="btn" id="restore-no">Ignorer</button>`;
    document.body.appendChild(bar);
    bar.querySelector('#restore-yes').addEventListener('click', () => { onRestore(); bar.remove(); });
    bar.querySelector('#restore-no').addEventListener('click', () => { localStorage.removeItem(autosaveKey()); bar.remove(); });
  }

  // ---------------------------------------------------------------------
  // Enregistrement / ouverture .kagenda
  // ---------------------------------------------------------------------
  async function saveDocument(forcePicker = false) {
    let filePath = currentFilePath;
    if (!filePath || forcePicker) {
      const result = await window.kakay.showSaveDialog({
        defaultPath: (docTitleInput.value || 'Mon agenda') + '.kagenda',
        filters: [{ name: 'Agenda KAKAY (.kagenda)', extensions: ['kagenda'] }]
      });
      if (result.canceled || !result.filePath) return;
      filePath = result.filePath;
    }
    const bytes = await FileEngine.buildKAgenda({
      events,
      metadata: {
        titre: docTitleInput.value || 'Mon agenda', auteur: '', societe: '', description: '', motsCles: [],
        version: 1, dateCreation: new Date().toISOString(), derniereModification: new Date().toISOString()
      }
    });
    await window.kakay.writeBinary(filePath, bytes);
    currentFilePath = filePath;
    isDirty = false;
    dirtyDot.classList.remove('show');
    saveState.textContent = 'Enregistré';
    document.title = `${docTitleInput.value || 'Mon agenda'} — Ka Agenda`;
    localStorage.removeItem(autosaveKey());
  }
  document.getElementById('btn-save').addEventListener('click', () => saveDocument());

  async function loadFromPath(filePath) {
    currentFilePath = filePath;
    const ext = (await window.kakay.extname(filePath)).toLowerCase();
    if (ext === '.kagenda') {
      const bytes = await window.kakay.readBinary(filePath);
      const doc = await FileEngine.readKAgenda(bytes);
      events = doc.events || [];
      docTitleInput.value = doc.metadata.titre || (await window.kakay.basename(filePath));
    } else {
      alert("La lecture de ce format n'est pas prise en charge dans cette version de Ka Agenda.\nFormat géré : .kagenda");
    }
    document.title = `${docTitleInput.value || 'Mon agenda'} — Ka Agenda`;
    isDirty = false;
    saveState.textContent = 'Enregistré';
    renderAll();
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
    renderAll();
  }
})();
