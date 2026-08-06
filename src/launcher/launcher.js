(function () {
  const { ThemeEngine } = window.KakayCore;
  ThemeEngine.init();

  const themeBtn = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const themeLabel = document.getElementById('theme-label');

  function syncThemeButton() {
    const dark = ThemeEngine.current() === 'dark';
    window.KakayIcons.setIcon(themeIcon, dark ? 'sun' : 'moon', 14);
    themeLabel.textContent = dark ? 'Mode clair' : 'Mode sombre';
  }
  syncThemeButton();
  themeBtn.addEventListener('click', () => { ThemeEngine.toggle(); syncThemeButton(); });

  window.kakay.getVersion().then((v) => {
    document.getElementById('version-tag').textContent = 'v' + v;
  });

  document.querySelectorAll('[data-app]').forEach((btn) => {
    btn.addEventListener('click', () => openApp(btn.dataset.app));
  });
  document.querySelectorAll('[data-new]').forEach((btn) => {
    btn.addEventListener('click', () => openApp(btn.dataset.new));
  });

  function openApp(app) {
    if (app === 'writer') window.kakay.openWriter();
    else if (app === 'calc') window.kakay.openCalc();
    else if (app === 'math') window.kakay.openMath();
    else if (app === 'slider') window.kakay.openSlider();
    else if (app === 'pdf') window.kakay.openPdf();
    else if (app === 'agenda') window.kakay.openAgenda();
  }

  document.getElementById('open-file-btn').addEventListener('click', async () => {
    const result = await window.kakay.showOpenDialog({
      properties: ['openFile'],
      filters: [
        { name: 'Documents KAKAY', extensions: ['kdoc', 'kcalc', 'kmath', 'kslide', 'kagenda', 'pdf'] },
        { name: 'Ka Writer', extensions: ['kdoc', 'docx', 'odt', 'rtf', 'txt', 'md', 'html'] },
        { name: 'Ka Calc', extensions: ['kcalc', 'csv', 'tsv', 'xlsx', 'ods'] },
        { name: 'Ka Math', extensions: ['kmath'] },
        { name: 'Ka Slider', extensions: ['kslide'] },
        { name: 'Ka PDF', extensions: ['pdf'] },
        { name: 'Ka Agenda', extensions: ['kagenda'] },
        { name: 'Tous les fichiers', extensions: ['*'] }
      ]
    });
    if (result.canceled || !result.filePaths[0]) return;
    const filePath = result.filePaths[0];
    const ext = (await window.kakay.extname(filePath)).toLowerCase();
    const calcExts = ['.kcalc', '.csv', '.tsv', '.xlsx', '.xls', '.ods'];
    const app = calcExts.includes(ext) ? 'calc'
      : ext === '.kmath' ? 'math'
      : ext === '.kslide' ? 'slider'
      : ext === '.pdf' ? 'pdf'
      : ext === '.kagenda' ? 'agenda'
      : 'writer';
    remember(filePath, app);
    if (app === 'calc') window.kakay.openCalc(filePath);
    else if (app === 'math') window.kakay.openMath(filePath);
    else if (app === 'slider') window.kakay.openSlider(filePath);
    else if (app === 'pdf') window.kakay.openPdf(filePath);
    else if (app === 'agenda') window.kakay.openAgenda(filePath);
    else window.kakay.openWriter(filePath);
  });

  // ---- Récents (persistés localement, aucune donnée envoyée nulle part) ----
  const RECENTS_KEY = 'kakay:recents';
  function getRecents() {
    try { return JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]'); } catch { return []; }
  }
  function remember(filePath, app) {
    const list = getRecents().filter((r) => r.path !== filePath);
    list.unshift({ path: filePath, app, at: Date.now() });
    localStorage.setItem(RECENTS_KEY, JSON.stringify(list.slice(0, 12)));
  }
  async function renderRecents() {
    const list = getRecents();
    const ul = document.getElementById('recent-list');
    if (!list.length) return;
    ul.innerHTML = '';
    for (const item of list) {
      const li = document.createElement('li');
      li.className = 'recent__item';
      const name = await window.kakay.basename(item.path).catch(() => item.path);
      const iconMap = { calc: 'table-cells', math: 'sigma', slider: 'presentation', pdf: 'file-pdf', agenda: 'calendar', writer: 'file-word' };
      const iconName = iconMap[item.app] || 'file-word';
      li.innerHTML = `
        <span class="recent__item-icon recent__item-icon--${item.app}">${window.KakayIcons.svg(iconName, { size: 14 })}</span>
        <span class="recent__item-name">${escapeHtml(name)}</span>
        <span class="recent__item-path">${escapeHtml(item.path)}</span>`;
      li.addEventListener('click', () => {
        if (item.app === 'calc') window.kakay.openCalc(item.path);
        else if (item.app === 'math') window.kakay.openMath(item.path);
        else if (item.app === 'slider') window.kakay.openSlider(item.path);
        else if (item.app === 'pdf') window.kakay.openPdf(item.path);
        else if (item.app === 'agenda') window.kakay.openAgenda(item.path);
        else window.kakay.openWriter(item.path);
      });
      ul.appendChild(li);
    }
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  renderRecents();
})();
