// CapiFoco para Windows
// - janela principal: o próprio site (login, tarefas e atualizações continuam as mesmas)
// - mini timer sempre por cima de outros programas
// - ícone na bandeja com os minutos restantes e play/pausa no clique direito
// - iniciar junto com o Windows
// - atalhos globais: Ctrl+Alt+Espaço (play/pausa) e Ctrl+Alt+M (mini timer), funcionam em qualquer programa
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, screen, shell, globalShortcut, Notification, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { trayImage } = require('./trayicon');

const SITE = process.env.CAPI_SITE || 'https://capifoco.pages.dev/';
const ICON = path.join(__dirname, 'icon.png');
const startHidden = process.argv.includes('--hidden');

let win = null, mini = null, tray = null, quitting = false;
let state = null;            // último estado do timer vindo do site
let lastIconKey = '';

// ---------- preferências do programa ----------
const cfgFile = () => path.join(app.getPath('userData'), 'desktop.json');
let cfg = { mini: true, miniPos: null, miniDock: null, firstRun: true };
function loadCfg() { try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) }; } catch (e) {} }
function saveCfg() { try { fs.writeFileSync(cfgFile(), JSON.stringify(cfg)); } catch (e) {} }

// uma janela só: abrir de novo traz a que já está aberta
if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => showMain());
app.setAppUserModelId('app.capifoco.desktop');

// ---------- janela principal ----------
function createMain() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 560,
    title: 'CapiFoco', icon: ICON, backgroundColor: '#151B27',
    autoHideMenuBar: true, show: false,
    // sem a barra de título azul do Windows: a janela vira um cartão com os botões no tom do app
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#151B27', symbolColor: '#C9D3E6', height: 34 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: 'persist:capifoco',
      backgroundThrottling: false   // o timer continua certo com a janela escondida
    }
  });
  win.setMenuBarVisibility(false);
  // abre na hora com a cópia guardada do site (funciona até sem internet);
  // o próprio navegador confere a versão nova por trás e ela vale na próxima abertura ou no Ctrl+R
  win.loadURL(SITE);
  // Ctrl+R ou F5 recarregam o site (sem cache)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F5' || (input.control && !input.alt && (input.key === 'r' || input.key === 'R'))) { e.preventDefault(); reloadSite(); }
  });
  win.once('ready-to-show', () => { if (!startHidden) win.show(); });
  // links de fora abrem no navegador
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(SITE)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  // fechar a janela só esconde: o timer segue na bandeja e no mini timer
  win.on('close', (e) => {
    if (!quitting) { e.preventDefault(); win.hide(); }
  });
  // sem internet: tenta de novo a cada 10 s
  win.webContents.on('did-fail-load', () => setTimeout(() => { if (win && !win.isDestroyed()) win.loadURL(SITE); }, 10000));
}

function showMain() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

let lastLoad = Date.now();
/** tem internet? (pergunta rápida ao site, no máximo 4 s) */
async function online() {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
    const r = await net.fetch(SITE + 'ping.txt?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t); return r.ok;
  } catch (e) { return false; }
}
async function reloadSite() {
  if (!win || win.isDestroyed()) return;
  // sem internet não apaga a cópia guardada (senão o programa abriria em branco)
  if (!(await online())) return;
  lastLoad = Date.now();
  win.webContents.session.clearCache().catch(() => {}).finally(() => win.webContents.reloadIgnoringCache());
}
// o programa fica dias aberto na bandeja: se a página estiver velha (6 h+), o timer parado e a janela escondida, atualiza sozinho
setInterval(() => { if (Date.now() - lastLoad > 6 * 3600e3 && (!state || !state.running) && win && !win.isVisible()) reloadSite(); }, 10 * 60e3);
// versão nova do site publicada no Cloudflare: o programa percebe sozinho (a cada 5 min)
// e recarrega quando o timer não está correndo, para nunca ficar com o site antigo
let siteHash = '';
async function siteVersion() {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const r = await net.fetch(SITE + '?v=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return '';
    return require('crypto').createHash('sha1').update(await r.text()).digest('hex');
  } catch (e) { return ''; }
}
async function checkSiteUpdate() {
  const h = await siteVersion();
  if (!h) return;
  if (!siteHash) { siteHash = h; return; }
  if (h !== siteHash && (!state || !state.running)) { siteHash = h; reloadSite(); }
}
setTimeout(checkSiteUpdate, 20e3);
setInterval(checkSiteUpdate, 5 * 60e3);

