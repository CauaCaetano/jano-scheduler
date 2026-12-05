// Jano (English edition) - core: data store, locale formatting, phone helpers, sample data, export / import.
// Everything lives in this browser (localStorage). There is no server, no account and no analytics.

export const KEY = 'jano-en-v1';
export const APP_ID = 'jano-en';
const pad = (n) => String(n).padStart(2, '0');
export const uid = () => `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

// ------------------------------------------------------------------ dates (ISO strings, local time)
export const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const today = () => isoOf(new Date());
export const addDays = (iso, n) => { const d = parse(iso); d.setDate(d.getDate() + n); return isoOf(d); };
export const diff = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
export const monthIdx = (iso) => { const d = parse(iso); return d.getFullYear() * 12 + d.getMonth(); };
export const monthKey = (n) => `${Math.floor(n / 12)}-${pad((n % 12) + 1)}`;
export const isIso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

// ------------------------------------------------------------------ settings and store
export const LOCALES = [['en-US', 'English (United States)'], ['en-GB', 'English (United Kingdom)'], ['en-CA', 'English (Canada)'], ['en-AU', 'English (Australia)'], ['en-NZ', 'English (New Zealand)'], ['en-IE', 'English (Ireland)'], ['en-IN', 'English (India)'], ['en-ZA', 'English (South Africa)'], ['de-DE', 'Deutsch (Germany)'], ['fr-FR', 'Francais (France)'], ['es-ES', 'Espanol (Spain)'], ['it-IT', 'Italiano (Italy)'], ['nl-NL', 'Nederlands (Netherlands)']];
export const CURRENCIES = [['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'British pound'], ['CAD', 'Canadian dollar'], ['AUD', 'Australian dollar'], ['NZD', 'New Zealand dollar'], ['CHF', 'Swiss franc'], ['SEK', 'Swedish krona'], ['NOK', 'Norwegian krone'], ['DKK', 'Danish krone'], ['PLN', 'Polish zloty'], ['INR', 'Indian rupee'], ['SGD', 'Singapore dollar'], ['AED', 'UAE dirham'], ['ZAR', 'South African rand'], ['MXN', 'Mexican peso'], ['JPY', 'Japanese yen']];
export const DEFAULT_SETTINGS = { locale: 'en-US', currency: 'USD', clock: 'auto', weekStart: 1, dialCode: '+1', open: 8, close: 20, step: 15, depositPct: 30, depositAbove: 100, payLink: '', theme: 'rose', autoWhatsapp: true, payDefault: 'visit' };

let db = null;
export const getDb = () => db;
export const S = () => db.settings;
export function setDb(next) { db = migrate(next); save(); }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { return false; } }
export function migrate(o) {
  const d = o && typeof o === 'object' ? o : {};
  const base = { business: 'My studio', owner: '', field: 'appointment-based services', type: 'general', photo: '', services: [], clients: [], appts: [], waitlist: [], requests: [], monthPays: [], msgs: {}, sample: false };
  const out = { ...base, ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) } };
  for (const k of ['services', 'clients', 'appts', 'waitlist', 'requests', 'monthPays']) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.msgs || typeof out.msgs !== 'object') out.msgs = {};
  return out;
}
export function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { raw = null; }
  if (raw && typeof raw === 'object') { db = migrate(raw); return db; }
  db = sampleData(); save(); return db;
}

// ------------------------------------------------------------------ locale formatting
const safe = (fn, fallback) => { try { return fn(); } catch { return fallback(); } };
export const money = (v) => safe(() => new Intl.NumberFormat(S().locale, { style: 'currency', currency: S().currency }).format(Number(v) || 0), () => `${S().currency} ${(Number(v) || 0).toFixed(2)}`);
export const currencySymbol = () => safe(() => new Intl.NumberFormat(S().locale, { style: 'currency', currency: S().currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency').value, () => S().currency);
const clockOpt = () => (S().clock === 'auto' ? {} : { hour12: S().clock === '12' });
export const timeStr = (min) => { const m = Math.round(min); return safe(() => new Intl.DateTimeFormat(S().locale, { hour: 'numeric', minute: '2-digit', ...clockOpt() }).format(new Date(2000, 0, 1, Math.floor(m / 60), m % 60)), () => `${Math.floor(m / 60)}:${pad(m % 60)}`); };
export const hourLabel = (h) => safe(() => new Intl.DateTimeFormat(S().locale, { hour: 'numeric', ...clockOpt() }).formatToParts(new Date(2000, 0, 1, h % 24)).filter((p) => p.type === 'hour').map((p) => p.value).join(''), () => String(h % 24));
const df = (iso, opts) => safe(() => new Intl.DateTimeFormat(S().locale, opts).format(parse(iso)), () => iso);
export const dateShort = (iso) => df(iso, { month: 'short', day: 'numeric' });
export const dateNum = (iso) => df(iso, { day: 'numeric', month: 'numeric', year: '2-digit' });
export const dateMed = (iso) => df(iso, { year: 'numeric', month: 'short', day: 'numeric' });
export const weekdayShort = (iso) => df(iso, { weekday: 'short' }).replace('.', '');
export const weekdayLong = (iso) => df(iso, { weekday: 'long' });
export const dateLong = (iso) => df(iso, { weekday: 'long', month: 'long', day: 'numeric' });
export const dateFull = (iso) => df(iso, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
export const monthName = (n) => df(`${Math.floor(n / 12)}-${pad((n % 12) + 1)}-01`, { month: 'long', year: 'numeric' });
export const monthOnly = (n) => df(`${Math.floor(n / 12)}-${pad((n % 12) + 1)}-01`, { month: 'long' });
export const monthShort = (n) => df(`${Math.floor(n / 12)}-${pad((n % 12) + 1)}-01`, { month: 'short' });
export const dayWord = (iso) => { const d = diff(iso, today()); return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : dateLong(iso); };
export const dayWordCap = (iso) => { const w = dayWord(iso); return w[0].toUpperCase() + w.slice(1); };
export const dayWordShort = (iso) => { const d = diff(iso, today()); return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `${weekdayShort(iso)} ${dateShort(iso)}`; };
// Day-of-week numbers (0 = Sunday ... 6 = Saturday) in the order the user picked as the first day of the week
export const weekOrder = () => Array.from({ length: 7 }, (_, i) => (Number(S().weekStart) + i) % 7);
export const weekdayName = (n) => df('2023-01-01'.replace('01-01', `01-${pad(1 + n)}`), { weekday: 'short' }).replace('.', ''); // 2023-01-01 was a Sunday

// ------------------------------------------------------------------ phones (international, E.164)
export function normPhone(v) {
  let s = String(v || '').trim(); if (!s) return '';
  const plus = s.startsWith('+') || s.startsWith('00');
  let digits = s.replace(/\D/g, ''); if (s.startsWith('00')) digits = digits.slice(2);
  if (!plus) { const dial = String(S().dialCode || '').replace(/\D/g, ''); if (dial) { if (digits.startsWith('0')) digits = digits.slice(1); digits = dial + digits; } }
  return digits ? `+${digits}` : '';
}
export const validPhone = (v) => !v || /^\+[1-9]\d{6,14}$/.test(v);
export const waLink = (phone, text) => `https://wa.me/${String(phone).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

