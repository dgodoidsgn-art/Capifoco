/* CapiFoco · ponte para o Supabase
   Oferece ao app a mesma interface que ele usava dentro do Claude
   (window.claude.use('db' | 'user' | 'downloads')), só que salvando
   no seu próprio banco Supabase, com login e tempo real. */
(function () {
  'use strict';
  var CFG_KEY = 'capifoco:supabase';
  var cfg = null;
  try { cfg = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (e) {}
  if (!cfg && window.CAPIFOCO_CONFIG && window.CAPIFOCO_CONFIG.url) cfg = window.CAPIFOCO_CONFIG;

  var sb = null, uid = null, ready, resolveReady;
  ready = new Promise(function (r) { resolveReady = r; });

  /* ---------- helpers ---------- */
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function deepMerge(base, patch) {
    var out = isObj(base) ? clone(base) : {};
    Object.keys(patch || {}).forEach(function (k) {
      var v = patch[k];
      out[k] = (isObj(v) && isObj(out[k])) ? deepMerge(out[k], v) : clone(v);
    });
    return out;
  }
  /* 'data/users/<uid>/app/tasks/x'  ->  {coll:'app/tasks', id:'x'}
     'data/users/<uid>/timer'        ->  {coll:'root', id:'timer'}  */
  function splitDoc(path) {
    var p = String(path);
    var m = p.match(/^data\/users\/[^/]+\/(.+)$/);
    if (!m) return { external: true, path: p };
    var parts = m[1].split('/');
    var id = parts.pop();
    return { coll: parts.length ? parts.join('/') : 'root', id: id };
  }
  function splitColl(path) {
    var m = String(path).match(/^data\/users\/[^/]+\/(.+)$/);
    if (!m) return { external: true };
    return { coll: m[1] };
  }

  /* ---------- local cache + listeners ---------- */
  var cache = {};           // coll -> { id -> data }
  var loaded = {};          // coll -> Promise
  var docListeners = {};    // coll|id -> [fn]
  var collListeners = {};   // coll -> [fn]

  function snapDoc(id, data, pending) {
    return { id: id, exists: data != null, data: function () { return data == null ? undefined : clone(data); },
      metadata: { fromCache: false, hasPendingWrites: !!pending } };
  }
  function emitDoc(coll, id, pending) {
    var arr = docListeners[coll + '|' + id] || [];
    var d = (cache[coll] || {})[id];
    arr.forEach(function (fn) { try { fn(snapDoc(id, d, pending)); } catch (e) { console.error(e); } });
  }
  function emitColl(coll, pending) {
    (collListeners[coll] || []).forEach(function (l) { try { l.run(pending); } catch (e) { console.error(e); } });
  }
  function loadColl(coll) {
    if (loaded[coll]) return loaded[coll];
    loaded[coll] = ready.then(function () {
      return sb.from('docs').select('id,data').eq('coll', coll).then(function (r) {
        if (r.error) throw r.error;
        cache[coll] = cache[coll] || {};
        (r.data || []).forEach(function (row) { cache[coll][row.id] = row.data; });
      });
    });
    return loaded[coll];
  }

  /* realtime: every change to your rows arrives here */
  function startRealtime() {
    sb.channel('docs-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + uid }, function (p) {
        var row = p.new && p.new.coll ? p.new : p.old;
        if (!row || !row.coll) return;
        cache[row.coll] = cache[row.coll] || {};
        if (p.eventType === 'DELETE') delete cache[row.coll][row.id];
        else cache[row.coll][row.id] = p.new.data;
        emitDoc(row.coll, row.id, false); emitColl(row.coll, false);
      })
      .subscribe();
    startLive();
    // safety net: re-read what is on screen when the app comes back to the foreground
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      Object.keys(loaded).forEach(function (coll) { loaded[coll] = null; loadColl(coll).then(function () { emitColl(coll, false); Object.keys(cache[coll] || {}).forEach(function (id) { emitDoc(coll, id, false); }); }); });
    });
  }

  /* ---------- aviso instantâneo para o relógio ----------
     O relógio não usa login, então não recebe o realtime do banco. Em vez disso,
     cada mudança manda um "algo mudou" (sem dados) num canal com nome secreto,
     guardado em root/live. O relógio ouve esse canal e busca os dados pelas funções seguras. */
  var live = null, liveTimer = null;
  function startLive() {
    sb.from('docs').select('data').eq('coll', 'root').eq('id', 'live').maybeSingle().then(function (r) {
      var ch = r && r.data && r.data.data && r.data.data.ch;
      if (!ch) {
        var a = new Uint8Array(12); crypto.getRandomValues(a);
        ch = 'cf-' + Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
        sb.from('docs').upsert({ user_id: uid, coll: 'root', id: 'live', data: { ch: ch }, updated_at: new Date().toISOString() }, { onConflict: 'user_id,coll,id' }).then(function () {});
      }
      live = sb.channel(ch, { config: { broadcast: { self: false, ack: false } } });
      // espelho ao vivo da respiração feita no relógio
      live.on('broadcast', { event: 'breath' }, function (m) {
        try { window.dispatchEvent(new CustomEvent('capi-breath', { detail: m && m.payload })); } catch (e) {}
      });
      live.subscribe();
    }).catch(function (e) { console.warn('live', e); });
  }
  /* push para o relógio com o app fechado (função notify-watch no Supabase) */
  var pushTimer = null, pushOff = false;
  function pushWatch() {
    if (pushOff) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      if (!sb.functions) return;
      sb.functions.invoke('notify-watch', { body: {} }).then(function (r) {
        // função ainda não criada: para de tentar até recarregar a página
        if (r && r.error && /404|not found/i.test(String(r.error.message || r.error))) pushOff = true;
      }).catch(function () {});
    }, 400);
  }
  function pingLive() {
    if (!live) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function () { try { live.send({ type: 'broadcast', event: 'sync', payload: {} }); } catch (e) {} }, 250);
  }

  /* ---------- write queue (one write at a time per document) ---------- */
  var q = {};
  function serial(key, fn) { q[key] = (q[key] || Promise.resolve()).then(fn); return q[key]; }
  function upsert(coll, id, data) {
    return serial(coll + '|' + id, function () {
      return sb.from('docs').upsert({ user_id: uid, coll: coll, id: id, data: data, updated_at: new Date().toISOString() }, { onConflict: 'user_id,coll,id' })
        .then(function (r) { if (r.error) throw { code: 'unavailable', message: r.error.message }; pingLive(); if (coll === 'root' && id === 'timer') pushWatch(); });
    });
  }
  function remove(coll, id) {
    return serial(coll + '|' + id, function () {
      return sb.from('docs').delete().eq('coll', coll).eq('id', id).then(function (r) { if (r.error) throw { code: 'unavailable', message: r.error.message }; pingLive(); });
    });
  }

  /* ---------- the db API the app expects ---------- */
  var noopUnsub = function () {};
  function externalDoc() {
    return { id: '', path: '', get: function () { return Promise.resolve(snapDoc('', null)); }, set: function () { return Promise.resolve(); },
      update: function () { return Promise.resolve(); }, delete: function () { return Promise.resolve(); },
      onSnapshot: function (n) { setTimeout(function () { n(snapDoc('', null)); }, 0); return noopUnsub; }, collection: function () { return externalColl(); } };
  }
  function externalColl() {
    var q2 = { where: function () { return q2; }, orderBy: function () { return q2; }, limit: function () { return q2; },
      get: function () { return Promise.resolve(qsnap([], [])); },
      onSnapshot: function (n) { setTimeout(function () { n(qsnap([], [])); }, 0); return noopUnsub; },
      doc: function () { return externalDoc(); }, add: function () { return Promise.resolve(externalDoc()); } };
    return q2;
  }
  function qsnap(list, changes, pending) {
    return { docs: list, size: list.length, empty: !list.length, metadata: { fromCache: false, hasPendingWrites: !!pending },
      docChanges: function () { return changes || []; } };
  }

  function docRef(coll, id) {
    var key = coll + '|' + id;
    var ref = {
      id: id, path: coll + '/' + id,
      get: function () { return loadColl(coll).then(function () { return snapDoc(id, (cache[coll] || {})[id]); }); },
      set: function (data) {
        cache[coll] = cache[coll] || {}; cache[coll][id] = clone(data);
        emitDoc(coll, id, true); emitColl(coll, true);
        return upsert(coll, id, clone(data));
      },
      update: function (patch) {
        return loadColl(coll).then(function () {
          var cur = (cache[coll] || {})[id];
          if (cur == null) throw { code: 'invalid_argument', message: 'document does not exist' };
          var next = deepMerge(cur, patch);
          cache[coll][id] = next; emitDoc(coll, id, true); emitColl(coll, true);
          return upsert(coll, id, clone(next));
        });
      },
      delete: function () {
        if (cache[coll]) delete cache[coll][id];
        emitDoc(coll, id, true); emitColl(coll, true);
        return remove(coll, id);
      },
      onSnapshot: function (next) {
        (docListeners[key] = docListeners[key] || []).push(next);
        loadColl(coll).then(function () { next(snapDoc(id, (cache[coll] || {})[id])); }).catch(function (e) { console.warn(e); });
        return function () { docListeners[key] = (docListeners[key] || []).filter(function (f) { return f !== next; }); };
      },
      collection: function (name) { return collRef(coll === 'root' ? id + '/' + name : coll + '/' + id + '/' + name); }
    };
    return ref;
  }

  function collRef(coll, spec) {
    spec = spec || { where: [], order: null, limit: 0 };
    function run() {
      var all = cache[coll] || {};
      var list = Object.keys(all).map(function (id) { return { id: id, data: all[id] }; });
      spec.where.forEach(function (w) {
        list = list.filter(function (x) { var v = (x.data || {})[w[0]];
          switch (w[1]) { case '==': return v === w[2]; case '!=': return v !== w[2]; case '<': return v < w[2]; case '<=': return v <= w[2];
            case '>': return v > w[2]; case '>=': return v >= w[2]; case 'in': return (w[2] || []).indexOf(v) >= 0; case 'not-in': return (w[2] || []).indexOf(v) < 0;
            case 'array-contains': return Array.isArray(v) && v.indexOf(w[2]) >= 0; default: return true; } });
      });
      if (spec.order) { var f = spec.order[0], dir = spec.order[1] === 'desc' ? -1 : 1;
        list.sort(function (a, b) { var x = (a.data || {})[f], y = (b.data || {})[f]; if (x === y) return 0; if (x == null) return 1; if (y == null) return -1; return x < y ? -dir : dir; }); }
      else list.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      if (spec.limit) list = list.slice(0, spec.limit);
      return list.map(function (x) { return snapDoc(x.id, x.data); });
    }
    var ref = {
      path: coll,
      doc: function (id) { return docRef(coll, id || ('d' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8))); },
      add: function (data) { var r = ref.doc(); return r.set(data).then(function () { return r; }); },
      where: function (a, op, b) { return collRef(coll, { where: spec.where.concat([[a, op, b]]), order: spec.order, limit: spec.limit }); },
      orderBy: function (f, d) { return collRef(coll, { where: spec.where, order: [f, d || 'asc'], limit: spec.limit }); },
      limit: function (n) { return collRef(coll, { where: spec.where, order: spec.order, limit: n }); },
      get: function () { return loadColl(coll).then(function () { return qsnap(run(), []); }); },
      onSnapshot: function (next) {
        var l = { run: function (pending) { next(qsnap(run(), [], pending)); } };
        (collListeners[coll] = collListeners[coll] || []).push(l);
        loadColl(coll).then(function () { l.run(false); }).catch(function (e) { console.warn(e); });
        return function () { collListeners[coll] = (collListeners[coll] || []).filter(function (x) { return x !== l; }); };
      }
    };
    return ref;
  }

  /* ---------- salas de foco: presença em tempo real + ranking ---------- */
  var myName = '', knownNames = {};
  var roomCh = null, roomName = null, roomPeers = [], peerCbs = [], myPres = null;
  var tabKey = 't' + Math.random().toString(36).slice(2, 10);
  function roomSync() {
    var st = roomCh ? roomCh.presenceState() : {};
    roomPeers = [];
    Object.keys(st).forEach(function (k) {
      var metas = st[k] || []; var m = metas[metas.length - 1]; if (!m || !m.p) return;
      if (m.by && m.name) knownNames[m.by] = m.name;
      roomPeers.push({ peer: k, kind: 'viewer', by: m.by, isMe: m.by === uid, presence: m.p });
    });
    peerCbs.forEach(function (cb) { try { cb(); } catch (e) { console.error(e); } });
  }
  var ROOM = {
    presence: function (p) {
      myPres = p;
      var want = p && p.room ? 'sala-' + p.room : null;
      if (want !== roomName) {
        if (roomCh) { try { roomCh.untrack(); sb.removeChannel(roomCh); } catch (e) {} roomCh = null; roomPeers = []; }
        roomName = want;
        if (want) {
          var ch = sb.channel(want, { config: { presence: { key: tabKey } } });
          roomCh = ch;
          ch.on('presence', { event: 'sync' }, roomSync).subscribe(function (status) {
            if (status === 'SUBSCRIBED' && roomCh === ch) ch.track({ by: uid, name: myName, p: myPres });
          });
        }
        peerCbs.forEach(function (cb) { try { cb(); } catch (e) {} });
        return Promise.resolve();
      }
      if (roomCh) return Promise.resolve(roomCh.track({ by: uid, name: myName, p: p })).catch(function () {});
      return Promise.resolve();
    },
    peers: function () { return roomPeers; },
    onPeers: function (cb) { peerCbs.push(cb); return function () { peerCbs = peerCbs.filter(function (x) { return x !== cb; }); }; }
  };
  var rankListeners = [];
  function rankDoc(id) {
    return {
      set: function (body) {
        if (id !== uid) return Promise.resolve();
        return sb.from('rank').upsert({ user_id: uid, room: body.room || null, week: body.week || null, min: Math.round(body.min || 0), name: myName, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
          .then(function () { rankListeners.forEach(function (f) { f(); }); });
      },
      get: function () { return Promise.resolve(snapDoc(id, null)); }, update: function () { return Promise.resolve(); }, delete: function () { return Promise.resolve(); },
      onSnapshot: function (n) { setTimeout(function () { n(snapDoc(id, null)); }, 0); return noopUnsub; }
    };
  }
  function rankColl(spec) {
    spec = spec || { where: [], limit: 50 };
    var api = {
      where: function (a, op, b) { return rankColl({ where: spec.where.concat([[a, b]]), limit: spec.limit }); },
      orderBy: function () { return api; },
      limit: function (n) { return rankColl({ where: spec.where, limit: n }); },
      doc: function (id) { return rankDoc(id); },
      onSnapshot: function (next) {
        var dead = false;
        function run() {
          if (dead) return;
          var q = sb.from('rank').select('user_id,room,week,min,name');
          spec.where.forEach(function (w) { q = q.eq(w[0], w[1]); });
          q.order('min', { ascending: false }).limit(spec.limit || 50).then(function (r) {
            if (dead || r.error) return;
            var docs = (r.data || []).map(function (x) { if (x.name) knownNames[x.user_id] = x.name; return snapDoc(x.user_id, { room: x.room, week: x.week, min: x.min }); });
            next(qsnap(docs, []));
          });
        }
        run(); var iv = setInterval(run, 30000); rankListeners.push(run);
        return function () { dead = true; clearInterval(iv); rankListeners = rankListeners.filter(function (f) { return f !== run; }); };
      },
      get: function () { return Promise.resolve(qsnap([], [])); }
    };
    return api;
  }

  var DB = {
    doc: function (path) {
      var r = String(path).match(/^rank\/(.+)$/); if (r) return rankDoc(r[1]);
      var s = splitDoc(path); return s.external ? externalDoc() : docRef(s.coll, s.id);
    },
    collection: function (path) {
      if (String(path) === 'rank') return rankColl();
      var s = splitColl(path); return s.external ? externalColl() : collRef(s.coll);
    }
  };
  var USER = {
    id: function () { return ready.then(function () { return uid; }); },
    me: function () { return ready.then(function () { return { id: uid, name: myName }; }); },
    profiles: function (ids) {
      var o = {}; [].concat(ids || []).forEach(function (i) { o[i] = { id: i, name: i === uid ? myName : (knownNames[i] || '') }; });
      return Promise.resolve(o);
    },
    isOwner: function () { return true; }, canEdit: function () { return true; }, can: function () { return true; }
  };
  var DOWNLOADS = {
    save: function (req) {
      return new Promise(function (res) {
        var blob = req.data instanceof Blob ? req.data : new Blob([req.data]);
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = req.filename || 'capifoco';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); res(); }, 400);
      });
    }
  };
  window.claude = {
    use: function (name) {
      if (name === 'db') return ready.then(function () { return DB; });
      if (name === 'user') return ready.then(function () { return USER; });
      if (name === 'downloads') return Promise.resolve(DOWNLOADS);
      if (name === 'room') return ready.then(function () { return ROOM; });
      return Promise.resolve(null);
    }
  };

  /* ---------- tela de configuração e login ---------- */
  var css = '.cf-gate{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:16px;background:var(--bg,#EBF2F1);font-family:Poppins,system-ui,sans-serif;color:var(--ink,#12231F)}' +
    '.cf-card{width:min(420px,100%);background:var(--surface,#FFFFFF);border:1px solid var(--line,#D3E0DD);border-radius:20px;padding:26px 22px;box-shadow:0 20px 50px rgba(10,20,18,.15)}' +
    '.cf-card h1{margin:10px 0 4px;font-size:22px;text-align:center}.cf-card p{margin:0 0 16px;color:var(--muted,#546866);font-size:14px;text-align:center}' +
    '.cf-card label{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#546866);margin:10px 0 4px}' +
    '.cf-card input{width:100%;box-sizing:border-box;border:1px solid var(--line,#D3E0DD);background:var(--surface2,#F2F7F6);border-radius:10px;padding:11px 12px;font:inherit;font-size:15px;color:inherit}' +
    '.cf-card button{width:100%;margin-top:14px;border:0;border-radius:12px;padding:12px;font:inherit;font-weight:700;font-size:15px;cursor:pointer;background:var(--focus,#17875A);color:#FFFFFF}' +
    '.cf-card button.alt{background:transparent;color:var(--muted,#546866);font-weight:600;margin-top:6px}' +
    '.cf-msg{min-height:20px;margin-top:10px;font-size:13px;text-align:center;color:#B3261E}.cf-msg.ok{color:var(--focus,#17875A)}.cf-logo{width:64px;height:64px;margin:0 auto;display:block}';
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function gate(html) {
    var st = document.getElementById('cf-style'); if (!st) { st = document.createElement('style'); st.id = 'cf-style'; st.textContent = css; document.head.appendChild(st); }
    var g = document.getElementById('cf-gate'); if (g) g.remove();
    g = el('<div class="cf-gate" id="cf-gate" data-notr><div class="cf-card">' + html + '</div></div>'); document.body.appendChild(g); return g;
  }
  var LOGO = '<img class="cf-logo" src="icon.svg" alt="CapiFoco" width="64" height="64">';

  function showSetup(msg) {
    var g = gate(LOGO + '<h1>Conectar ao seu banco</h1><p>Cole os dados do seu projeto no Supabase (Project Settings → API). Isso só é feito uma vez neste aparelho.</p>' +
      '<label for="cf-url">Project URL</label><input id="cf-url" placeholder="https://xxxx.supabase.co" autocomplete="off">' +
      '<label for="cf-key">Chave pública (anon ou publishable)</label><input id="cf-key" placeholder="eyJ… ou sb_publishable_…" autocomplete="off">' +
      '<button id="cf-save">Continuar</button><div class="cf-msg" id="cf-msg"></div>');
    if (msg) g.querySelector('#cf-msg').textContent = msg;
    g.querySelector('#cf-save').onclick = function () {
      var url = g.querySelector('#cf-url').value.trim().replace(/\/+$/, ''), key = g.querySelector('#cf-key').value.trim();
      if (!/^https:\/\/.+/.test(url) || key.length < 20) { g.querySelector('#cf-msg').textContent = 'Confira a URL e a chave.'; return; }
      if (/service_role|sb_secret_/.test(key)) { g.querySelector('#cf-msg').textContent = 'Essa é a chave secreta. Use a chave pública (anon ou publishable).'; return; }
      cfg = { url: url, key: key }; try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
      start();
    };
  }

  function showLogin(mode, msg, ok) {
    mode = mode || 'in';
    var g = gate(LOGO + '<h1>' + (mode === 'up' ? 'Criar sua conta' : 'Entrar no CapiFoco') + '</h1><p>' + (mode === 'up' ? 'Use seu e-mail e escolha uma senha.' : 'Seus dados ficam sincronizados em todos os aparelhos.') + '</p>' +
      '<label for="cf-email">E-mail</label><input id="cf-email" type="email" autocomplete="email">' +
      '<label for="cf-pass">Senha</label><input id="cf-pass" type="password" autocomplete="' + (mode === 'up' ? 'new-password' : 'current-password') + '">' +
      '<button id="cf-go">' + (mode === 'up' ? 'Criar conta' : 'Entrar') + '</button>' +
      '<button class="alt" id="cf-switch">' + (mode === 'up' ? 'Já tenho conta' : 'Criar uma conta') + '</button>' +
      '<button class="alt" id="cf-reset">Trocar o banco conectado</button><div class="cf-msg" id="cf-msg"></div>');
    var m = g.querySelector('#cf-msg'); if (msg) { m.textContent = msg; if (ok) m.classList.add('ok'); }
    g.querySelector('#cf-switch').onclick = function () { showLogin(mode === 'up' ? 'in' : 'up'); };
    g.querySelector('#cf-reset').onclick = function () { try { localStorage.removeItem(CFG_KEY); } catch (e) {} location.reload(); };
    var go = function () {
      var email = g.querySelector('#cf-email').value.trim(), pass = g.querySelector('#cf-pass').value;
      if (!email || pass.length < 6) { m.textContent = 'Informe o e-mail e uma senha de pelo menos 6 caracteres.'; return; }
      m.classList.remove('ok'); m.textContent = 'Aguarde…';
      var p = mode === 'up' ? sb.auth.signUp({ email: email, password: pass }) : sb.auth.signInWithPassword({ email: email, password: pass });
      p.then(function (r) {
        if (r.error) { m.textContent = traduzErro(r.error.message); return; }
        if (mode === 'up' && !r.data.session) { showLogin('in', 'Conta criada. Confirme pelo link que chegou no seu e-mail e depois entre aqui.', true); return; }
      });
    };
    g.querySelector('#cf-go').onclick = go;
    g.querySelector('#cf-pass').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }
  function traduzErro(t) {
    if (/Invalid login/i.test(t)) return 'E-mail ou senha incorretos.';
    if (/Email not confirmed/i.test(t)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
    if (/already registered/i.test(t)) return 'Esse e-mail já tem conta. Use "Já tenho conta".';
    if (/Failed to fetch|NetworkError/i.test(t)) return 'Sem conexão com o banco. Confira a internet e a URL do projeto.';
    return t;
  }

  /* ---------- relógio: gerar código de pareamento (fica em Ajustes) ---------- */
  function addWatchSettings() {
    var form = document.getElementById('settingsForm'); if (!form || document.getElementById('cf-watch')) return;
    var box = el('<div class="data-box" id="cf-watch"><div class="lbl">Relógios (Galaxy e Garmin)</div>' +
      '<p class="note" style="margin:0">Abra o CapiFoco no relógio (ou em Saúde e ajustes, no app do celular Android) e digite o código que aparecer aqui. O código vale 10 minutos e só pode ser usado uma vez.</p>' +
      '<div class="data-row"><button type="button" class="sub-btn" id="cf-pair">Gerar código</button><strong id="cf-code" style="font-size:24px;letter-spacing:.2em"></strong></div>' +
      '<ul class="log" id="cf-devices"></ul>' +
      '<div class="data-row"><button type="button" class="sub-btn" id="cf-logout">Sair da conta</button></div></div>');
    var nameBox = el('<div class="data-box" id="cf-name"><div class="lbl">Seu nome nas salas de foco</div>' +
      '<div class="data-row"><input type="text" id="cf-name-in" maxlength="30" style="flex:1;min-width:0;border:1px solid var(--line);background:var(--surface2);border-radius:10px;padding:8px 10px;font:inherit">' +
      '<button type="button" class="sub-btn" id="cf-name-save">Salvar</button></div></div>');
    var bkBox = el('<div class="data-box" id="cf-backups"><div class="lbl">Cópias de segurança</div>' +
      '<p class="note" style="margin:0">Uma cópia automática por dia, guardada por 7 dias. Restaurar volta tudo para aquele dia; antes disso, o estado atual também é guardado.</p>' +
      '<ul class="log" id="cf-bk-list"></ul>' +
      '<div class="data-row"><button type="button" class="sub-btn" id="cf-bk-now">Fazer cópia agora</button><span class="note" id="cf-bk-msg"></span></div></div>');
    var zBox = el('<div class="data-box" id="cf-zerar"><div class="lbl">Zerar conta</div>' +
      '<p class="note" style="margin:0">Apaga todos os registros: focos, tarefas, hábitos, respirações, conquistas, troféus, nova fase e ganhos. ' +
      'Seus ajustes, seu login e os relógios conectados continuam. Antes de apagar, uma cópia fica guardada em "Cópias de segurança".</p>' +
      '<div class="data-row"><button type="button" class="sub-btn" id="cf-z-go" style="color:#D9534F;border-color:#D9534F">Zerar tudo</button></div>' +
      '<div id="cf-z-ask" hidden><p class="note" style="margin:6px 0">Para confirmar, digite <b>ZERAR</b>:</p>' +
      '<div class="data-row"><input type="text" id="cf-z-in" autocomplete="off" style="flex:1;min-width:0;border:1px solid var(--line);background:var(--surface2);border-radius:10px;padding:8px 10px;font:inherit;text-transform:uppercase">' +
      '<button type="button" class="sub-btn" id="cf-z-ok" disabled style="background:#D9534F;color:#FFFFFF;border-color:#D9534F">Apagar tudo</button>' +
      '<button type="button" class="sub-btn" id="cf-z-no">Cancelar</button></div><span class="note" id="cf-z-msg"></span></div></div>');
    // os ajustes já podem ter sido reorganizados em seções: insere direto no formulário (as seções pegam de lá)
    var ref = form.querySelector(':scope > .data-box'); form.insertBefore(box, ref || null);
    form.insertBefore(nameBox, box); form.insertBefore(bkBox, box.nextSibling); form.insertBefore(zBox, bkBox.nextSibling);
    var zAsk = zBox.querySelector('#cf-z-ask'), zIn = zBox.querySelector('#cf-z-in'), zOk = zBox.querySelector('#cf-z-ok');
    zBox.querySelector('#cf-z-go').onclick = function () { zAsk.hidden = false; zIn.value = ''; zOk.disabled = true; zIn.focus(); };
    zBox.querySelector('#cf-z-no').onclick = function () { zAsk.hidden = true; };
    zIn.oninput = function () { zOk.disabled = zIn.value.trim().toUpperCase() !== 'ZERAR'; };
    zIn.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if (!zOk.disabled) zOk.click(); } };
    zOk.onclick = function () {
      var msg = zBox.querySelector('#cf-z-msg'); zOk.disabled = true; msg.textContent = 'Apagando…';
      sb.rpc('reset_account').then(function (res) {
        if (res.error) {
          zOk.disabled = false; console.warn(res.error);
          msg.textContent = /reset_account/.test(res.error.message || '') ? 'Rode o zerar.sql no Supabase primeiro.' : 'Não foi possível zerar. Tente de novo.';
          return;
        }
        ['T', 'tasks', 'days', 'habits', 'phase', 'breathLocal', 'earnLocal'].forEach(function (k) { try { localStorage.removeItem('foco:' + k); } catch (e) {} });
        msg.textContent = 'Pronto! Recarregando…';
        setTimeout(function () { location.reload(); }, 600);
      });
    };
    nameBox.querySelector('#cf-name-in').value = myName;
    nameBox.querySelector('#cf-name-save').onclick = function () {
      var v = nameBox.querySelector('#cf-name-in').value.trim().slice(0, 30); if (!v) return;
      myName = v; sb.auth.updateUser({ data: { name: v } }).then(function () {});
      sb.from('rank').update({ name: v }).eq('user_id', uid).then(function () {});
      if (roomCh && myPres) roomCh.track({ by: uid, name: myName, p: myPres });
      nameBox.querySelector('#cf-name-save').textContent = 'Salvo';
      setTimeout(function () { nameBox.querySelector('#cf-name-save').textContent = 'Salvar'; }, 1500);
    };
    bkBox.querySelector('#cf-bk-now').onclick = function () {
      var msg = bkBox.querySelector('#cf-bk-msg'); msg.textContent = 'Copiando…';
      sb.rpc('backup_now').then(function (r) { msg.textContent = r.error ? 'Não foi possível copiar' : 'Cópia feita'; listBackups(); });
    };
    listBackups();
    box.querySelector('#cf-pair').onclick = function () {
      var code = String(Math.floor(100000 + Math.random() * 900000));
      sb.from('pairs').insert({ code: code }).then(function (r) {
        box.querySelector('#cf-code').textContent = r.error ? 'erro' : code;
        if (r.error) console.warn(r.error);
      });
    };
    box.querySelector('#cf-logout').onclick = function () { sb.auth.signOut().then(function () { location.reload(); }); };
    listDevices();
  }
  function listBackups() {
    var ul = document.getElementById('cf-bk-list'); if (!ul) return;
    var kinds = { auto: 'automática', manual: 'feita por você', antes: 'antes de restaurar', reset: 'antes de zerar' };
    sb.from('backups').select('day,kind,docs,created_at').order('created_at', { ascending: false }).limit(12).then(function (r) {
      ul.textContent = '';
      if (r.error) { var e = document.createElement('li'); e.className = 'empty'; e.textContent = 'Rode o extras.sql no Supabase para ativar as cópias.'; ul.appendChild(e); return; }
      if (!(r.data || []).length) { var e2 = document.createElement('li'); e2.className = 'empty'; e2.textContent = 'A primeira cópia automática sai esta madrugada.'; ul.appendChild(e2); return; }
      r.data.forEach(function (b) {
        var li = document.createElement('li'); var n = document.createElement('span'); n.className = 'n';
        n.textContent = new Date(b.created_at).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' · ' + (kinds[b.kind] || b.kind) + ' · ' + b.docs + ' itens';
        var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'link-btn'; btn.textContent = 'Restaurar';
        btn.onclick = function () {
          if (!window.confirm('Voltar todos os seus dados para esta cópia? O estado atual fica guardado como "antes de restaurar".')) return;
          btn.textContent = 'Restaurando…';
          sb.rpc('restore_backup', { p_day: b.day, p_kind: b.kind }).then(function (res) {
            if (res.error) { btn.textContent = 'Erro'; console.warn(res.error); return; }
            location.reload();
          });
        };
        li.append(n, btn); ul.appendChild(li);
      });
    });
  }
  function listDevices() {
    var ul = document.getElementById('cf-devices'); if (!ul) return;
    sb.from('devices').select('token,name,created_at,last_seen').order('created_at', { ascending: true }).then(function (r) {
      ul.textContent = '';
      var list = r.data || [];
      if (!list.length) { var e = document.createElement('li'); e.className = 'empty'; e.textContent = 'Nenhum relógio conectado.'; ul.appendChild(e); return; }
      function ago(t) {
        if (!t) return 'nunca usado';
        var m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
        if (m < 2) return 'usado agora';
        if (m < 60) return 'usado há ' + m + ' min';
        if (m < 1440) return 'usado há ' + Math.round(m / 60) + ' h';
        return 'usado há ' + Math.round(m / 1440) + ' dias';
      }
      list.forEach(function (d) {
        var li = document.createElement('li'); var n = document.createElement('span'); n.className = 'n';
        n.textContent = (d.name || 'Relógio') + ' · conectado em ' + new Date(d.created_at).toLocaleDateString() + ' · ' + ago(d.last_seen);
        var b = document.createElement('button'); b.type = 'button'; b.className = 'link-btn'; b.textContent = 'Desconectar';
        var armed = null;
        b.onclick = function () {
          if (!armed) { b.textContent = 'Confirmar?'; armed = setTimeout(function () { armed = null; b.textContent = 'Desconectar'; }, 3000); return; }
          clearTimeout(armed); b.disabled = true;
          sb.from('devices').delete().eq('token', d.token).then(listDevices);
        };
        li.append(n, b); ul.appendChild(li);
      });
    });
  }

  /* ---------- início ---------- */
  function start() {
    if (!cfg) { showSetup(); return; }
    if (!window.supabase || !window.supabase.createClient) { showSetup('Não foi possível carregar o Supabase. Confira a internet.'); return; }
    try { sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } }); }
    catch (e) { showSetup('URL ou chave inválida.'); return; }
    window.CAPIFOCO_SB = sb;
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (s) onSignedIn(s); else showLogin('in');
    }).catch(function () { showSetup('Não foi possível conectar. Confira a URL e a chave.'); });
    sb.auth.onAuthStateChange(function (ev, s) { if (ev === 'SIGNED_IN' && s && !uid) onSignedIn(s); });
  }
  function onSignedIn(s) {
    if (uid) return; uid = s.user.id;
    myName = (s.user.user_metadata && s.user.user_metadata.name) || String(s.user.email || '').split('@')[0] || 'Eu';
    var g = document.getElementById('cf-gate'); if (g) g.remove();
    startRealtime(); resolveReady();
    var open = document.getElementById('openSettings');
    if (open) open.addEventListener('click', function () { setTimeout(addWatchSettings, 0); setTimeout(listDevices, 50); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
