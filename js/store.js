// Datos de la demo, persistidos en localStorage (no hay backend).
(function () {
  'use strict';

  const KEY = 'cobrador-prototipo-v1';
  const COLORS = ['#0f766e', '#c2410c', '#7c3aed', '#be123c', '#1d4ed8', '#4d7c0f', '#a21caf', '#0369a1', '#b45309'];
  const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 9);

  // QR decorativo (no escaneable) para los usuarios de ejemplo.
  function fakeQR(seedStr) {
    let h = 7;
    for (const c of seedStr) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296;
    const n = 25, s = 8, pad = 16, W = n * s + pad * 2;
    const finder = (x, y) =>
      `<rect x="${x * s}" y="${y * s}" width="${7 * s}" height="${7 * s}"/>` +
      `<rect x="${(x + 1) * s}" y="${(y + 1) * s}" width="${5 * s}" height="${5 * s}" fill="#fff"/>` +
      `<rect x="${(x + 2) * s}" y="${(y + 2) * s}" width="${3 * s}" height="${3 * s}"/>`;
    const inFinder = (x, y) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
    let cells = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!inFinder(x, y) && rnd() < 0.5) cells += `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}"/>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${W} ${W}"><rect x="${-pad}" y="${-pad}" width="${W}" height="${W}" fill="#fff"/>` +
      `${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}${cells}</svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function seed() {
    const now = Date.now(), H = 3600000, D = 24 * H;
    const users = [
      { id: 'u_ana', name: 'Ana', color: COLORS[0], qr: fakeQR('ana') },
      { id: 'u_bruno', name: 'Bruno', color: COLORS[1], qr: fakeQR('bruno') },
      { id: 'u_carla', name: 'Carla', color: COLORS[2], qr: fakeQR('carla') },
      { id: 'u_diego', name: 'Diego', color: COLORS[3], qr: null },
      { id: 'u_elena', name: 'Elena', color: COLORS[4], qr: null },
    ];
    const groups = [
      { id: 'g_amigos', name: 'Amigos del cole', emoji: '🍻', inviteCode: 'AMIGOS7',
        memberIds: ['u_ana', 'u_bruno', 'u_carla', 'u_diego', 'u_elena'] },
      { id: 'g_trabajo', name: 'Equipo de trabajo', emoji: '💼', inviteCode: 'TRABA42',
        memberIds: ['u_ana', 'u_bruno', 'u_carla'] },
    ];
    const all4 = ['u_ana', 'u_bruno', 'u_carla', 'u_diego'];
    const bills = [
      {
        id: 'b_pizza', groupId: 'g_amigos', title: 'Pizzería Napoli', payerId: 'u_bruno',
        createdAt: now - 20 * H, mode: 'items', tipPct: 10, tipMode: 'proportional',
        items: [
          { id: 'i1', name: 'Pizza familiar americana', qty: 2, price: 45.9, assignees: all4 },
          { id: 'i2', name: 'Gaseosa 1.5 L', qty: 2, price: 9.5, assignees: all4 },
          { id: 'i3', name: 'Cerveza artesanal', qty: 4, price: 12, assignees: ['u_bruno', 'u_diego'] },
          { id: 'i4', name: 'Ensalada César', qty: 1, price: 22, assignees: ['u_ana'] },
          { id: 'i5', name: 'Tiramisú', qty: 1, price: 16, assignees: ['u_carla'] },
        ],
        payments: {
          u_ana: { status: 'pending' },
          u_carla: { status: 'confirmed', at: now - 10 * H },
          u_diego: { status: 'reported', at: now - 2 * H, proofImg: null, check: null },
        },
      },
      {
        id: 'b_cine', groupId: 'g_amigos', title: 'Entradas al cine', payerId: 'u_ana',
        createdAt: now - 3 * D, mode: 'equal', total: 120,
        participants: ['u_ana', 'u_carla', 'u_diego', 'u_elena'], items: [],
        payments: {
          u_carla: { status: 'pending' },
          u_diego: { status: 'confirmed', at: now - 2 * D },
          u_elena: { status: 'reported', at: now - 5 * H, proofImg: null, check: null },
        },
      },
      {
        id: 'b_almuerzo', groupId: 'g_trabajo', title: 'Almuerzo del viernes', payerId: 'u_carla',
        createdAt: now - 6 * D, mode: 'equal', total: 96,
        participants: ['u_ana', 'u_bruno', 'u_carla'], items: [],
        payments: {
          u_ana: { status: 'confirmed', at: now - 5 * D },
          u_bruno: { status: 'pending' },
        },
      },
    ];
    const s = (id) => window.Calc.shares(bills.find((b) => b.id === id));
    const notifications = [
      { id: uid('n'), userId: 'u_ana', type: 'charge', fromId: 'u_bruno', billId: 'b_pizza', amount: s('b_pizza').u_ana, at: now - 20 * H, read: false },
      { id: uid('n'), userId: 'u_ana', type: 'reported', fromId: 'u_elena', billId: 'b_cine', amount: s('b_cine').u_elena, at: now - 5 * H, read: false },
      { id: uid('n'), userId: 'u_ana', type: 'confirmed', fromId: 'u_carla', billId: 'b_almuerzo', amount: s('b_almuerzo').u_ana, at: now - 5 * D, read: true },
      { id: uid('n'), userId: 'u_bruno', type: 'reported', fromId: 'u_diego', billId: 'b_pizza', amount: s('b_pizza').u_diego, at: now - 2 * H, read: false },
      { id: uid('n'), userId: 'u_carla', type: 'charge', fromId: 'u_ana', billId: 'b_cine', amount: s('b_cine').u_carla, at: now - 3 * D, read: false },
    ];
    return { currentUserId: 'u_ana', currency: 'S/', users, groups, bills, notifications };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* datos corruptos: volvemos a la semilla */ }
    return seed();
  }

  const Store = {
    state: load(),
    uid,
    COLORS,
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.state));
      } catch (e) {
        alert('No se pudo guardar: el almacenamiento del navegador está lleno. Restablece la demo desde tu perfil.');
      }
    },
    reset() {
      localStorage.removeItem(KEY);
      this.state = seed();
      this.save();
    },
    me() { return this.user(this.state.currentUserId) || this.state.users[0]; },
    user(id) { return this.state.users.find((u) => u.id === id); },
    group(id) { return this.state.groups.find((g) => g.id === id); },
    bill(id) { return this.state.bills.find((b) => b.id === id); },
    notify(userId, data) {
      this.state.notifications.unshift({ id: uid('n'), userId, read: false, at: Date.now(), ...data });
    },
    nextColor() { return COLORS[this.state.users.length % COLORS.length]; },
  };

  window.Store = Store;
})();