// ---------- mini timer ----------
function createMini() {
  const wa = screen.getPrimaryDisplay().workArea;
  const W = 248, H = 76;
  let pos = cfg.miniPos;
  // posição salva fora das telas atuais (monitor desligado): volta para o canto
  if (pos && !screen.getAllDisplays().some(d => pos.x >= d.workArea.x - 10 && pos.y >= d.workArea.y - 10 &&
      pos.x < d.workArea.x + d.workArea.width - 40 && pos.y < d.workArea.y + d.workArea.height - 30)) pos = null;
  if (!pos) pos = { x: wa.x + wa.width - W - 18, y: wa.y + wa.height - H - 18 };
  mini = new BrowserWindow({
    width: W, height: H, x: pos.x, y: pos.y,
    frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false,
    title: 'CapiFoco mini',
    webPreferences: { preload: path.join(__dirname, 'mini-preload.js') }
  });
  // nível alto: fica por cima até de Photoshop e Illustrator em tela cheia
  mini.setAlwaysOnTop(true, 'screen-saver');
  mini.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mini.loadFile(path.join(__dirname, 'mini.html'));
  mini.once('ready-to-show', () => { if (cfg.mini) mini.showInactive(); pushMini(); });
  mini.on('moved', onMiniMoved);
  // clique direito no mini (área de arrastar): abre o menu do CapiFoco em vez do menu do Windows
  mini.on('system-context-menu', (e) => { e.preventDefault(); ipcMain.emit('mini-menu'); });
  mini.webContents.on('did-finish-load', () => { if (cfg.miniDock) dock(cfg.miniDock, true); });
  mini.on('close', (e) => { if (!quitting) { e.preventDefault(); setMini(false); } });
}

