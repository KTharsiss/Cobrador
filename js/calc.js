// Cálculo del reparto de una cuenta.
(function () {
  'use strict';

  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  function itemsSubtotal(items) {
    return r2((items || []).reduce((s, i) => s + (Number(i.price) || 0) * (parseInt(i.qty, 10) || 1), 0));
  }

  function unassigned(items) {
    return (items || []).filter((i) => !(i.assignees || []).length);
  }

  // Devuelve { userId: monto } con lo que le corresponde a cada persona (incluido quien pagó).
  function shares(bill) {
    const out = {};
    if (bill.mode === 'equal') {
      const ids = bill.participants || [];
      if (!ids.length) return out;
      // Repartimos en céntimos para que la suma cuadre exacto con el total.
      const cents = Math.round((Number(bill.total) || 0) * 100);
      const base = Math.floor(cents / ids.length);
      let rest = cents - base * ids.length;
      ids.forEach((id) => { out[id] = (base + (rest-- > 0 ? 1 : 0)) / 100; });
      return out;
    }

    const base = {};
    for (const it of bill.items || []) {
      const cost = (Number(it.price) || 0) * (parseInt(it.qty, 10) || 1);
      const who = it.assignees || [];
      if (!who.length) continue;
      who.forEach((id) => { base[id] = (base[id] || 0) + cost / who.length; });
    }
    const ids = Object.keys(base);
    const sub = ids.reduce((s, id) => s + base[id], 0);
    const tip = sub * (Number(bill.tipPct) || 0) / 100;
    const exact = {};
    ids.forEach((id) => {
      let t = 0;
      if (tip) t = bill.tipMode === 'equal' ? tip / ids.length : (base[id] / sub) * tip;
      exact[id] = (base[id] + t) * 100;
    });
    // Método del mayor resto: los céntimos sobrantes van a quien tenga mayor fracción,
    // así la suma de las partes cuadra exacto con el total.
    const target = Math.round(Object.values(exact).reduce((a, b) => a + b, 0));
    ids.forEach((id) => { out[id] = Math.floor(exact[id] + 1e-9); });
    let rest = target - ids.reduce((s, id) => s + out[id], 0);
    ids.slice().sort((a, b) => (exact[b] - Math.floor(exact[b])) - (exact[a] - Math.floor(exact[a])))
      .forEach((id) => { if (rest-- > 0) out[id] += 1; });
    ids.forEach((id) => { out[id] /= 100; });
    return out;
  }

  function total(bill) {
    return r2(Object.values(shares(bill)).reduce((a, b) => a + b, 0));
  }

  // Cuánto debe y cuánto le deben a un usuario (opcionalmente dentro de un grupo).
  function balances(state, userId, groupId) {
    let owe = 0, owed = 0;
    for (const b of state.bills) {
      if (groupId && b.groupId !== groupId) continue;
      const s = shares(b);
      if (b.payerId === userId) {
        for (const [id, amt] of Object.entries(s)) {
          if (id !== userId && (b.payments[id] || {}).status !== 'confirmed') owed += amt;
        }
      } else if (s[userId] && (b.payments[userId] || {}).status !== 'confirmed') {
        owe += s[userId];
      }
    }
    return { owe: r2(owe), owed: r2(owed) };
  }

  window.Calc = { r2, itemsSubtotal, unassigned, shares, total, balances };
})();