// ------------------------------------------------------------------ business types and sample data
const COLORS = ['#a2402e', '#4a5d73', '#9a7b4f', '#6b4f6a', '#5c7a6e', '#c08a3e'];
export const COLOR_LIST = COLORS;
const mod = (name, l) => ({ name, services: l.map(([n, min, price, ret], i) => ({ id: `s${i + 1}`, name: n, min, price, color: COLORS[i], ret })) });
export const MODELS = {
  general: mod('General appointments', [['30-minute session', 30, 45, 30], ['1-hour session', 60, 80, 30], ['Consultation', 45, 70, 60], ['Extended session', 120, 150, 30], ['Follow-up', 40, 50, 21], ['House call', 60, 90, 30]]),
  beauty: mod('Hair and beauty', [['Haircut and blow-dry', 60, 45, 35], ['Color', 120, 120, 56], ['Manicure', 45, 30, 14], ['Gel nails', 90, 55, 21], ['Brow shaping', 20, 20, 28], ['Facial', 60, 70, 30]]),
  barber: mod('Barbershop', [['Haircut', 30, 30, 21], ['Beard trim', 20, 20, 14], ['Cut and beard', 50, 45, 21], ['Hot towel shave', 30, 30, 21], ['Kids cut', 20, 18, 28], ['Color', 60, 60, 40]]),
  health: mod('Clinic and therapy', [['Initial consultation', 60, 120, 90], ['Follow-up', 30, 70, 30], ['Therapy session', 50, 90, 7], ['Online session', 50, 80, 7], ['Assessment', 45, 100, 90], ['4-session package', 50, 320, 30]]),
  lessons: mod('Lessons and coaching', [['1:1 lesson', 60, 50, 7], ['Group lesson', 60, 25, 7], ['Trial lesson', 30, 0, 7], ['Personal training', 60, 60, 3], ['Assessment', 45, 70, 90], ['Online lesson', 50, 40, 7]]),
  pet: mod('Pet care', [['Small dog bath', 60, 35, 21], ['Bath and trim', 90, 60, 35], ['Nail trim', 20, 15, 28], ['Large dog bath', 90, 55, 21], ['Spa treatment', 30, 25, 30], ['Vet check-up', 30, 70, 180]]),
  home: mod('Home services', [['Site visit', 60, 60, 180], ['Installation', 120, 150, 365], ['Maintenance', 90, 100, 180], ['Cleaning', 240, 160, 30], ['On-site quote', 40, 0, 365], ['Day rate', 480, 220, 30]]),
};
const CLIENTS = [['Emma Clarke', '+14155550101', -12, 's3', 0, null], ['Liam Walker', '+14155550102', -21, 's5', 0, 40], ['Sofia Rossi', '+393125550103', -9, 's1', 1, null], ['Noah Mueller', '+4915125550104', -30, 's4', 0, null], ['Olivia Brown', '+447700900105', -15, 's2', 2, null], ['Mateo Garcia', '+34612555106', -26, 's5', 0, null], ['Aisha Khan', '+447700900107', -40, 's6', 0, 75], ['Lucas Dubois', '+33612555108', -6, 's1', 0, null], ['Mia Johansson', '+46701555109', -18, 's3', 0, null], ['Daniel Okafor', '+14155550110', -24, 's1', 0, null], ['Hana Tanaka', '+14155550111', -19, 's3', 1, null], ['Priya Nair', '+61491570112', -35, 's5', 0, null], ['Jack Murphy', '+353851555113', -4, 's1', 0, null]];
export function sampleData() {
  const t0 = today(), D = (o) => addDays(t0, o);
  const services = MODELS.general.services.map((x) => ({ ...x }));
  const clients = CLIENTS.map(([name, phone, last, svc, noShows, rate], i) => ({ id: uid() + i, name, phone, last: D(last), svc, noShows, rate, note: '', birthday: i === 4 ? D(0).slice(5) : i === 7 ? D(9).slice(5) : '', payMode: 'visit' }));
  const c = (n) => clients.find((x) => x.name.startsWith(n));
  const m = (h, mi = 0) => h * 60 + mi;
  const appts = [[0, m(8, 40), 'Emma', 's3', 'done', 70], [0, m(10, 20), 'Liam', 's5', 'confirmed'], [0, m(12), 'Hana', 's1', 'confirmed'], [0, m(14), 'Noah', 's4', 'booked', 0, 45], [0, m(15, 50), 'Olivia', 's2', 'booked'], [0, m(17, 30), 'Mia', 's3', 'confirmed'], [1, m(9), 'Mateo', 's5', 'confirmed'], [1, m(11, 10), 'Sofia', 's1', 'booked'], [1, m(15), 'Aisha', 's6', 'booked', 0, 25], [2, m(10), 'Emma', 's1', 'booked'], [2, m(13, 30), 'Noah', 's5', 'booked'], [3, m(9, 30), 'Liam', 's3', 'booked'], [4, m(14), 'Lucas', 's4', 'booked', 0, 45], [-1, m(9), 'Sofia', 's3', 'noshow'], [-1, m(13), 'Priya', 's1', 'done', 45], [-1, m(15), 'Olivia', 's2', 'done', 80]]
    .map(([o, start, cli, svc, status, paid = 0, dep = 0]) => { const k = c(cli); return { id: uid(), date: D(o), start, client: k.id, svc, status, paid, rate: k.rate, deposit: dep ? { amount: dep, paid: dep === 25 } : null, method: paid ? 'Cash' : null }; });
  // 13 months of past visits so Summary has something to show (deterministic pseudo-random)
  let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let o = -2; o >= -400; o--) {
    const date = D(o), dw = parse(date).getDay(); if (dw === 0) continue;
    const pool = clients.filter((k) => diff(k.last, t0) >= o), n = dw === 6 ? 5 : 2 + Math.floor(rnd() * 3); let h = 8 + Math.floor(rnd() * 3) / 2;
    for (let i = 0; i < n && pool.length && h < 19; i++) {
      const k = pool[Math.floor(rnd() * pool.length)], sv = services[Math.floor(rnd() * 5)], miss = rnd() < 0.06, v = k.rate ?? sv.price;
      appts.push({ id: `h${-o}_${i}`, date, start: Math.round(h * 60), client: k.id, svc: sv.id, status: miss ? 'noshow' : 'done', paid: miss ? 0 : v, rate: k.rate, deposit: null, method: miss ? null : ['Card', 'Card', 'Cash', 'Bank transfer'][Math.floor(rnd() * 4)] });
      h += Math.ceil(sv.min / 30) / 2 + (rnd() < 0.35 ? 0.5 : 0);
    }
  }
  return migrate({ business: 'Lia Santos Studio', owner: 'Lia Santos', field: 'appointment-based services', type: 'general', services, clients, appts, waitlist: [{ id: uid(), name: 'Zoe Bennett', phone: '+14155550120', wants: '1-hour session', when: 'any afternoon' }, { id: uid(), name: 'Ethan Brooks', phone: '+14155550121', wants: 'Consultation', when: 'Saturday morning' }], requests: [{ id: uid(), name: 'Grace Lee', phone: '+14155550122', svc: 's4', date: D(2), start: m(15, 30) }], sample: true });
}
export function blankData() {
  const keep = db ? { settings: db.settings } : {};
  return migrate({ ...keep, business: 'My studio', owner: '', services: MODELS.general.services.map((x) => ({ ...x })) });
}