// ---------- mini timer encostado na borda (como o TickTick) ----------
// arraste o mini até a borda esquerda, direita ou de cima: ele se esconde e vira uma linha fina com o avanço do foco.
// passe o mouse na linha: ele aparece; tire o mouse: ele volta a se esconder. arraste para longe da borda: solta.
const MW = 248, MH = 76, LINE = 6, SNAP = 28;
let docked = null, peeking = false, anim = null, moving = false, hideT = null;
function waOf(b) { return screen.getDisplayMatching(b).workArea; }
function tween(to, ms = 170) {
  if (!mini || mini.isDestroyed()) return;
  clearInterval(anim);
  const from = mini.getBounds(), t0 = Date.now();
  moving = true;
  anim = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    const r = (a, b) => Math.round(a + (b - a) * e);
    mini.setBounds({ x: r(from.x, to.x), y: r(from.y, to.y), width: r(from.width, to.width), height: r(from.height, to.height) });
    if (k >= 1) { clearInterval(anim); anim = null; setTimeout(() => { moving = false; }, 80); }
  }, 12);
}
function stripBounds(side, b) {
  const wa = waOf(b);
  if (side === 'left') return { x: wa.x, y: b.y, width: LINE, height: MH };
  if (side === 'right') return { x: wa.x + wa.width - LINE, y: b.y, width: LINE, height: MH };
  return { x: b.x, y: wa.y, width: MW, height: LINE };
}
function fullBounds(side, b) {
  const wa = waOf(b);
  const y = Math.min(Math.max(b.y, wa.y), wa.y + wa.height - MH), x = Math.min(Math.max(b.x, wa.x), wa.x + wa.width - MW);
  if (side === 'left') return { x: wa.x, y, width: MW, height: MH };
  if (side === 'right') return { x: wa.x + wa.width - MW, y, width: MW, height: MH };
  return { x, y: wa.y, width: MW, height: MH };
}
function sendDock() { if (mini && !mini.isDestroyed()) mini.webContents.send('dock', { side: docked, peek: peeking }); }
function dock(side, instant) {
  docked = side; peeking = false; cfg.miniDock = side; saveCfg(); sendDock();
  const to = stripBounds(side, mini.getBounds());
  if (instant) { moving = true; mini.setBounds(to); setTimeout(() => { moving = false; }, 120); } else tween(to);
}
function undock() {
  const side = docked;
  docked = null; peeking = false; cfg.miniDock = null; saveCfg(); sendDock();
  const b = mini.getBounds();
  mini.setBounds(side ? fullBounds(side, b) : { x: b.x, y: b.y, width: MW, height: MH });
}
function peek(on) {
  if (!docked) return;
  if (on) { clearTimeout(hideT); hideT = null; }
  if (on && !peeking) { peeking = true; sendDock(); tween(fullBounds(docked, mini.getBounds()), 150); }
  else if (!on && peeking && !hideT) hideT = setTimeout(() => { peeking = false; sendDock(); tween(stripBounds(docked, mini.getBounds()), 190); hideT = null; }, 650);
}
function onMiniMoved() {
  if (moving || !mini) return;
  const b = mini.getBounds(), wa = waOf(b);
  cfg.miniPos = { x: b.x, y: b.y }; saveCfg();
  const nearL = b.x <= wa.x + SNAP, nearR = b.x + b.width >= wa.x + wa.width - SNAP, nearT = b.y <= wa.y + SNAP;
  const side = nearL ? 'left' : nearR ? 'right' : nearT ? 'top' : null;
  if (side) { docked = side; peeking = true; peek(false); cfg.miniDock = side; saveCfg(); sendDock(); }
  else if (docked) undock();
}
// o Windows não entrega o mouse para a área de arrastar do mini, então quem confere é o programa:
// a cada 90 ms vê se o cursor está em cima do mini (com uma folga) e mostra/esconde
setInterval(() => {
  if (!docked || !mini || mini.isDestroyed() || !mini.isVisible() || moving) return;
  const p = screen.getCursorScreenPoint(), b = mini.getBounds(), pad = peeking ? 14 : 2;
  const over = p.x >= b.x - pad && p.x <= b.x + b.width + pad && p.y >= b.y - pad && p.y <= b.y + b.height + pad;
  peek(over);
}, 90);
ipcMain.on('titlebar', (_e, c, sym) => {
  const ok = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  if (!win || win.isDestroyed() || !ok(c) || !ok(sym)) return;
  try { win.setTitleBarOverlay({ color: c, symbolColor: sym, height: 34 }); win.setBackgroundColor(c); } catch (e) {}
});
/**
 * mostra o mini de verdade quando você pede (botão no site, bandeja ou Ctrl+Alt+M):
 * solta da borda se estiver escondido lá, traz de volta se ficou fora da tela
 * (monitor desligado ou girado na vertical) e dá um pulso para você achar.
 */
