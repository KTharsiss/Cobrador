// OCR con Tesseract.js (gratis, corre en el navegador) + interpretación del texto.
(function () {
  'use strict';

  let workerPromise = null;
  let progressCb = null;

  function getWorker() {
    if (!window.Tesseract) {
      return Promise.reject(new Error('No se pudo cargar Tesseract.js. ¿Tienes conexión a internet?'));
    }
    if (!workerPromise) {
      workerPromise = Tesseract.createWorker('spa', 1, {
        logger: (m) => { if (progressCb) progressCb(m); },
      }).catch((e) => { workerPromise = null; throw e; });
    }
    return workerPromise;
  }

  // Escala y pasa a escala de grises con algo de contraste: mejora bastante la lectura de boletas térmicas.
  function preprocess(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const target = 1600;
        const sc = Math.min(2.5, target / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc);
        c.height = Math.round(img.height * sc);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const d = ctx.getImageData(0, 0, c.width, c.height);
        const px = d.data;
        let min = 255, max = 0;
        const gray = new Uint8ClampedArray(px.length / 4);
        for (let i = 0, j = 0; i < px.length; i += 4, j++) {
          const g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          gray[j] = g;
          if (g < min) min = g;
          if (g > max) max = g;
        }
        const range = Math.max(1, max - min);
        for (let i = 0, j = 0; i < px.length; i += 4, j++) {
          const v = ((gray[j] - min) / range) * 255;
          px[i] = px[i + 1] = px[i + 2] = v;
        }
        ctx.putImageData(d, 0, 0);
        URL.revokeObjectURL(url);
        resolve(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo abrir la imagen.')); };
      img.src = url;
    });
  }

  // El motor OCR es uno solo y guarda su configuración: las lecturas van de a una.
  let queue = Promise.resolve();
  function enqueue(job) {
    const run = queue.then(job);
    queue = run.catch(() => {});
    return run;
  }

  async function read(worker, canvas, psm, whitelist = '') {
    await worker.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: whitelist });
    return (await worker.recognize(canvas)).data;
  }

  // Boleta: columnas de texto.
  const recognize = (file, onProgress) => enqueue(async () => {
    progressCb = onProgress || null;
    try {
      const canvas = await preprocess(file);
      return (await read(await getWorker(), canvas, '3')).text || '';
    } finally {
      progressCb = null;
    }
  });

  // Comprobante: textos sueltos y montos grandes. Devuelve { text, wallet }, donde wallet trae los datos
  // de la billetera reconocida (por ahora solo Yape) o null.
  // Usamos PSM 11 (texto disperso): con el modo automático Tesseract omite el monto en letra grande.
  const readProof = (file, onProgress) => enqueue(async () => {
    progressCb = onProgress || null;
    try {
      const canvas = await preprocess(file);
      const worker = await getWorker();
      const data = await read(worker, canvas, '11');
      progressCb = null; // la segunda pasada es corta: que la barra no vuelva a empezar
      return { text: data.text || '', wallet: await readYape(worker, canvas, data) };
    } finally {
      progressCb = null;
    }
  });

  // "1.234,50" / "1,234.50" / "12.990" / "45,90" -> número
  function toNum(s) {
    s = String(s).replace(/\s/g, '');
    const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    if (last === -1) return parseFloat(s);
    const decimals = s.length - last - 1;
    if (decimals <= 2) return parseFloat(s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1));
    return parseFloat(s.replace(/[.,]/g, '')); // solo separadores de miles
  }

  const AMOUNT = '(\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{2})?|\\d+[.,]\\d{2})';
  const PRICE_AT_END = new RegExp('(?:S\\/\\.?|\\$|Bs\\.?)?\\s*' + AMOUNT + '\\s*[A-Za-z]?$');
  const SKIP = /(sub\s*-?\s*total|igv|iva|impuesto|gravad|exonerad|vuelto|efectivo|cambio|tarjeta|visa|master|ruc|rut|nit|fecha|hora|boleta|factura|caja|cajer|mesa|gracias|descuento|redondeo|recibido|propina|servicio)/i;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

  function parseReceipt(text) {
    const items = [];
    let detectedTotal = null;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/\s+/g, ' ').trim();
      if (line.length < 3) continue;
      const m = line.match(PRICE_AT_END);
      if (!m) continue;
      const amount = toNum(m[1]);
      if (!isFinite(amount) || amount <= 0) continue;

      let name = line.slice(0, m.index).replace(/[\s.:$\-–_*|]+$/, '').trim();
      if (/total/i.test(name) && !/(sub|igv|iva|impuesto|gravad)/i.test(name)) {
        detectedTotal = Math.max(detectedTotal || 0, amount);
        continue;
      }
      if (SKIP.test(name)) continue;

      let qty = 1;
      const q = name.match(/^(\d{1,2})\s*(?:x|X|\*|und?\.?|uni\.?)?\s+(.+)$/);
      if (q) { qty = parseInt(q[1], 10) || 1; name = q[2]; }
      // Si la línea trae precio unitario + total ("Cerveza 12.00 48.00"), quitamos el unitario del nombre.
      const unit = name.match(/\s(\d+[.,]\d{2})$/);
      if (unit) name = name.slice(0, unit.index).trim();
      if (!/[a-záéíóúñ]{2,}/i.test(name)) continue;

      items.push({ name: cap(name), qty, price: window.Calc.r2(amount / qty) });
    }
    return { items, detectedTotal };
  }

  // Fecha de la boleta (día/mes/año) como "AAAA-MM-DD", o null si no aparece o no es creíble.
  function guessDate(text) {
    for (const m of text.matchAll(/(?<!\d)(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/g)) {
      const day = +m[1], month = +m[2], year = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      const d = new Date(year, month - 1, day);
      const age = Date.now() - d;
      if (d.getDate() !== day || d.getMonth() !== month - 1 || age < 0 || age > 366 * 86400000) continue;
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    return null;
  }

  function guessTitle(text) {
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if ((line.match(/[a-záéíóúñ]/gi) || []).length >= 4 && !SKIP.test(line) && !/\d{3,}/.test(line)) {
        return cap(line).slice(0, 40);
      }
    }
    return '';
  }

  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // ---------- Yape ----------
  const MONTHS = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11 };
  const DATE = /(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?\s+(\d{4})/i;

  function parseDate(text) {
    const d = text.match(DATE);
    if (!d) return null;
    const t = text.slice(d.index + d[0].length).match(/(\d{1,2}):(\d{2})\s*([ap])/i);
    const h = t ? (Number(t[1]) % 12) + (t[3].toLowerCase() === 'p' ? 12 : 0) : 12;
    return new Date(Number(d[3]), MONTHS[d[2].toLowerCase()], Number(d[1]), h, t ? Number(t[2]) : 0).getTime();
  }

  // Constancia "¡Yapeaste!": título, monto, destinatario y fecha, uno debajo del otro.
  async function readYape(worker, canvas, data) {
    const lines = data.lines || [];
    const title = lines.find((l) => /yapeaste/i.test(l.text));
    if (!title) return null;
    const below = lines.filter((l) => l.bbox.y0 >= title.bbox.y1 - 4);
    const date = below.find((l) => DATE.test(l.text));
    // El destinatario es el texto que está justo encima de la fecha.
    const payee = date && below
      .filter((l) => l.bbox.y1 <= date.bbox.y0 + 4 && (l.text.match(/\p{L}/gu) || []).length >= 3)
      .sort((x, y) => y.bbox.y1 - x.bbox.y1)[0];
    const op = (data.text || '').match(/operaci[oó]n\D{0,12}(\d{6,})/i);
    return {
      app: 'Yape',
      amount: payee ? await readYapeAmount(worker, canvas, title.bbox, payee.bbox) : null,
      payee: payee ? payee.text.trim() : null,
      date: parseDate(data.text || ''),
      op: op ? op[1] : null,
    };
  }

  // Yape escribe "S/" chico y elevado junto a un número grande, y el OCR lo lee como una sola palabra ("sg").
  // Ubicamos cada carácter por su tinta, descartamos el "S/" y leemos solo el número.
  async function readYapeAmount(worker, canvas, title, payee) {
    const x0 = Math.max(0, title.x0 - 8), y0 = title.y1 + 2;
    const w = Math.min(canvas.width - x0, Math.round(canvas.width * 0.75)), h = payee.y0 - 2 - y0;
    if (w < 20 || h < 20) return null;
    const px = canvas.getContext('2d').getImageData(x0, y0, w, h).data;

    const glyphs = [];
    let cur = null;
    for (let x = 0; x < w; x++) {
      let top = -1, bottom = -1;
      for (let y = 0; y < h; y++) if (px[(y * w + x) * 4] < 150) { if (top < 0) top = y; bottom = y; }
      if (top < 0) { cur = null; continue; }
      if (!cur) glyphs.push(cur = { x0: x, x1: x, top, bottom });
      cur.x1 = x; cur.top = Math.min(cur.top, top); cur.bottom = Math.max(cur.bottom, bottom);
    }
    if (!glyphs.length) return null;
    const tall = glyphs.reduce((m, g) => (g.bottom - g.top > m.bottom - m.top ? g : m));
    const H = tall.bottom - tall.top;
    const isDigit = (g) => g.bottom - g.top > H * 0.75 && Math.abs(g.bottom - tall.bottom) < H * 0.12;
    const start = glyphs.findIndex(isDigit);
    if (start < 1) return null; // sin "S/" delante no es el formato que conocemos
    const num = [glyphs[start]];
    for (const g of glyphs.slice(start + 1)) {
      if (g.x0 - num[num.length - 1].x1 > H * 0.6) break;
      num.push(g);
    }
    const digits = num.filter(isDigit).length;

    const top = Math.min(...num.map((g) => g.top)), bottom = Math.max(...num.map((g) => g.bottom));
    const crop = (from, to, size) => {
      const sc = size / H, pad = Math.round(size / 3), cw = to - from + 1, ch = bottom - top + 1;
      const c = document.createElement('canvas');
      c.width = Math.round(cw * sc) + pad * 2;
      c.height = Math.round(ch * sc) + pad * 2;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(canvas, x0 + from, y0 + top, cw, ch, pad, pad, c.width - pad * 2, c.height - pad * 2);
      return c;
    };
    const digitsIn = async (c, psm) => ((await read(worker, c, psm, '0123456789.,')).text || '').replace(/\D/g, '');
    const whole = (size, psm) => () => digitsIn(crop(num[0].x0, num[num.length - 1].x1, size), psm);
    const oneByOne = (size) => async () => {
      let out = '';
      for (const g of num.filter(isDigit)) out += await digitsIn(crop(g.x0, g.x1, size), '10');
      return out;
    };

    // Un monto mal leído acusaría a quien sí pagó: solo vale si dos lecturas distintas coinciden.
    const votes = {};
    for (const attempt of [whole(90, '7'), oneByOne(60), whole(45, '7'), oneByOne(40), whole(60, '8')]) {
      const got = await attempt();
      if (got.length !== digits) continue;
      votes[got] = (votes[got] || 0) + 1;
      if (votes[got] < 2) continue;
      // El punto es tan chico que el OCR puede saltárselo: su lugar lo da la imagen.
      let i = 0;
      const n = toNum(num.map((g) => (isDigit(g) ? got[i++] : '.')).join(''));
      return isFinite(n) && n > 0 ? n : null;
    }
    return null;
  }

  // "Lucía Tor*" frente al nombre del perfil. Si el perfil tiene apellido, también debe calzar.
  function samePayee(shown, name) {
    const words = (s) => norm(s).split(/[^a-z]+/).filter((x) => x.length >= 2);
    const seen = words(shown), full = words(name);
    if (!seen.length || !full.length || seen[0] !== full[0]) return false;
    if (seen.length === 1 || full.length === 1) return true;
    return seen.slice(1).some((p) => full.slice(1).some((f) => f.startsWith(p)));
  }

  // Validación del comprobante: ¿aparece el monto esperado? ¿aparece el nombre de quien cobra?
  function checkProof({ text, wallet }, expected, payeeName) {
    if (wallet) {
      return {
        ...wallet, expected,
        amountFound: wallet.amount !== null && Math.abs(wallet.amount - expected) < 0.005,
        nameFound: !!wallet.payee && samePayee(wallet.payee, payeeName),
        amounts: wallet.amount === null ? [] : [wallet.amount],
      };
    }
    const found = new Set();
    for (const m of text.matchAll(new RegExp(AMOUNT, 'g'))) found.add(toNum(m[1]));
    // Algunas apps muestran el monto sin decimales: "S/ 25"
    for (const m of text.matchAll(/(?:S\/\.?|\$|Bs\.?)\s*(\d+)(?![\d.,])/g)) found.add(parseFloat(m[1]));
    const amounts = [...found].filter((n) => isFinite(n) && n > 0);
    const amountFound = amounts.some((a) => Math.abs(a - expected) < 0.01);
    const first = norm(payeeName).split(' ')[0];
    const nameFound = first.length >= 3 && norm(text).includes(first);
    return { amountFound, nameFound, amounts: amounts.slice(0, 6) };
  }

  window.OCR = { recognize, readProof, parseReceipt, checkProof, guessTitle, guessDate, toNum };
})();