// ------------------------------------------------------------------ export / import (JSON and CSV)
export const exportJSON = () => JSON.stringify({ app: APP_ID, version: 1, exportedAt: new Date().toISOString(), data: db }, null, 2);
export function importJSON(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('That file is not valid JSON.'); }
  const data = o && o.data ? o.data : o;
  if (!data || !Array.isArray(data.clients) || !Array.isArray(data.appts)) throw new Error('This does not look like a Jano export (clients or appointments are missing).');
  if (o.app && o.app !== APP_ID) throw new Error('This file comes from a different app.');
  setDb(data);
}
const csvCell = (v, raw) => { let s = String(v ?? ''); if (!raw && /^[=@\t\r]|^[+-]\D/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCSV = (rows) => '﻿' + rows.map((r) => r.map((v) => (v && typeof v === 'object' ? csvCell(v.v, true) : csvCell(v))).join(',')).join('\r\n');
export const svc = (id) => db.services.find((s) => s.id === id) || db.services[0] || { id: '', name: '-', min: 30, price: 0, color: COLORS[0], ret: 30 };
export const cli = (id) => db.clients.find((c) => c.id === id) || { id: '', name: '-', phone: '' };
export const price = (a) => (a.rate != null && a.rate !== '' ? Number(a.rate) : svc(a.svc).price);
export function clientsCSV() {
  const h = ['Name', 'Phone', 'Birthday (MM-DD)', 'Usual service', 'Custom rate', 'Pays', 'Last visit', 'No-shows', 'Notes'];
  return toCSV([h, ...db.clients.map((c) => [c.name, { v: c.phone }, c.birthday || '', svc(c.svc).name, c.rate ?? '', c.payMode === 'month' ? 'At month end' : 'At the visit', c.last || '', c.noShows || 0, c.note || ''])]);
}
export function apptsCSV() {
  const h = ['Date', 'Start', 'End', 'Client', 'Phone', 'Service', 'Price', 'Status', 'Paid', 'Deposit', 'Deposit paid', 'Payment method', 'Month-end account'];
  return toCSV([h, ...db.appts.slice().sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start).map((a) => [a.date, timeStr(a.start), timeStr(a.start + svc(a.svc).min), cli(a.client).name, { v: cli(a.client).phone }, svc(a.svc).name, price(a).toFixed(2), a.status, (a.paid || 0).toFixed(2), a.deposit ? a.deposit.amount : '', a.deposit ? (a.deposit.paid ? 'yes' : 'no') : '', a.method || '', a.month ? 'yes' : ''])]);
}
export function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

// ------------------------------------------------------------------ license (placeholder)
// TODO(AppSumo): license-key activation goes here. Plan: POST the code to the licensing endpoint (AppSumo license API or our own
// server), store { code, tier, activatedAt } in db.license, and unlock tier limits. Until then every copy runs unlocked and local-only.
export async function activateLicense(code) {
  void code; // TODO(AppSumo): validate `code` against the license service and return the tier it unlocks.
  return { ok: false, message: 'License activation is not enabled in this preview build. All features are unlocked and your data stays on this device.' };
}