function showMiniNow() {
  if (!mini || mini.isDestroyed()) createMini();
  clearTimeout(hideT); hideT = null;
  let b = mini.getBounds();
  if (docked) {
    b = fullBounds(docked, b);
    docked = null; peeking = false; cfg.miniDock = null; sendDock();
  }
  b = { x: b.x, y: b.y, width: MW, height: MH };
  const visible = screen.getAllDisplays().some((d) => {
    const w = d.workArea;
    return b.x >= w.x - 4 && b.y >= w.y - 4 && b.x + b.width <= w.x + w.width + 4 && b.y + b.height <= w.y + w.height + 4;
  });
  if (!visible) {
    const wa = screen.getDisplayMatching(win && !win.isDestroyed() ? win.getBounds() : b).workArea;
    b = { x: wa.x + wa.width - MW - 18, y: wa.y + wa.height - MH - 18, width: MW, height: MH };
  }
  moving = true; mini.setBounds(b); setTimeout(() => { moving = false; }, 150);
  cfg.miniPos = { x: b.x, y: b.y };
  setMini(true);
  if (!mini.isDestroyed()) mini.webContents.send('flash');
}
ipcMain.on('show-mini', () => showMiniNow());
ipcMain.on('show-main', () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); } });
ipcMain.on('mini-menu', () => {
  if (!mini || mini.isDestroyed()) return;
  const t = [];
  if (state) {
    t.push({ label: state.running ? 'Pausar' : 'Iniciar', click: () => sendCmd('toggle') });
    if (state.mode !== 'focus') t.push({ label: 'Pular pausa', click: () => sendCmd('skip') });
    if (state.mode === 'focus' && state.task) t.push({ label: 'Concluir tarefa', click: () => sendCmd('done') });
    t.push({ type: 'separator' });
  }
  if (docked) t.push({ label: 'Soltar da borda', click: () => { undock(); const wa = waOf(mini.getBounds()); mini.setPosition(wa.x + wa.width - MW - 18, wa.y + wa.height - MH - 18); } });
  t.push({ label: 'Abrir CapiFoco', click: showMain });
  t.push({ label: 'Esconder mini timer', click: () => setMini(false) });
  Menu.buildFromTemplate(t).popup({ window: mini });
});

function setMini(on) {
  cfg.mini = on; saveCfg();
  if (!mini) return;
  if (on) { mini.showInactive(); mini.setAlwaysOnTop(true, 'screen-saver'); mini.moveTop(); pushMini(); } else mini.hide();
  buildMenu();
}

function pushMini() { if (mini && !mini.isDestroyed()) mini.webContents.send('state', state); }

// ---------- bandeja ----------
function leftNow() {
  if (!state) return 0;
  return Math.max(0, state.running ? state.left - (Date.now() - state.at) : state.left);
}
function fmt(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
}
function updateTray(force) {
  if (!tray) return;
  const ms = leftNow();
  const mins = Math.ceil(ms / 60000);
  const key = state ? [state.mode, state.running, mins].join('|') : 'none';
  if (key !== lastIconKey || force) {
    lastIconKey = key;
    tray.setImage(state ? trayImage(mins, state.color, state.running) : nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    buildMenu();
  }
  tray.setToolTip(state ? `CapiFoco · ${state.label} ${fmt(ms)}${state.running ? '' : ' (pausado)'}${state.task ? '\n' + state.task : ''}` : 'CapiFoco');
}

function sendCmd(c) { if (win && !win.isDestroyed()) win.webContents.send('cmd', c); }

function autoStart() { return app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin; }
function setAutoStart(on) { app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] }); buildMenu(); }

function buildMenu() {
  if (!tray) return;
  const t = [];
  if (state) {
    t.push({ label: `${state.label} · ${fmt(leftNow())}${state.task ? ' · ' + state.task.slice(0, 40) : ''}`, enabled: false });
    t.push({ label: state.running ? 'Pausar' : 'Iniciar', click: () => sendCmd('toggle') });
    if (state.mode !== 'focus') t.push({ label: 'Pular pausa', click: () => sendCmd('skip') });
    if (state.mode === 'focus' && state.task) t.push({ label: 'Concluir tarefa', click: () => sendCmd('done') });
    t.push({ type: 'separator' });
  }
  t.push({ label: 'Mini timer por cima', type: 'checkbox', checked: !!cfg.mini, click: (i) => (i.checked ? showMiniNow() : setMini(false)) });
  t.push({ label: 'Iniciar com o Windows', type: 'checkbox', checked: autoStart(), click: (i) => setAutoStart(i.checked) });
  t.push({ type: 'separator' });
  t.push({ label: 'Abrir CapiFoco', click: showMain });
  t.push({ label: 'Atualizar CapiFoco', click: () => { reloadSite(); showMain(); } });
  t.push({ type: 'separator' });
  t.push({ label: 'Atalhos: Ctrl+Alt+Espaço play/pausa · Ctrl+Alt+D concluir · Ctrl+Alt+M mini', enabled: false });
  t.push({ label: 'Sair', click: () => { quitting = true; app.quit(); } });
  tray.setContextMenu(Menu.buildFromTemplate(t));
}

