// Vistas y navegación del prototipo (SPA con rutas por hash).
(function () {
  'use strict';

  const S = window.Store;
  const $app = document.getElementById('app');
  let draft = null;                 // cuenta en creación (wizard)
  const ui = { proof: null, justPaid: null };

  // ---------- utilidades ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => `${esc(S.state.currency)} ${(Number(n) || 0).toFixed(2)}`;
  const fmtDate = (t) => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' });
  // Día de la cuenta: "AAAA-MM-DD" en el formulario, medianoche local al guardar.
  const toDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fromDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  // Las cuentas creadas antes de que existiera este dato usan el día en que se registraron.
  const billDay = (b) => b.date || new Date(b.createdAt).setHours(0, 0, 0, 0);
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'ahora';
    if (m < 60) return `hace ${m} min`;
    const h = Math.round(m / 60);
    if (h < 24) return `hace ${h} h`;
    return `hace ${Math.round(h / 24)} d`;
  }
  const ic = (d, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    divide: '<circle cx="12" cy="6" r="1.4"/><line x1="5" y1="12" x2="19" y2="12"/><circle cx="12" cy="18" r="1.4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    clip: '<path d="m21.4 11-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    next: '<path d="M9 18l6-6-6-6"/>',
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
    groups: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4.2a4 4 0 0 1 0 7.6"/><path d="M22 21c0-3-1.3-5-4-5.7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3-6 8-6s8 2 8 6"/>',
  };
  const av = (u, cls = '') => u
    ? `<span class="av ${cls}" style="--c:${u.color}" data-l="${esc(u.name.charAt(0).toUpperCase())}" aria-hidden="true">${esc(u.name.charAt(0).toUpperCase())}</span>` : '';
  const STATUS = {
    pending: ['Pendiente', 'amber'], reported: ['Por confirmar', 'blue'],
    confirmed: ['Pagado', 'green'], rejected: ['Rechazado', 'red'],
  };
  const chip = (s) => { const [t, c] = STATUS[s] || STATUS.pending; return `<span class="status ${c}">${t}</span>`; };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  // Cómo se dibuja una persona en una cuenta: llena = pagó, contorno = por confirmar, punteada = falta.
  const payCls = (b, uid) => {
    const st = uid === b.payerId ? 'confirmed' : (b.payments[uid] || {}).status;
    if (st === 'confirmed') return ui.justPaid === b.id + uid ? 'fill-in' : '';
    return st === 'reported' ? 'wait' : 'due';
  };

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // Reduce imágenes antes de guardarlas en localStorage.
  function fileToDataURL(file, max = 900, q = 0.78) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc);
        c.height = Math.round(img.height * sc);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', q));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Imagen no válida')); };
      img.src = url;
    });
  }

  // Genera una imagen con texto (boleta/comprobante de ejemplo) para probar el OCR sin foto real.
  function textImage(lines, name) {
    const W = 620, pad = 36;
    const h = lines.reduce((s, l) => s + (l.size || 24) * 1.5, pad * 2);
    const c = document.createElement('canvas');
    c.width = W; c.height = Math.round(h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, c.height);
    ctx.fillStyle = '#111';
    let y = pad;
    for (const l of lines) {
      const size = l.size || 24;
      y += size * 1.5;
      ctx.font = `${l.bold ? 'bold ' : ''}${size}px "Courier New", monospace`;
      ctx.textAlign = l.center ? 'center' : 'left';
      ctx.fillText(l.t, l.center ? W / 2 : pad, y - size * 0.4);
    }
    return new Promise((res) => c.toBlob((b) => res(new File([b], name, { type: 'image/png' })), 'image/png'));
  }

  const sampleReceipt = () => textImage([
    { t: 'PIZZERIA NAPOLI', bold: true, size: 30, center: true },
    { t: 'Av. Los Olivos 123', center: true },
    { t: 'BOLETA DE VENTA B001-004512', center: true },
    { t: 'FECHA: 28/11/2026  21:43' },
    { t: '' },
    { t: '2 PIZZA AMERICANA FAM    91.80' },
    { t: '1 LASAGNA DE CARNE       34.50' },
    { t: '3 CERVEZA ARTESANAL      36.00' },
    { t: '2 LIMONADA FROZEN        19.00' },
    { t: '1 TIRAMISU               16.00' },
    { t: '' },
    { t: 'SUBTOTAL                197.30' },
    { t: 'TOTAL                   197.30', bold: true },
    { t: '' },
    { t: 'GRACIAS POR SU VISITA', center: true },
  ], 'boleta-ejemplo.png');

  const sampleProof = (amount, payee, from) => textImage([
    { t: 'Pago enviado', bold: true, size: 30, center: true },
    { t: '' },
    { t: `${S.state.currency} ${amount.toFixed(2)}`, bold: true, size: 48, center: true },
    { t: '' },
    { t: `Para: ${payee}` },
    { t: `De: ${from}` },
    { t: `Fecha: ${new Date().toLocaleDateString('es')}` },
    { t: 'Nro. de operacion: 08412377' },
  ], 'comprobante-ejemplo.png');

  // ---------- router ----------
  const route = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const go = (path) => { location.hash = '#/' + path; };
  let lastView = null;

  // render() reemplaza todo el HTML: esto permite devolver el foco al mismo control.
  const FOCUS_ATTRS = ['data-action', 'data-change', 'data-input', 'data-i', 'data-u', 'data-f', 'data-id', 'data-mode'];
  function focusKey() {
    const el = document.activeElement;
    if (!el || !$app.contains(el)) return null;
    return FOCUS_ATTRS.filter((a) => el.hasAttribute(a)).map((a) => `[${a}="${CSS.escape(el.getAttribute(a))}"]`).join('') || null;
  }

  // Si un campo cambia justo al presionar un botón, redibujar en ese instante se llevaría el botón
  // y el clic se perdería: mientras el puntero está abajo, el redibujado espera.
  let pressing = false, pendingRender = false;
  document.addEventListener('pointerdown', (e) => { pressing = !!e.target.closest('button, a'); }, true);
  document.addEventListener('click', () => { pressing = false; }, true);
  ['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, () => setTimeout(() => {
    pressing = false;
    if (pendingRender) render();
  }, 0), true));

  function render() {
    if (pressing) { pendingRender = true; return; }
    pendingRender = false;
    const [a, b, c] = route();
    let v;
    if (!a) v = Home();
    else if (a === 'new') v = PickGroup();
    else if (a === 'groups') v = Groups();
    else if (a === 'group' && c === 'new') v = NewBill(b);
    else if (a === 'group') v = Group(b);
    else if (a === 'bill') v = Bill(b);
    else if (a === 'join') v = Join(b);
    else if (a === 'notifications') v = Notifications();
    else if (a === 'profile') v = Profile();
    else v = NotFound();
    const view = location.hash + (v.focus && draft ? '|' + draft.step : '');
    const same = lastView === view;
    const y = window.scrollY;
    const key = same ? focusKey() : null;
    $app.innerHTML = Shell(v, a, b);
    window.scrollTo(0, same ? y : 0);
    if (key) {
      const el = $app.querySelector(key);
      if (el) el.focus({ preventScroll: true });
    } else if (!same && lastView !== null) {
      const h = $app.querySelector('main h1');
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
    lastView = view;
    ui.justPaid = null;
  }

  function Shell(v, a, b) {
    const me = S.me();
    const unread = S.state.notifications.filter((n) => n.userId === me.id && !n.read).length;
    const users = S.state.users.map((u) =>
      `<option value="${u.id}" ${u.id === me.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('');
    const section = { '': 'home', groups: 'groups', group: 'groups', join: 'groups', notifications: 'bell', profile: 'user' }[a || ''];
    const badge = unread ? `<span class="badge">${unread}<span class="vh"> sin leer</span></span>` : '';
    const item = (id, href, label, cls, size) =>
      `<a class="${cls}" href="#/${href}" ${section === id ? 'aria-current="page"' : ''}>${ic(I[id], size)}<span>${label}</span>${id === 'bell' ? badge : ''}</a>`;
    const newHref = a === 'group' && S.group(b) ? `group/${b}/new` : 'new';
    const narrow = v.narrow ? 'narrow' : '';
    return `
      <div class="side">
        <a class="brand" href="#/">Cobrador</a>
        <nav class="side-nav" aria-label="Principal">
          ${item('home', '', 'Inicio', '', 20)}${item('groups', 'groups', 'Grupos', '', 20)}${item('bell', 'notifications', 'Avisos', '', 20)}${item('user', 'profile', 'Perfil', '', 20)}
        </nav>
        ${a && a !== 'group' && a !== 'new' && !v.focus ? `<a class="btn primary side-cta" href="#/new">${ic(I.plus)} Cobrar una cuenta</a>` : ''}
        <label class="demo"><span>Prototipo: ver como</span>
          <select data-change="switch-user">${users}</select>
        </label>
      </div>
      <header class="top ${narrow} ${v.back === undefined ? 'root' : ''}">
        ${v.back !== undefined
          ? `<a class="back" href="#/${v.back}">${ic(I.back, 22)}<span>${esc(v.backLabel || 'Inicio')}</span></a>`
          : '<a class="brand" href="#/">Cobrador</a>'}
      </header>
      <main class="page ${narrow} ${v.focus ? 'focus' : ''}">${v.body}</main>
      ${v.focus ? '' : `<nav class="tabs" aria-label="Principal">
        ${item('home', '', 'Inicio', 'tab', 22)}${item('groups', 'groups', 'Grupos', 'tab', 22)}
        <a class="tab-add" href="#/${newHref}" aria-label="Cobrar una cuenta">${ic(I.plus, 26)}</a>
        ${item('bell', 'notifications', 'Avisos', 'tab', 22)}${item('user', 'profile', 'Perfil', 'tab', 22)}
      </nav>`}`;
  }

  const NotFound = () => ({ back: '', narrow: true, body: '<h1>No encontramos esta página</h1><div class="empty"><p>Puede que el link esté incompleto o que la cuenta ya no exista.</p><a class="btn" href="#/">Ir al inicio</a></div>' });

  // ---------- vistas ----------
  const myGroups = () => S.state.groups.filter((g) => g.memberIds.includes(S.me().id));

  // Estado de una cuenta desde mi punto de vista. rank: 0 = me toca actuar, 1 = esperando, 2 = cerrada.
  function billForMe(b) {
    const me = S.me(), s = Calc.shares(b);
    if (b.payerId === me.id) {
      const open = Object.keys(b.payments).filter((u) => b.payments[u].status !== 'confirmed');
      const rep = open.filter((u) => b.payments[u].status === 'reported').length;
      if (!open.length) return { rank: 2, amount: Calc.total(b), label: 'todos pagaron', cls: '' };
      return { rank: rep ? 0 : 1, amount: Calc.r2(open.reduce((t, u) => t + s[u], 0)), label: rep ? `${rep} por confirmar` : 'te deben', cls: 'pos-t' };
    }
    const p = b.payments[me.id];
    if (!p) return { rank: 2, amount: Calc.total(b), label: 'no participas', cls: '' };
    return Object.assign({ amount: s[me.id] }, {
      pending: { rank: 0, label: 'debes', cls: 'neg-t' },
      rejected: { rank: 0, label: 'pago rechazado', cls: 'neg-t' },
      reported: { rank: 1, label: 'por confirmar', cls: '' },
      confirmed: { rank: 2, label: 'ya pagaste', cls: '' },
    }[p.status]);
  }

  function billList(bills, withGroup) {
    return `<div class="list">${bills.map((b) => ({ b, m: billForMe(b) }))
      .sort((x, y) => x.m.rank - y.m.rank || y.b.createdAt - x.b.createdAt)
      .map(({ b, m }) => billRow(b, m, withGroup)).join('')}</div>`;
  }

  function billRow(b, m, withGroup) {
    const g = S.group(b.groupId);
    const who = b.payerId === S.me().id ? 'Pagaste tú' : `Pagó ${esc(S.user(b.payerId).name)}`;
    const ids = Object.keys(b.payments);
    const done = ids.filter((u) => b.payments[u].status === 'confirmed').length;
    return `<a class="row bill-row" href="#/bill/${b.id}">
      <span class="row-main"><b>${esc(b.title)}</b><small>${who}, ${withGroup && g ? esc(g.name) : fmtDate(billDay(b))}</small></span>
      <span class="avs" role="img" aria-label="${done} de ${ids.length} pagaron">${ids.slice(0, 5).map((u) => av(S.user(u), 'sm ' + payCls(b, u))).join('')}${ids.length > 5 ? `<span class="more">+${ids.length - 5}</span>` : ''}</span>
      <span class="row-end ${m.cls}"><b>${money(m.amount)}</b><small>${m.label}</small></span>
    </a>`;
  }

  function Home() {
    const me = S.me();
    const bal = Calc.balances(S.state, me.id);
    const mine = S.state.bills.filter((b) => b.payerId === me.id || b.payments[me.id]);
    const next = mine.filter((b) => b.payerId !== me.id && ['pending', 'rejected'].includes(b.payments[me.id].status))
      .sort((a, b) => b.createdAt - a.createdAt)[0];
    const payer = next && S.user(next.payerId);
    return { body: `
      <h1 class="vh">Inicio</h1>
      <section class="hero" aria-label="Tus saldos">
        <div><p>Te deben</p><strong>${money(bal.owed)}</strong></div>
        <div class="second"><p>Debes</p><strong>${money(bal.owe)}</strong></div>
        <a class="btn primary" id="cobrar" href="#/new">${ic(I.plus)} Cobrar una cuenta</a>
      </section>
      <div class="${next ? 'cols' : ''}">
        <section class="block">
          <h2>Cuentas</h2>
          ${mine.length ? billList(mine, true) : `<div class="empty"><p>Cuando cobres una cuenta o te cobren, la verás aquí con quién pagó y quién falta.</p>${myGroups().length ? '' : '<a class="btn" href="#/groups">Crear o unirme a un grupo</a>'}</div>`}
        </section>
        ${next ? `<section class="panel aside hide-sm">
          <div class="pay-top"><p>Le pagas a ${esc(payer.name)}</p><div class="total">${money(Calc.shares(next)[me.id])}</div><small class="muted">${esc(next.title)}</small></div>
          ${payer.qr ? `<img class="qr" src="${payer.qr}" alt="QR de ${esc(payer.name)}">` : qrBlock(payer, false)}
          <a class="btn primary block" href="#/bill/${next.id}">Ver cuenta y pagar</a>
        </section>` : ''}
      </div>` };
  }

  function groupRow(g, href) {
    const n = S.state.bills.filter((b) => b.groupId === g.id).length;
    const bal = Calc.balances(S.state, S.me().id, g.id);
    const line = [
      bal.owed > 0 ? `<span class="status green">Te deben ${money(bal.owed)}</span>` : '',
      bal.owe > 0 ? `<span class="status amber">Debes ${money(bal.owe)}</span>` : '',
    ].join('') || '<small>Al día</small>';
    return `<a class="row" href="#/${href || 'group/' + g.id}">
      <span class="emoji-sq" aria-hidden="true">${esc(g.emoji)}</span>
      <span class="row-main"><b>${esc(g.name)}</b><small>${plural(g.memberIds.length, 'miembro', 'miembros')}, ${plural(n, 'cuenta', 'cuentas')}</small></span>
      ${href ? ic(I.next) : `<span class="row-end">${line}</span>`}
    </a>`;
  }

  const newGroupForm = () => `
    <form class="stack" data-submit="new-group">
      <div class="form-inline">
        <input name="emoji" class="emoji-input" value="🎉" maxlength="2" aria-label="Emoji del grupo">
        <input name="name" placeholder="Nombre del grupo" aria-label="Nombre del grupo" maxlength="40" required>
      </div>
      <button class="btn primary">Crear grupo</button>
    </form>`;

  function Groups() {
    const groups = myGroups();
    return { body: `
      <h1>Grupos</h1>
      <div class="cols">
        <section class="block">
          ${groups.length ? `<div class="list">${groups.map((g) => groupRow(g)).join('')}</div>` : '<div class="empty"><p>Crea un grupo y comparte su link, o únete con el código que te pasaron.</p></div>'}
        </section>
        <div class="aside stack">
          <section class="panel">
            <h2>Nuevo grupo</h2>${newGroupForm()}
          </section>
          <form class="panel" data-submit="join-code">
            <h2><label for="code">¿Te pasaron un código?</label></h2>
            <div class="form-inline">
              <input id="code" name="code" placeholder="Ej: AMIGOS7" autocomplete="off" autocapitalize="characters" required>
              <button class="btn">Unirme</button>
            </div>
          </form>
        </div>
      </div>` };
  }

  function PickGroup() {
    const groups = myGroups();
    if (groups.length === 1) return NewBill(groups[0].id);
    return { back: '', narrow: true, body: groups.length ? `
      <h1>¿Con qué grupo compartiste la cuenta?</h1>
      <div class="list">${groups.map((g) => groupRow(g, `group/${g.id}/new`)).join('')}</div>` : `
      <h1>Primero crea un grupo</h1>
      <p class="muted small-p">La cuenta se reparte entre las personas del grupo. Cuando lo crees, comparte su link: para cobrarles, primero tienen que unirse.</p>
      ${newGroupForm()}` };
  }

  const inviteFirst = (g) => `
    <p class="muted small-p">Por ahora solo estás tú. Comparte el link del grupo y, cuando alguien se una, podrás cobrarle.</p>
    <button class="btn primary lg" data-action="copy-invite" data-id="${g.id}">${ic(I.link)} Copiar link de invitación</button>`;

  function Group(id) {
    const g = S.group(id);
    if (!g) return NotFound();
    const me = S.me();
    if (!g.memberIds.includes(me.id)) {
      return { back: 'groups', backLabel: 'Grupos', narrow: true, body: `<h1>No eres parte de ${esc(g.name)}</h1><div class="empty"><p>Abre la invitación para unirte y ver sus cuentas.</p><a class="btn primary" href="#/join/${g.inviteCode}">Ver invitación</a></div>` };
    }
    const bills = S.state.bills.filter((b) => b.groupId === id);
    const members = g.memberIds.map((uid) => S.user(uid)).filter(Boolean);
    return { back: 'groups', backLabel: 'Grupos', body: `
      <div class="title-row"><span class="emoji-sq" aria-hidden="true">${esc(g.emoji)}</span><h1>${esc(g.name)}</h1></div>
      <div class="cols">
        <section class="block">
          ${members.length > 1 ? `<a class="btn primary lg" href="#/group/${g.id}/new">${ic(I.plus)} Cobrar una cuenta</a>` : inviteFirst(g)}
          <h2 style="margin-top:16px">Cuentas</h2>
          ${bills.length ? billList(bills, false) : `<div class="empty"><p>Todavía no hay cuentas.${members.length > 1 ? ' Si pagaste algo por el grupo, cóbralo aquí.' : ''}</p></div>`}
        </section>
        <section class="panel aside">
          <h2>${plural(members.length, 'miembro', 'miembros')}</h2>
          <div class="members">${members.map((u) => `<span class="member">${av(u)}<small>${esc(u.id === me.id ? 'Tú' : u.name)}</small></span>`).join('')}</div>
          <div class="invite">
            <div><small class="muted">Código de invitación</small><code>${esc(g.inviteCode)}</code></div>
            <button class="btn small" data-action="copy-invite" data-id="${g.id}">${ic(I.link, 18)} Copiar link</button>
          </div>
        </section>
      </div>` };
  }

  function Join(code) {
    const g = S.state.groups.find((x) => x.inviteCode.toUpperCase() === String(code || '').toUpperCase());
    if (!g) return { back: 'groups', backLabel: 'Grupos', narrow: true, body: '<h1>Ese código no existe</h1><div class="empty"><p>Revisa que esté completo o pide que te lo envíen de nuevo.</p><a class="btn" href="#/groups">Probar otro código</a></div>' };
    const me = S.me();
    const members = g.memberIds.map((uid) => S.user(uid)).filter(Boolean);
    const isMember = g.memberIds.includes(me.id);
    return { back: '', narrow: true, body: `
      <div class="title-row"><span class="emoji-sq" aria-hidden="true">${esc(g.emoji)}</span><h1>Te invitaron a ${esc(g.name)}</h1></div>
      <div class="panel invite-card">
        <div class="avs">${members.slice(0, 6).map((u) => av(u)).join('')}</div>
        <p class="muted">${members.map((u) => esc(u.name)).join(', ')}</p>
        ${isMember
          ? `<a class="btn primary block" href="#/group/${g.id}">Ya eres miembro, abrir grupo</a>`
          : `<button class="btn primary block" data-action="join" data-id="${g.id}">Unirme como ${esc(me.name)}</button>
             <div class="divider"><span>o sin cuenta</span></div>
             <form class="stack" data-submit="join-guest" data-id="${g.id}">
               <input name="name" placeholder="Tu nombre" aria-label="Tu nombre" required maxlength="24">
               <button class="btn block">Entrar como invitado</button>
               <small class="muted">Solo tu nombre, sin registro. Ideal para quien solo quiere pagar su parte.</small>
             </form>`}
      </div>` };
  }

  // ---------- nueva cuenta (wizard) ----------
  function newDraft(groupId) {
    const g = S.group(groupId);
    return {
      groupId, step: 'method', mode: null, title: '', date: toDay(Date.now()), dateFromReceipt: false, items: [], total: '',
      participants: g.memberIds.slice(), tipPct: 0, tipMode: 'proportional',
      ocr: { status: 'idle', file: null, preview: null, text: '', parsed: null, progress: 0, label: '' },
    };
  }

  const STEPS = {
    ocr: [['ocr', 'Foto'], ['items', 'Ítems'], ['assign', 'Reparto'], ['review', 'Cobrar']],
    manual: [['items', 'Ítems'], ['assign', 'Reparto'], ['review', 'Cobrar']],
    equal: [['equal', 'Total'], ['review', 'Cobrar']],
  };

  function stepper(d) {
    if (!d.mode) return '';
    const steps = STEPS[d.mode];
    const idx = steps.findIndex((s) => s[0] === d.step);
    return `<ol class="stepper">${steps.map((s, i) =>
      `<li class="${i < idx ? 'done' : i === idx ? 'cur' : ''}" ${i === idx ? 'aria-current="step"' : ''}>${s[1]}</li>`).join('')}</ol>`;
  }

  function NewBill(groupId) {
    const g = S.group(groupId);
    if (!g) return NotFound();
    if (!g.memberIds.includes(S.me().id)) return Group(groupId);
    if (g.memberIds.length < 2) return { back: `group/${groupId}`, backLabel: g.name, narrow: true, body: `<h1>Invita a alguien para cobrar</h1>${inviteFirst(g)}` };
    if (!draft || draft.groupId !== groupId) draft = newDraft(groupId);
    const views = { method: stepMethod, ocr: stepOCR, items: stepItems, assign: stepAssign, equal: stepEqual, review: stepReview };
    return { back: `group/${groupId}`, backLabel: g.name, narrow: draft.step !== 'assign', focus: true, body: stepper(draft) + views[draft.step](draft, g) };
  }

  function stepMethod() {
    const opt = (mode, icon, title, sub) => `
      <button class="option" data-action="pick-mode" data-mode="${mode}">
        <span class="opt-icon">${ic(icon, 24)}</span>
        <span class="opt-text"><b>${title}</b><small>${sub}</small></span>${ic(I.next)}
      </button>`;
    return `
      <h1>¿Cómo quieres cargar la cuenta?</h1>
      <div>
        ${opt('ocr', I.camera, 'Foto de la boleta', 'Leemos los ítems automáticamente')}
        ${opt('manual', I.pen, 'Ingresar ítems', 'Escribe cada consumo y su precio')}
        ${opt('equal', I.divide, 'Solo el total', 'Se divide en partes iguales')}
      </div>`;
  }

  function stepOCR(d) {
    const o = d.ocr;
    const running = o.status === 'running';
    let result = '';
    if (o.status === 'running') {
      result = `<div class="ocr-progress"><div class="progress"><span data-progress style="width:${Math.round(o.progress * 100)}%"></span></div><small data-progress-label>${esc(o.label || 'Preparando…')}</small></div>`;
    } else if (o.status === 'done') {
      const n = o.parsed.items.length;
      result = `
        <div class="note ${n ? 'ok' : 'warn'}">
          ${n ? `Encontramos <b>${n} ${n === 1 ? 'ítem' : 'ítems'}</b>.` : 'No pudimos identificar ítems. Puedes ingresarlos a mano en el siguiente paso.'}
          ${o.parsed.detectedTotal ? ` Total en boleta: <b>${money(o.parsed.detectedTotal)}</b>` : ''}
        </div>
        <details class="raw"><summary>Ver texto leído</summary><pre>${esc(o.text)}</pre></details>`;
    } else if (o.status === 'error') {
      result = `<div class="note err">No se pudo leer la imagen: ${esc(o.error)}</div>`;
    }
    return `
      <h1>Foto de la boleta</h1>
      <label class="drop ${o.preview ? 'has-img' : ''}">
        <input type="file" accept="image/*" capture="environment" data-change="ocr-file" class="vh">
        ${o.preview
          ? `<img src="${o.preview}" alt="Boleta">`
          : `<span class="drop-empty">${ic(I.camera, 32)}<b>Toma o elige una foto</b><small>Que se vea completa, recta y con buena luz</small></span>`}
      </label>
      ${result}
      <div class="actions bar">
        <button class="btn" data-action="step" data-step="method">Atrás</button>
        ${o.status === 'done' || o.status === 'error'
          ? `<button class="btn primary" data-action="ocr-next">Revisar ítems</button>`
          : `<button class="btn primary" data-action="run-ocr" ${!o.file || running ? 'disabled' : ''}>${running ? 'Leyendo…' : 'Leer boleta'}</button>`}
      </div>
      ${!o.file ? '<button class="link center-block" data-action="ocr-sample">¿No tienes una boleta a mano? Usar una de ejemplo</button>' : ''}
      <p class="fine">El OCR (Tesseract.js) corre en tu navegador: es gratis y la foto no sale de tu dispositivo. La primera vez descarga unos ~10 MB del idioma español.</p>`;
  }

  const dateField = (d) => `
      <label class="field"><span>Día de la cuenta</span>
        <input type="date" data-input="draft-date" value="${esc(d.date)}" max="${toDay(Date.now())}" required>
        ${d.dateFromReceipt ? '<small class="muted">Lo leímos de la boleta. Corrígelo si no es correcto.</small>' : ''}
      </label>
`;

  function stepItems(d) {
    const sub = Calc.itemsSubtotal(d.items);
    const det = d.ocr.parsed && d.ocr.parsed.detectedTotal;
    let cmp = '';
    if (det) {
      cmp = Math.abs(det - sub) < 0.05
        ? `<div class="note ok">Coincide con el total de la boleta (${money(det)}).</div>`
        : `<div class="note warn">La boleta dice <b>${money(det)}</b>. Revisa si falta o sobra algún ítem.</div>`;
    }
    return `
      <h1>Ítems de la cuenta</h1>
      <label class="field"><span>Nombre de la cuenta</span>
        <input data-input="draft-title" value="${esc(d.title)}" placeholder="Ej: Cena en Napoli" maxlength="40">
      </label>
      ${dateField(d)}
      <div class="items-edit">
        <div class="item-row head"><span>Cant.</span><span>Descripción</span><span>P. unit.</span><span></span></div>
        ${d.items.map((it, i) => `
          <div class="item-row">
            <input class="qty" type="number" min="1" inputmode="numeric" data-input="item" data-i="${i}" data-f="qty" value="${esc(it.qty)}" aria-label="Cantidad">
            <input class="name" data-input="item" data-i="${i}" data-f="name" value="${esc(it.name)}" placeholder="Descripción" aria-label="Descripción">
            <input class="price" type="number" min="0" step="0.01" inputmode="decimal" data-input="item" data-i="${i}" data-f="price" value="${esc(it.price)}" placeholder="0.00" aria-label="Precio unitario">
            <button class="icon-btn danger" data-action="del-item" data-i="${i}" aria-label="Quitar ítem">${ic(I.x, 18)}</button>
          </div>`).join('')}
      </div>
      <button class="btn ghost block" data-action="add-item">${ic(I.plus, 18)} Agregar ítem</button>
      <div class="sum-row"><span>Subtotal</span><b id="items-subtotal">${money(sub)}</b></div>
      ${cmp}
      <div class="actions bar">
        <button class="btn" data-action="step" data-step="${d.mode === 'ocr' ? 'ocr' : 'method'}">Atrás</button>
        <button class="btn primary" data-action="to-assign">Repartir</button>
      </div>`;
  }

  function stepAssign(d, g) {
    const members = g.memberIds.map((id) => S.user(id)).filter(Boolean);
    const missing = Calc.unassigned(d.items).length;
    const bill = draftToBill(d);
    const sh = Calc.shares(bill);
    const tipAmount = Calc.r2(Calc.itemsSubtotal(d.items.filter((i) => i.assignees.length)) * (Number(d.tipPct) || 0) / 100);
    return `
      <h1>¿Quién consumió qué?</h1>
      <div class="cols"><section class="block">
      <p class="muted">Toca a las personas de cada ítem. Si lo compartieron, marca a varios.</p>
      <button class="link" data-action="assign-everything">Asignar todo a todos</button>
      <div>
        ${d.items.map((it, i) => {
          const cost = it.price * it.qty;
          const n = it.assignees.length;
          return `<div class="assign-item">
            <div class="assign-head">
              <span>${it.qty > 1 ? `<span class="muted">${it.qty}×</span> ` : ''}${esc(it.name)}</span>
              <b>${money(cost)}</b>
            </div>
            <div class="chips">
              ${members.map((u) => `<button class="pchip ${it.assignees.includes(u.id) ? 'on' : ''}" style="--c:${u.color}" data-action="toggle-assignee" data-i="${i}" data-u="${u.id}" aria-pressed="${it.assignees.includes(u.id)}">${esc(u.id === S.me().id ? 'Yo' : u.name)}</button>`).join('')}
              <button class="pchip all" data-action="assign-all" data-i="${i}">${n === members.length ? 'Ninguno' : 'Todos'}</button>
            </div>
            ${n > 1 ? `<small class="muted">${money(cost / n)} c/u</small>` : n ? '' : '<small class="status amber">Falta elegir quién</small>'}
          </div>`;
        }).join('')}
      </div>

      </section><section class="panel aside">
        <label class="tip-line">Propina / servicio
          <span class="pct"><input type="number" min="0" max="100" step="1" data-change="tip-pct" value="${esc(d.tipPct)}" aria-label="Porcentaje de propina">%</span>
        </label>
        ${Number(d.tipPct) > 0 ? `
          <select data-change="tip-mode" aria-label="Cómo repartir la propina">
            <option value="proportional" ${d.tipMode === 'proportional' ? 'selected' : ''}>Proporcional a lo que consumió cada uno</option>
            <option value="equal" ${d.tipMode === 'equal' ? 'selected' : ''}>En partes iguales</option>
          </select>
          <small class="muted">Propina total: ${money(tipAmount)}</small>` : ''}

      ${sharesList(sh, null)}
      ${missing ? `<div class="note warn">Falta asignar ${missing} ${missing === 1 ? 'ítem' : 'ítems'}.</div>` : ''}
      </section></div>
      <div class="actions bar">
        <button class="btn" data-action="step" data-step="items">Atrás</button>
        <button class="btn primary" data-action="to-review" ${missing ? 'disabled' : ''}>Continuar</button>
      </div>`;
  }

  function stepEqual(d, g) {
    const members = g.memberIds.map((id) => S.user(id)).filter(Boolean);
    return `
      <h1>Dividir en partes iguales</h1>
      <label class="field"><span>Nombre de la cuenta</span>
        <input data-input="draft-title" value="${esc(d.title)}" placeholder="Ej: Taxi al aeropuerto" maxlength="40">
      </label>
      ${dateField(d)}
      <label class="field"><span>Total pagado</span>
        <span class="money-input"><span>${esc(S.state.currency)}</span><input type="number" min="0" step="0.01" inputmode="decimal" data-input="draft-total" value="${esc(d.total)}" placeholder="0.00"></span>
      </label>
      <div class="field"><span id="who">¿Entre quiénes?</span>
        <div class="chips" role="group" aria-labelledby="who">
          ${members.map((u) => `<button class="pchip ${d.participants.includes(u.id) ? 'on' : ''}" style="--c:${u.color}" data-action="toggle-participant" data-u="${u.id}" aria-pressed="${d.participants.includes(u.id)}">${esc(u.id === S.me().id ? 'Yo' : u.name)}</button>`).join('')}
        </div>
      </div>
      <div class="equal-each" id="equal-each">${equalEachText(d)}</div>
      <div class="actions bar">
        <button class="btn" data-action="step" data-step="method">Atrás</button>
        <button class="btn primary" data-action="to-review">Continuar</button>
      </div>`;
  }
  function equalEachText(d) {
    const n = d.participants.length, t = Number(d.total) || 0;
    if (!n || !t) return '<span class="muted">Ingresa el total y elige a las personas.</span>';
    return `<span>${n} ${n === 1 ? 'persona' : 'personas'}</span><b>${money(t / n)} c/u</b>`;
  }

  function stepReview(d, g) {
    const me = S.me();
    const bill = draftToBill(d);
    const sh = Calc.shares(bill);
    const debtors = Object.keys(sh).filter((u) => u !== me.id);
    return `
      <h1>Revisar y cobrar</h1>
      <div class="bill-head">
        <h2>${esc(bill.title)}</h2>
        <div class="total">${money(Calc.total(bill))}</div>
        <p class="muted">Pagaste tú el ${fmtDate(fromDay(d.date))} en ${esc(g.name)}, ${bill.mode === 'equal' ? 'partes iguales' : plural(bill.items.length, 'ítem', 'ítems')}${bill.tipPct ? `, propina ${bill.tipPct}%` : ''}</p>
      </div>
      ${sharesList(sh, null)}
      <h2 class="sec">Tu QR de cobro</h2>
      ${qrBlock(me, true)}
      <div class="actions bar">
        <button class="btn" data-action="step" data-step="${d.mode === 'equal' ? 'equal' : 'assign'}">Atrás</button>
        <button class="btn primary" data-action="create-bill" ${debtors.length ? '' : 'disabled'}>Cobrar a ${plural(debtors.length, 'persona', 'personas')}</button>
      </div>`;
  }

  function qrBlock(user, editable) {
    if (user.qr) {
      return `<div class="panel">
        <img class="qr" src="${user.qr}" alt="QR de ${esc(user.name)}">
        ${editable ? `<label class="link center-block">Cambiar QR<input type="file" accept="image/*" data-change="qr-upload" class="vh"></label>` : ''}
      </div>`;
    }
    return editable
      ? `<label class="drop small"><input type="file" accept="image/*" data-change="qr-upload" class="vh">
          <span class="drop-empty">${ic(I.plus, 24)}<b>Sube tu QR (Yape, Plin, banco…)</b><small>Así te pueden pagar directo desde la app</small></span></label>`
      : `<div class="note">${esc(user.name)} aún no subió su QR. Coordina el pago directamente.</div>`;
  }

  function sharesList(sh, bill) {
    const ids = Object.keys(sh);
    if (!ids.length) return '';
    return `<div class="list shares">${ids.map((id) => {
      const u = S.user(id);
      let end = `<b>${money(sh[id])}</b>`;
      if (bill) {
        end += id === bill.payerId ? '<span class="status gray">Pagó la cuenta</span>' : chip((bill.payments[id] || {}).status);
      }
      return `<div class="row">${av(u, bill ? payCls(bill, id) : '')}<span class="row-main"><b>${esc(id === S.me().id ? `${u.name} (tú)` : u.name)}</b></span><span class="row-end">${end}</span></div>`;
    }).join('')}</div>`;
  }

  function draftToBill(d) {
    if (d.mode === 'equal') {
      return { mode: 'equal', title: d.title.trim(), total: Number(d.total) || 0, participants: d.participants.slice(), items: [], payments: {} };
    }
    return {
      mode: d.mode, title: d.title.trim(), tipPct: Number(d.tipPct) || 0, tipMode: d.tipMode, payments: {},
      items: d.items.map((i) => ({
        id: i.id, name: String(i.name).trim(), qty: Math.max(1, parseInt(i.qty, 10) || 1),
        price: Number(i.price) || 0, assignees: i.assignees.slice(),
      })),
    };
  }

  // ---------- detalle de cuenta ----------
  function Bill(id) {
    const b = S.bill(id);
    if (!b) return NotFound();
    const g = S.group(b.groupId), payer = S.user(b.payerId), me = S.me();
    const sh = Calc.shares(b);
    const debtors = Object.keys(sh).filter((u) => u !== b.payerId);
    const done = debtors.filter((u) => (b.payments[u] || {}).status === 'confirmed').length;
    const isPayer = me.id === b.payerId;

    let panel = '';
    if (isPayer) panel = payerPanel(b, sh);
    else if (b.payments[me.id]) panel = debtorPanel(b, sh[me.id], payer);
    else panel = '<div class="note">No participas en esta cuenta.</div>';

    const itemsDetail = b.mode === 'equal'
      ? `<p class="muted small-p">Dividido en partes iguales entre ${b.participants.length} personas.</p>`
      : `<details class="items-detail"><summary>Ver ítems (${b.items.length})</summary>
          ${b.items.map((it) => `<div class="it-line">
            <span>${it.qty > 1 ? `${it.qty}× ` : ''}${esc(it.name)}</span>
            <span class="avs">${it.assignees.map((u) => av(S.user(u), 'xs')).join('')}</span>
            <b>${money(it.price * it.qty)}</b></div>`).join('')}
          ${b.tipPct ? `<div class="it-line muted"><span>Propina ${b.tipPct}% (${b.tipMode === 'equal' ? 'partes iguales' : 'proporcional'})</span><span></span><b>${money(Calc.itemsSubtotal(b.items) * b.tipPct / 100)}</b></div>` : ''}
        </details>`;

    return { back: `group/${b.groupId}`, backLabel: g ? g.name : 'Grupo', body: `
      <div class="cols">
        <section class="bill-head">
          <h1>${esc(b.title)}</h1>
          <div class="total ${isPayer ? '' : 'minor'}">${money(Calc.total(b))}${isPayer ? '' : ' <small>en total</small>'}</div>
          <p class="muted">${isPayer ? 'Pagaste tú' : `Pagó ${esc(payer.name)}`} el ${fmtDate(billDay(b))}. ${done} de ${debtors.length} pagos confirmados.</p>
        </section>
        <div class="aside stack">${panel}</div>
        <section class="block"><h2>Reparto</h2>${sharesList(sh, b)}${itemsDetail}</section>
      </div>` };
  }

  function checkList(check, payer) {
    if (!check) return '<small class="muted">Sin comprobante adjunto.</small>';
    const li = (ok, txt) => `<li class="${ok ? 'ok' : 'no'}">${ic(ok ? I.check : I.x, 16)} ${txt}</li>`;
    if (check.app) {
      const day = check.date && fmtDate(check.date);
      return `<ul class="checks" aria-label="Revisión del comprobante de ${esc(check.app)}">
        ${li(check.amountFound, check.amountFound ? `El monto coincide: ${money(check.amount)}`
          : check.amount === null ? 'No pudimos leer el monto. Revísalo en la imagen.'
          : `El comprobante es por ${money(check.amount)}, no por ${money(check.expected)}`)}
        ${li(check.nameFound, !check.payee ? 'No pudimos leer el destinatario. Revísalo en la imagen.'
          : check.nameFound ? `El destinatario coincide: ${esc(check.payee)}` : `El comprobante es para ${esc(check.payee)}, no para ${esc(payer.name)}`)}
        ${li(check.date && !check.tooOld, !check.date ? 'No pudimos leer la fecha. Revísala en la imagen.'
          : check.tooOld ? `Es del ${day}, antes del día de la cuenta` : `Pagado el ${day}`)}
        ${li(check.op && !check.usedIn, !check.op ? 'No pudimos leer el número de operación.'
          : check.usedIn ? `La operación ${check.op} ya se usó en “${esc(check.usedIn)}”` : `Operación ${check.op}, sin usar en otro pago`)}
      </ul>`;
    }
    return `<ul class="checks">
      ${li(check.amountFound, check.amountFound ? 'El monto coincide' : `No encontramos el monto esperado${check.amounts.length ? ` (leímos: ${check.amounts.map((a) => a.toFixed(2)).join(', ')})` : ''}`)}
      ${li(check.nameFound, check.nameFound ? `Aparece el nombre de ${esc(payer.name)}` : `No aparece el nombre de ${esc(payer.name)}`)}
    </ul>`;
  }

  function payerPanel(b, sh) {
    const me = S.me();
    const reported = Object.keys(b.payments).filter((u) => b.payments[u].status === 'reported');
    const pending = Object.keys(b.payments).filter((u) => ['pending', 'rejected'].includes(b.payments[u].status));
    return `
      ${!me.qr ? `<div class="note warn">Aún no subiste tu QR de cobro. <a href="#/profile">Subirlo</a></div>` : ''}
      ${reported.length ? `<section class="panel"><h2>Por confirmar</h2>
        ${reported.map((uid) => {
          const p = b.payments[uid], u = S.user(uid);
          return `<div class="stack confirm">
            <div class="row bare">${av(u, 'wait')}<span class="row-main"><b>${esc(u.name)}</b><small>dice que pagó ${ago(p.at)}</small></span><span class="row-end"><b>${money(sh[uid])}</b></span></div>
            ${p.proofImg ? `<img class="proof" src="${p.proofImg}" alt="Comprobante de ${esc(u.name)}">` : ''}
            ${checkList(p.check, me)}
            <div class="actions">
              <button class="btn" data-action="reject-pay" data-id="${b.id}" data-u="${uid}">Rechazar</button>
              <button class="btn primary" data-action="confirm-pay" data-id="${b.id}" data-u="${uid}">${ic(I.check, 18)} Confirmar</button>
            </div>
          </div>`;
        }).join('')}</section>` : ''}
      ${pending.length ? `<button class="btn block" data-action="remind" data-id="${b.id}">${ic(I.bell, 18)} Recordar a ${pending.length} ${pending.length === 1 ? 'pendiente' : 'pendientes'}</button>` : ''}
      ${!reported.length && !pending.length ? '<div class="note ok">¡Todos te pagaron!</div>' : ''}`;
  }

  function debtorPanel(b, amount, payer) {
    const me = S.me(), p = b.payments[me.id];
    if (p.status === 'confirmed') {
      return `<div class="paid-card">${ic(I.check, 28)}<div><b>Pago confirmado</b><small>${esc(payer.name)} confirmó tu pago de ${money(amount)}</small></div></div>`;
    }
    if (p.status === 'reported') {
      return `<div class="panel">
        <div class="note info">Avisaste a ${esc(payer.name)} que pagaste ${money(amount)}. Esperando su confirmación.</div>
        ${p.proofImg ? `<img class="proof" src="${p.proofImg}" alt="Tu comprobante">` : ''}
        ${checkList(p.check, payer)}
      </div>`;
    }
    const pr = ui.proof && ui.proof.billId === b.id ? ui.proof : null;
    let proofResult = '';
    if (pr && pr.status === 'running') {
      proofResult = `<div class="ocr-progress"><div class="progress"><span data-progress style="width:${Math.round(pr.progress * 100)}%"></span></div><small data-progress-label>${esc(pr.label || 'Leyendo comprobante…')}</small></div>`;
    } else if (pr && pr.status === 'done') {
      proofResult = checkList(pr.check, payer);
    } else if (pr && pr.status === 'error') {
      proofResult = `<div class="note err">No se pudo leer el comprobante: ${esc(pr.error)}. Igual puedes enviarlo.</div>`;
    }
    return `
      ${p.status === 'rejected' ? `<div class="note err">${esc(payer.name)} no pudo validar tu pago. Revisa el comprobante y vuelve a enviarlo.</div>` : ''}
      <section class="panel">
        <div class="pay-top"><p>Le pagas a ${esc(payer.name)}</p><div class="total">${money(amount)}</div></div>
        ${payer.qr ? `<img class="qr" src="${payer.qr}" alt="QR de ${esc(payer.name)}"><small class="muted center">Escanéalo con tu app de pagos</small>` : qrBlock(payer, false)}
      </section>
      <section class="panel">
        <h2>¿Ya pagaste?</h2>
        <label class="drop small ${pr && pr.preview ? 'has-img' : ''}">
          <input type="file" accept="image/*" data-change="proof-file" data-id="${b.id}" class="vh">
          ${pr && pr.preview ? `<img src="${pr.preview}" alt="Comprobante">`
            : `<span class="drop-empty">${ic(I.clip, 24)}<b>Adjuntar comprobante</b><small>Opcional, lo revisamos con OCR</small></span>`}
        </label>
        ${!pr ? `<button class="link center-block" data-action="proof-sample" data-id="${b.id}">Usar un comprobante de ejemplo</button>` : ''}
        ${proofResult}
        <button class="btn primary block lg" data-action="report-paid" data-id="${b.id}" ${pr && pr.status === 'running' ? 'disabled' : ''}>Confirmar que pagué</button>
      </section>`;
  }

  // ---------- notificaciones y perfil ----------
  function notifText(n) {
    const from = `<b>${esc((S.user(n.fromId) || {}).name || 'Alguien')}</b>`;
    const b = n.billId ? S.bill(n.billId) : null;
    const t = b ? `“${esc(b.title)}”` : '';
    const g = n.groupId ? S.group(n.groupId) : null;
    switch (n.type) {
      case 'charge': return `${from} te cobró <b>${money(n.amount)}</b> por ${t}`;
      case 'reported': return `${from} dice que te pagó <b>${money(n.amount)}</b> por ${t}. Confírmalo.`;
      case 'confirmed': return `${from} confirmó tu pago de <b>${money(n.amount)}</b> por ${t}`;
      case 'rejected': return `${from} no pudo validar tu pago por ${t}. Revisa tu comprobante.`;
      case 'reminder': return `${from} te recuerda que debes <b>${money(n.amount)}</b> por ${t}`;
      case 'joined': return `${from} se unió a <b>${esc(g ? g.name : 'tu grupo')}</b>`;
      default: return '';
    }
  }

  function Notifications() {
    const me = S.me();
    const list = S.state.notifications.filter((n) => n.userId === me.id).sort((a, b) => b.at - a.at);
    const html = list.map((n) => {
      const href = n.billId ? `#/bill/${n.billId}` : n.groupId ? `#/group/${n.groupId}` : '#/';
      return `<a class="row notif ${n.read ? '' : 'unread'}" href="${href}">
        ${av(S.user(n.fromId))}
        <span class="row-main"><span>${notifText(n)}</span><small>${n.read ? '' : '<span class="new">Nuevo</span> '}${ago(n.at)}</small></span>
      </a>`;
    }).join('');
    // Al abrir la bandeja se marcan como leídas (el badge del header ya sale en 0).
    list.forEach((n) => { n.read = true; });
    S.save();
    return { narrow: true, body: `<h1>Avisos</h1>${list.length ? `<div class="list">${html}</div>` : '<div class="empty"><p>Aquí verás cuando te cobren, te paguen o confirmen un pago tuyo.</p></div>'}` };
  }

  function Profile() {
    const me = S.me();
    const cur = ['S/', '$', 'US$', 'Bs', '€'];
    return { narrow: true, body: `
      <div class="profile-head">${av(me, 'lg')}<h1>${esc(me.name)}</h1></div>
      <label class="field"><span>Nombre</span><input data-change="profile-name" value="${esc(me.name)}" maxlength="24"></label>
      <label class="field"><span>Moneda</span>
        <select data-change="currency">${cur.map((c) => `<option ${c === S.state.currency ? 'selected' : ''}>${c}</option>`).join('')}</select>
      </label>
      <h2 class="sec">QR de cobro</h2>
      ${qrBlock(me, true)}
      ${me.qr ? '<button class="link danger" data-action="qr-remove">Quitar QR</button>' : ''}
      <h2 class="sec">Datos del prototipo</h2>
      <div class="block">
        <p class="muted small-p">Todo se guarda solo en este navegador (localStorage). Usa el selector “ver como” para simular a otra persona del grupo.</p>
        <button class="btn" data-action="reset">Restablecer datos de ejemplo</button>
      </div>` };
  }

  // ---------- OCR (progreso) ----------
  const OCR_LABELS = {
    'loading tesseract core': 'Cargando motor OCR…',
    'initializing tesseract': 'Iniciando OCR…',
    'initialized tesseract': 'Iniciando OCR…',
    'loading language traineddata': 'Descargando idioma español…',
    'loaded language traineddata': 'Idioma listo',
    'initializing api': 'Preparando…',
    'initialized api': 'Preparando…',
    'recognizing text': 'Leyendo texto…',
  };
  function progressHandler(target) {
    return (m) => {
      target.progress = m.progress || 0;
      target.label = OCR_LABELS[m.status] || m.status;
      const bar = document.querySelector('[data-progress]');
      const lab = document.querySelector('[data-progress-label]');
      if (bar) bar.style.width = Math.round(target.progress * 100) + '%';
      if (lab) lab.textContent = `${target.label} ${m.status === 'recognizing text' ? Math.round(target.progress * 100) + '%' : ''}`;
    };
  }

  async function runReceiptOCR() {
    const d = draft;
    if (!d || !d.ocr.file) return;
    d.ocr.status = 'running'; d.ocr.progress = 0; d.ocr.label = 'Preparando…';
    render();
    try {
      const text = await OCR.recognize(d.ocr.file, progressHandler(d.ocr));
      d.ocr.text = text;
      d.ocr.parsed = OCR.parseReceipt(text);
      d.ocr.status = 'done';
      if (!d.title) d.title = OCR.guessTitle(text);
      const day = OCR.guessDate(text);
      if (day) d.date = day;
      d.dateFromReceipt = !!day;
    } catch (e) {
      console.error(e);
      d.ocr.status = 'error';
      d.ocr.error = e.message || String(e);
    }
    render();
  }

  // Título de otra cuenta (o de otro pago) donde ya se presentó esta operación.
  function operationUsedIn(op, billId, userId) {
    for (const b of S.state.bills) {
      for (const [uid, p] of Object.entries(b.payments)) {
        if (b.id === billId && uid === userId) continue;
        if (p.status !== 'rejected' && p.check && p.check.op === op) return b.title;
      }
    }
    return null;
  }

  async function setProofFile(billId, file) {
    const b = S.bill(billId), me = S.me();
    const amount = Calc.shares(b)[me.id];
    const payer = S.user(b.payerId);
    const pr = { billId, status: 'running', progress: 0, label: 'Preparando…', preview: await fileToDataURL(file, 700, 0.75) };
    ui.proof = pr;
    render();
    try {
      const proof = await OCR.readProof(file, progressHandler(pr));
      pr.check = OCR.checkProof(proof, amount, payer.name);
      if (pr.check.date) pr.check.tooOld = pr.check.date < billDay(b);
      if (pr.check.op) pr.check.usedIn = operationUsedIn(pr.check.op, b.id, me.id);
      pr.status = 'done';
    } catch (e) {
      console.error(e);
      pr.status = 'error';
      pr.error = e.message || String(e);
    }
    if (ui.proof === pr) render();
  }

  // ---------- acciones ----------
  const validDay = (s) => !!s && s <= toDay(Date.now());
  const commit = () => { S.save(); render(); };

  const actions = {
    async 'copy-invite'(ds) {
      const g = S.group(ds.id);
      const link = location.href.split('#')[0] + '#/join/' + g.inviteCode;
      try { await navigator.clipboard.writeText(link); toast('Link copiado. Compártelo por WhatsApp o donde quieras.'); }
      catch (e) { window.prompt('Copia este link:', link); }
    },
    join(ds) {
      const g = S.group(ds.id), me = S.me();
      if (!g.memberIds.includes(me.id)) {
        g.memberIds.push(me.id);
        g.memberIds.filter((u) => u !== me.id).forEach((u) => S.notify(u, { type: 'joined', fromId: me.id, groupId: g.id }));
      }
      S.save();
      go('group/' + g.id);
    },

    // wizard
    'pick-mode'(ds) {
      draft.mode = ds.mode;
      if (ds.mode === 'ocr') draft.step = 'ocr';
      else if (ds.mode === 'manual') {
        draft.step = 'items';
        if (!draft.items.length) draft.items.push(blankItem());
      } else draft.step = 'equal';
      render();
    },
    step(ds) { draft.step = ds.step; render(); },
    'run-ocr'() { runReceiptOCR(); },
    async 'ocr-sample'() {
      const file = await sampleReceipt();
      draft.ocr.file = file;
      draft.ocr.preview = await fileToDataURL(file, 900);
      runReceiptOCR();
    },
    'ocr-next'() {
      const parsed = draft.ocr.parsed;
      draft.items = parsed && parsed.items.length
        ? parsed.items.map((i) => ({ id: S.uid('i'), name: i.name, qty: i.qty, price: i.price, assignees: [] }))
        : [blankItem()];
      draft.step = 'items';
      render();
    },
    'add-item'() { draft.items.push(blankItem()); render(); focusLast('.item-row:last-child .name'); },
    'del-item'(ds) { draft.items.splice(+ds.i, 1); render(); },
    'to-assign'() {
      draft.items = draft.items.filter((i) => String(i.name).trim() && Number(i.price) > 0);
      if (!draft.title.trim()) return toast('Ponle un nombre a la cuenta.');
      if (!validDay(draft.date)) return toast('Elige el día de la cuenta. No puede ser una fecha futura.');
      if (!draft.items.length) { draft.items.push(blankItem()); render(); return toast('Agrega al menos un ítem con precio.'); }
      draft.items.forEach((i) => { i.qty = Math.max(1, parseInt(i.qty, 10) || 1); i.price = Number(i.price); });
      draft.step = 'assign';
      render();
    },
    'toggle-assignee'(ds) {
      const a = draft.items[+ds.i].assignees;
      const k = a.indexOf(ds.u);
      if (k >= 0) a.splice(k, 1); else a.push(ds.u);
      render();
    },
    'assign-all'(ds) {
      const g = S.group(draft.groupId), it = draft.items[+ds.i];
      it.assignees = it.assignees.length === g.memberIds.length ? [] : g.memberIds.slice();
      render();
    },
    'assign-everything'() {
      const g = S.group(draft.groupId);
      draft.items.forEach((i) => { i.assignees = g.memberIds.slice(); });
      render();
    },
    'toggle-participant'(ds) {
      const a = draft.participants, k = a.indexOf(ds.u);
      if (k >= 0) a.splice(k, 1); else a.push(ds.u);
      render();
    },
    'to-review'() {
      if (draft.mode === 'equal') {
        if (!draft.title.trim()) return toast('Ponle un nombre a la cuenta.');
      if (!validDay(draft.date)) return toast('Elige el día de la cuenta. No puede ser una fecha futura.');
        if (!(Number(draft.total) > 0)) return toast('Ingresa el total pagado.');
        if (!draft.participants.some((u) => u !== S.me().id)) return toast('Elige al menos a otra persona.');
      }
      draft.step = 'review';
      render();
    },
    'create-bill'() {
      const me = S.me();
      const bill = Object.assign(draftToBill(draft), {
        id: S.uid('b'), groupId: draft.groupId, payerId: me.id, createdAt: Date.now(), date: fromDay(draft.date),
      });
      const sh = Calc.shares(bill);
      Object.keys(sh).filter((u) => u !== me.id).forEach((u) => {
        bill.payments[u] = { status: 'pending' };
        S.notify(u, { type: 'charge', fromId: me.id, billId: bill.id, amount: sh[u] });
      });
      S.state.bills.push(bill);
      S.save();
      draft = null;
      toast('Cuenta creada. Avisamos a todos.');
      go('bill/' + bill.id);
    },

    // pagos
    async 'proof-sample'(ds) {
      const b = S.bill(ds.id), me = S.me();
      const file = await sampleProof(Calc.shares(b)[me.id], S.user(b.payerId).name, me.name);
      setProofFile(ds.id, file);
    },
    'report-paid'(ds) {
      const b = S.bill(ds.id), me = S.me();
      const pr = ui.proof && ui.proof.billId === b.id ? ui.proof : null;
      b.payments[me.id] = {
        status: 'reported', at: Date.now(),
        proofImg: pr ? pr.preview : null,
        check: pr && pr.status === 'done' ? pr.check : null,
      };
      S.notify(b.payerId, { type: 'reported', fromId: me.id, billId: b.id, amount: Calc.shares(b)[me.id] });
      ui.proof = null;
      toast(`Le avisamos a ${S.user(b.payerId).name}.`);
      commit();
    },
    'confirm-pay'(ds) {
      const b = S.bill(ds.id);
      b.payments[ds.u].status = 'confirmed';
      b.payments[ds.u].at = Date.now();
      S.notify(ds.u, { type: 'confirmed', fromId: b.payerId, billId: b.id, amount: Calc.shares(b)[ds.u] });
      ui.justPaid = b.id + ds.u;
      toast('Pago confirmado.');
      commit();
    },
    'reject-pay'(ds) {
      const b = S.bill(ds.id);
      b.payments[ds.u].status = 'rejected';
      S.notify(ds.u, { type: 'rejected', fromId: b.payerId, billId: b.id, amount: Calc.shares(b)[ds.u] });
      toast('Le avisamos que revise su pago.');
      commit();
    },
    remind(ds) {
      const b = S.bill(ds.id), sh = Calc.shares(b);
      const ids = Object.keys(b.payments).filter((u) => ['pending', 'rejected'].includes(b.payments[u].status));
      ids.forEach((u) => S.notify(u, { type: 'reminder', fromId: b.payerId, billId: b.id, amount: sh[u] }));
      toast(`Recordatorio enviado a ${ids.length}.`);
      commit();
    },

    // perfil
    'qr-remove'() { S.me().qr = null; commit(); },
    reset() {
      if (!confirm('¿Borrar todo y volver a los datos de ejemplo?')) return;
      S.reset(); draft = null; ui.proof = null;
      go('');
      render();
    },
  };

  const changes = {
    'switch-user'(el) {
      S.state.currentUserId = el.value;
      ui.proof = null; draft = null;
      S.save();
      toast(`Ahora ves la app como ${S.me().name}.`);
      render();
    },
    async 'ocr-file'(el) {
      const f = el.files[0];
      if (!f) return;
      draft.ocr = { status: 'idle', file: f, preview: await fileToDataURL(f, 900), progress: 0 };
      runReceiptOCR();
    },
    'proof-file'(el) { if (el.files[0]) setProofFile(el.dataset.id, el.files[0]); },
    async 'qr-upload'(el) {
      const f = el.files[0];
      if (!f) return;
      S.me().qr = await fileToDataURL(f, 600, 0.9);
      toast('QR guardado.');
      commit();
    },
    'tip-pct'(el) { draft.tipPct = Math.min(100, Math.max(0, Number(el.value) || 0)); render(); },
    'tip-mode'(el) { draft.tipMode = el.value; render(); },
    'profile-name'(el) { const v = el.value.trim(); if (v) { S.me().name = v; commit(); } },
    currency(el) { S.state.currency = el.value; commit(); },
  };

  const inputs = {
    'draft-title'(el) { draft.title = el.value; },
    'draft-date'(el) { draft.date = el.value; },
    'draft-total'(el) {
      draft.total = el.value;
      const box = document.getElementById('equal-each');
      if (box) box.innerHTML = equalEachText(draft);
    },
    item(el) {
      draft.items[+el.dataset.i][el.dataset.f] = el.value;
      const st = document.getElementById('items-subtotal');
      if (st) st.textContent = money(Calc.itemsSubtotal(draft.items)).replace(/&amp;/g, '&');
    },
  };

  const submits = {
    'new-group'(f, fd) {
      const me = S.me();
      const name = String(fd.get('name') || '').trim();
      if (!name) return;
      const code = (name.replace(/[^a-z]/gi, '').slice(0, 5).toUpperCase() || 'GRUPO') + Math.floor(10 + Math.random() * 90);
      const g = { id: S.uid('g'), name, emoji: String(fd.get('emoji') || '🎉').trim() || '🎉', inviteCode: code, memberIds: [me.id] };
      S.state.groups.push(g);
      S.save();
      go('group/' + g.id);
    },
    'join-code'(f, fd) {
      const code = String(fd.get('code') || '').trim();
      if (code) go('join/' + encodeURIComponent(code));
    },
    'join-guest'(f, fd) {
      const g = S.group(f.dataset.id);
      const name = String(fd.get('name') || '').trim();
      if (!name) return;
      const u = { id: S.uid('u'), name, color: S.nextColor(), qr: null, guest: true };
      S.state.users.push(u);
      g.memberIds.forEach((m) => S.notify(m, { type: 'joined', fromId: u.id, groupId: g.id }));
      g.memberIds.push(u.id);
      S.state.currentUserId = u.id;
      S.save();
      toast(`¡Bienvenido/a, ${name}!`);
      go('group/' + g.id);
    },
  };

  function blankItem() { return { id: S.uid('i'), name: '', qty: 1, price: '', assignees: [] }; }
  function focusLast(sel) { const el = document.querySelector(sel); if (el) el.focus(); }

  // ---------- eventos (delegación) ----------
  $app.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el.dataset, el); }
  });
  $app.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el && changes[el.dataset.change]) changes[el.dataset.change](el, e);
  });
  $app.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (el && inputs[el.dataset.input]) inputs[el.dataset.input](el);
  });
  $app.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-submit]');
    if (f && submits[f.dataset.submit]) { e.preventDefault(); submits[f.dataset.submit](f, new FormData(f)); }
  });
  window.addEventListener('hashchange', render);

  render();
})();