// ---------- avisos do Windows (fim de etapa e falta 1 minuto de pausa) ----------
const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function toastWin(title, body, silent) {
  try {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body, icon: ICON, silent: !!silent });
    n.on('click', showMain);
    n.show();
  } catch (e) {}
}
let warned = '';   // etapa que já recebeu o aviso de 1 minuto
function checkWarn() {
  if (!state || !state.running || state.mode === 'focus' || state.duration <= 120000) return;
  const left = leftNow(), key = state.mode + '|' + state.duration + '|' + Math.round((state.at + state.left) / 10000);
  if (left > 60000 || left < 1500 || warned === key) return;
  warned = key;
  toastWin('Falta 1 minuto de pausa', state.task ? 'Próximo foco: ' + state.task : 'Prepare o próximo foco.', true);
}

// ---------- comunicação ----------
ipcMain.on('state', (_e, s) => {
  if (!s || typeof s !== 'object') return;
  const prev = state;
  state = {
    mode: String(s.mode || 'focus'), label: String(s.label || 'Foco'), running: !!s.running,
    left: Number(s.left) || 0, at: Date.now(), duration: Number(s.duration) || 1,
    task: String(s.task || ''), color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : '#5B8DEF'
  };
  // fim de etapa (foco → pausa ou pausa → foco): pisca o ícone na barra e mostra o mini por 4 s
  if (prev && prev.mode !== state.mode) {
    if (win && !win.isDestroyed() && !win.isFocused()) win.flashFrame(true);
    if (docked) { peek(true); setTimeout(() => peek(false), 4000); }
    if (mini && !mini.isDestroyed()) mini.webContents.send('flash');
    // aviso do Windows: aparece mesmo com o CapiFoco escondido na bandeja
    if (state.mode === 'focus') toastWin('Pausa encerrada', state.task ? 'Agora: ' + state.task : 'Hora de voltar ao foco.');
    else toastWin('Pomodoro concluído', (state.mode === 'long' ? 'Pausa longa' : 'Pausa') + (state.running ? ', volta às ' + hm(Date.now() + state.left) + '.' : '.'));
  }
  updateTray(true); pushMini();
});
ipcMain.on('mini-cmd', (_e, c) => {
  if (c === 'open') showMain();
  else if (c === 'hide') setMini(false);
  else if (['toggle', 'skip', 'done'].includes(c)) sendCmd(c);
});

// ---------- início ----------
app.whenReady().then(() => {
  loadCfg();
  if (cfg.firstRun) { cfg.firstRun = false; saveCfg(); setAutoStart(true); }   // já começa ligado; dá para desligar na bandeja
  createMain();
  createMini();
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
  tray.on('click', () => { if (win.isVisible() && win.isFocused()) win.hide(); else showMain(); });
  updateTray(true);
  setInterval(() => { updateTray(false); checkWarn(); }, 1000);
  // atalhos globais (se outro programa já usar a combinação, o Windows simplesmente não registra)
  try { globalShortcut.register('Control+Alt+Space', () => sendCmd('toggle')); } catch (e) {}
  try { globalShortcut.register('Control+Alt+D', () => sendCmd('done')); } catch (e) {}   // concluir a tarefa atual
  try { globalShortcut.register('Control+Alt+M', () => (cfg.mini && mini && mini.isVisible() && !docked ? setMini(false) : showMiniNow())); } catch (e) {}
  win.on('focus', () => win.flashFrame(false));
});
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) {} });

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {});   // continua na bandeja
