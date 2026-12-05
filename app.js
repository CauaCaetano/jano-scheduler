// Jano (English edition) - the app. Local-only first version: data stays in this browser; export / import in Settings > Your data.
import * as C from './core.js';
import { esc as t, norm, uid, r2 } from './core.js';

const { today, addDays, diff, parse, monthIdx, monthKey, money, timeStr, hourLabel, dateShort, dateNum, dateMed, weekdayShort, dateLong, dateFull, monthName, monthOnly, monthShort, dayWord, dayWordCap, dayWordShort, weekOrder, svc, cli, price, normPhone, validPhone, waLink } = C;
let db = C.load();
const S = () => db.settings;
const $ = (s) => document.querySelector(s);
const grava = () => { if (!C.save()) toast('Your browser has no room left to save. Export your data and free some space.'); };
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || 'J';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const cap = (s) => String(s || '').replace(/^./, (x) => x.toUpperCase());

// ------------------------------------------------------------------ WhatsApp messages (editable in Settings)
const MSGS = {
  booked: { title: 'When you book an appointment', when: 'The app opens WhatsApp with this message right after you book (if the client has a phone number).', vars: ['name', 'service', 'day', 'time', 'business'], sug: [
    'Hi {name}! Your {service} is booked for {day} at {time}. Message me here if anything changes. {business}',
    'Hi {name}! See you {day} at {time} for {service}. If you need to reschedule, just let me know. {business}',
    'Hello {name}, your {service} appointment is confirmed for {day} at {time}. {business}'] },
  confirm: { title: 'Reminder to confirm', when: 'The "Confirm on WhatsApp" button on each appointment and the Reminders screen.', vars: ['name', 'service', 'day', 'time', 'deposit', 'business'], sug: [
    'Hi {name}! Just confirming {service} {day} at {time}. Reply YES to confirm. {deposit}',
    'Hi {name}, a quick reminder about your appointment {day} at {time} ({service}). Can I count on you? {deposit}',
    'Hello {name}. Reminder: {service} {day} at {time}. Please confirm you can make it. {deposit}'] },
  accepted: { title: 'Booking request: accepted', when: 'When you accept a request that someone sent you.', vars: ['name', 'service', 'day', 'time', 'business'], sug: [
    'Hi {name}! Your {service} is confirmed for {day} at {time}. See you then! {business}',
    'Hi {name}, thanks for asking. You are booked: {service}, {day} at {time}. {business}'] },
  declined: { title: 'Booking request: no availability', when: 'When the requested time does not work and you offer other times.', vars: ['name', 'slots', 'business'], sug: [
    'Hi {name}! That time is not available. I have {slots}. Would any of those work?',
    'Hi {name}, sorry, that slot is taken. I can do {slots}. Which one suits you best?'] },
  waitlist: { title: 'Waitlist: a slot opened up', when: 'When you offer a free slot to someone on the waitlist.', vars: ['name', 'service', 'business'], sug: [
    'Hi {name}! A slot just opened up for {service}. Want it? Reply here and I will hold it for you.',
    'Hi {name}, good news: a time freed up for {service}. Reply if you would like it and it is yours.'] },
  comeback: { title: 'Win back clients who have not returned', when: 'On the Clients list, for people who are past their usual return time.', vars: ['name', 'you', 'days', 'service', 'business'], sug: [
    'Hi {name}, it is {you}. It has been {days} days since your last {service}. Shall we book the next one? Reply with a day that suits you.',
    'Hi {name}! We miss you. It has been {days} days since your last {service}. Want to book a time this week?'] },
  billing: { title: 'Month-end bill', when: 'The "Send bill on WhatsApp" button on the Month-end screen, for clients who pay at month end.', vars: ['name', 'month', 'list', 'total', 'pay', 'business'], sug: [
    'Hi {name}! Here is your summary for {month}:\n{list}\nTotal due: {total}. {pay} Thank you! {business}',
    'Hi {name}, I have closed {month}:\n{list}\nThat comes to {total}. {pay} Let me know if you have any questions. {business}',
    'Hello {name}. Appointments in {month}:\n{list}\nAmount due: {total}. {pay} {business}'] },
  birthday: { title: 'Birthday', when: 'The "Wish happy birthday" button.', vars: ['name', 'you', 'business'], sug: [
    'Happy birthday, {name}! Wishing you a wonderful year. Warmly, {you} ({business}).',
    'Happy birthday {name}! Hope today is a great one. {you}'] },
};
const VAR_HELP = { name: "client's first name", service: 'service', day: 'day', time: 'time', business: 'your business name', deposit: 'deposit note (only if there is one)', slots: 'free times', you: 'your first name', days: 'days since last visit', month: 'month', list: 'dates and services of the month', total: 'amount still due', pay: 'your payment link' };
const msgText = (k) => db.msgs[k] || MSGS[k].sug[0];
const fillMsg = (k, v) => msgText(k).replace(/\{(\w+)\}/g, (m, x) => String((x === 'business' ? db.business : v[x]) ?? '')).replace(/[ \t]{2,}/g, ' ').replace(/ +\n/g, '\n').trim();
const payNote = () => (S().payLink ? `You can pay here: ${S().payLink}` : '');
const depNote = (a) => (a && a.deposit && !a.deposit.paid ? `A ${money(a.deposit.amount)} deposit holds your slot.${S().payLink ? ` Pay here: ${S().payLink}` : ''}` : '');
const SAMPLE_MSG = () => ({ name: 'Marina', service: (db.services[0]?.name || 'appointment').toLowerCase(), day: dayWord(addDays(today(), 2)), time: timeStr(14 * 60 + 30), deposit: `A ${money(30)} deposit holds your slot.`, slots: `${timeStr(540)}, ${timeStr(630)}, ${timeStr(900)}`, you: first(db.owner) || 'Alex', days: 45, month: monthOnly(monthIdx(today())), list: `- ${dateShort(addDays(today(), -20))}: ${(db.services[0]?.name || 'appointment').toLowerCase()}, ${money(80)}\n- ${dateShort(addDays(today(), -6))}: ${(db.services[0]?.name || 'appointment').toLowerCase()}, ${money(80)}`, total: money(160), pay: payNote() || 'Pay by card, cash or transfer.' });
function saveMsg(k, v) {
  const x = String(v || '').trim();
  if (!x || x === MSGS[k].sug[0]) delete db.msgs[k]; else db.msgs[k] = x;
  grava(); const pv = document.querySelector(`[data-mprev="${k}"]`); if (pv) pv.innerHTML = `<b>How it looks:</b> ${t(fillMsg(k, SAMPLE_MSG()))}`;
  document.querySelectorAll(`[data-msug="${k}"]`).forEach((b) => b.setAttribute('aria-pressed', String(msgText(k) === MSGS[k].sug[Number(b.dataset.i)])));
}
document.addEventListener('input', (e) => { const k = e.target.dataset?.msg; if (k) { const pv = document.querySelector(`[data-mprev="${k}"]`); if (pv) pv.innerHTML = `<b>How it looks:</b> ${t(e.target.value.replace(/\{(\w+)\}/g, (m, x) => String((x === 'business' ? db.business : SAMPLE_MSG()[x]) ?? '')))}`; } });
function secMsgs() {
  return `<h2 id="mensagens">WhatsApp messages</h2><p class="mini" style="margin-top:-6px">Pick a suggestion or write your own. Words in curly braces, like {name}, are replaced with each client's details.</p>
  ${Object.entries(MSGS).map(([k, m]) => `<div class="cartao msg-ed"><b>${m.title}</b><p class="mini" style="margin:2px 0 8px">${m.when}</p>
    ${k === 'booked' ? `<label class="troca" style="margin-bottom:8px"><span>Open WhatsApp after booking</span><input type="checkbox" id="msg-auto" ${S().autoWhatsapp === false ? '' : 'checked'}></label>` : ''}
    <div class="chips" style="margin-bottom:6px">${m.sug.map((x, i) => `<button type="button" data-msug="${k}" data-i="${i}" aria-pressed="${msgText(k) === x}">Suggestion ${i + 1}</button>`).join('')}</div>
    <label class="campo" style="margin-bottom:6px"><span class="sr">Message text</span><textarea data-msg="${k}" rows="4">${t(msgText(k))}</textarea></label>
    <p class="mini" style="margin:0 0 6px">You can use: ${m.vars.map((v) => `<button type="button" class="msg-var" data-mvar="${k}" data-v="${v}" title="${VAR_HELP[v]}">{${v}}</button>`).join(' ')}</p>
    <p class="mini msg-previa" data-mprev="${k}"><b>How it looks:</b> ${t(fillMsg(k, SAMPLE_MSG()))}</p></div>`).join('')}`;
}

// ------------------------------------------------------------------ themes, greetings, small helpers
const TEMAS = [['rose', 'Vermilion and bronze', '#a2402e', '#9a7b4f'], ['salvia', 'Sage', '#3d5c4d', '#8ea883'], ['terracota', 'Terracotta', '#8f4a2c', '#c98a68'], ['oceano', 'Ocean', '#23505c', '#86b8bd'], ['ameixa', 'Plum', '#6a3a58', '#c992ab'], ['grafite', 'Graphite and gold', '#393c43', '#b8955a']];
const themeNow = () => TEMAS.find((x) => x[0] === S().theme) || TEMAS[0];
const applyTheme = () => { document.documentElement.dataset.tema = themeNow()[0]; };
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
const pad = (n) => String(n).padStart(2, '0');
// accepts 9, 9:10, 9.10, 910, 14:45, 1445, 2pm, 2:30 pm, 9a
const readTime = (v) => { const m = String(v || '').trim().toLowerCase().replace(/\s/g, '').replace('.', ':').match(/^(\d{1,2})(?::?(\d{2}))?(a|p|am|pm)?$/); if (!m) return null; let h = +m[1]; const mi = +(m[2] || 0), ap = m[3]; if (mi > 59) return null; if (ap) { if (h < 1 || h > 12) return null; h = h % 12 + (ap[0] === 'p' ? 12 : 0); } return h < 24 ? h * 60 + mi : null; };
const dur = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);

function readPhoto(file) {
  return new Promise((ok, fail) => {
    if (!file || !/^image\//.test(file.type)) { fail(new Error('Please choose an image.')); return; }
    const r = new FileReader(); r.onerror = () => fail(new Error('Could not open that image.'));
    r.onload = () => { const im = new Image(); im.onerror = () => fail(new Error('Could not open that image.')); im.onload = () => {
      const L = 192, c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d'), m = Math.min(im.width, im.height);
      x.fillStyle = '#fff'; x.fillRect(0, 0, L, L); x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, L, L); ok(c.toDataURL('image/jpeg', 0.82)); }; im.src = r.result; };
    r.readAsDataURL(file);
  });
}

// ------------------------------------------------------------------ state helpers
const doDia = (d) => db.appts.filter((a) => a.date === d && a.status !== 'cancelled').sort((a, b) => a.start - b.start);
const endOf = (a) => a.start + svc(a.svc).min;
const busy = (d, start, min, except) => doDia(d).find((a) => a.id !== except && a.status !== 'noshow' && start < endOf(a) && start + min > a.start);
function freeSlots(d, min, except) { const l = [], p = S().step || 30; for (let h = S().open * 60; h + min <= S().close * 60; h += p) if (!busy(d, h, min, except)) l.push(h); return l; }
const ST = { booked: ['booked', ''], confirmed: ['confirmed', 'ok'], done: ['done', 'ok'], noshow: ['no-show', 'ru'] };
const RASC = () => ({ svc: db.services[0]?.id || 's1', client: '', phone: '', date: today(), start: null, deposit: false, rate: '', remarca: null, rep: 0, repDays: null, repManual: false, repN: 3, repU: 'mes' });
let dia = today(), rasc = RASC(), res = { modo: 'dia', d: today(), m: 0, a: 0 }, fm = { n: null, filtro: 'todos' }, shareSvc = null;
const sumPaid = (a) => (a.paid || 0) + (a.deposit?.paid ? a.deposit.amount : 0);
const depPaid = (a) => (a.deposit?.paid ? Number(a.deposit.amount) || 0 : 0);
const isMonthly = (c) => !!c && c.payMode === 'month';
const METHODS = ['Card', 'Cash', 'Bank transfer', 'Payment link', 'Other'];

// ------------------------------------------------------------------ month-end billing
const agsDoMes = (n, cid) => db.appts.filter((a) => a.month && a.status === 'done' && (cid == null || a.client === cid) && monthIdx(a.date) === n).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
function olaFimMes() {
  if (!db.monthPays.length && !db.appts.some((a) => a.month)) return '';
  const n0 = monthIdx(today()), h = new Date(), d = h.getDate(), last = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate(), now = contaMes(n0);
  const alvo = d > last - 3 ? now : d <= 5 ? contaMes(n0 - 1) : null, partes = [];
  if (now.falta) partes.push(`Due at month end: <b>${money(now.falta)}</b>`); else if (now.l.length) partes.push(`Month end: everything is paid for ${monthOnly(n0)}`);
  if (alvo && alvo.cobrar) partes.push(`<a href="#monthend" data-fm="${alvo.n}">${plural(alvo.cobrar, 'client', 'clients')} to bill${alvo.n !== n0 ? ` (${monthOnly(alvo.n)})` : ''}</a>`);
  return partes.length ? `<p class="ola-s ola-mes">${partes.join(' · ')}</p>` : '';
}
function contaMes(n) {
  const k = monthKey(n), m = new Map(), item = (cid) => { if (!m.has(cid)) m.set(cid, { cli: cid, ags: [], pags: [], total: 0, pago: 0 }); return m.get(cid); };
  agsDoMes(n).forEach((a) => { const x = item(a.client); x.ags.push(a); x.total += price(a); x.pago += depPaid(a); });
  db.monthPays.filter((p) => p.month === k).forEach((p) => { const x = item(p.client); x.pags.push(p); x.pago += Number(p.amount) || 0; });
  const l = [...m.values()].map((x) => ({ ...x, total: r2(x.total), pago: r2(x.pago), falta: Math.max(0, r2(x.total - x.pago)) })).sort((a, b) => (b.falta > 0) - (a.falta > 0) || norm(cli(a.cli).name).localeCompare(norm(cli(b.cli).name)));
  const soma = (f) => r2(l.reduce((s, x) => s + x[f], 0));
  return { n, k, l, total: soma('total'), pago: soma('pago'), falta: soma('falta'), cobrar: l.filter((x) => x.falta > 0).length };
}
// spread the month's payments over its appointments (oldest first) so Summary and Cash count what came in
function realoca(cid, n) {
  const k = monthKey(n), l = agsDoMes(n, cid);
  l.forEach((a) => { a.paid = 0; a.method = null; });
  db.monthPays.filter((p) => p.client === cid && p.month === k).sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((p) => {
    let resta = r2(p.amount);
    for (const a of l) { if (resta <= 0) break; const deve = r2(price(a) - depPaid(a) - a.paid); if (deve <= 0) continue; const x = Math.min(deve, resta); a.paid = r2(a.paid + x); if (!a.method) a.method = p.method; resta = r2(resta - x); }
  });
}
function textoCobranca(x, n) {
  const c = cli(x.cli), lista = x.ags.map((a) => `- ${dateShort(a.date)}: ${svc(a.svc).name.toLowerCase()}, ${money(price(a))}`).join('\n') + (x.pago > 0 ? `\n(already paid: ${money(x.pago)})` : '');
  return fillMsg('billing', { name: first(c.name), month: monthOnly(n), list: lista, total: money(x.falta || x.total), pay: payNote() });
}
function exportaMes(n) {
  const c = contaMes(n); if (!c.l.length) { toast('Nothing to export for this month.'); return; }
  const num = (v) => ({ v: r2(v).toFixed(2) });
  const rows = [['Client', 'Phone', 'Appointments', 'Total', 'Paid', 'Still due', 'Status'], ...c.l.map((x) => [cli(x.cli).name, { v: cli(x.cli).phone || '' }, x.ags.length, num(x.total), num(x.pago), num(x.falta), x.falta > 0 ? (x.pago > 0 ? 'Partly paid' : 'Unpaid') : 'Paid']), [], ['Date', 'Time', 'Client', 'Service', 'Price', 'Deposit paid', 'Paid'], ...c.l.flatMap((x) => x.ags.map((a) => [a.date, timeStr(a.start), cli(a.client).name, svc(a.svc).name, num(price(a)), num(depPaid(a)), num(a.paid + depPaid(a))])), [], ['Payment date', 'Client', 'Amount', 'Method'], ...c.l.flatMap((x) => x.pags.map((p) => [p.date, cli(p.client).name, num(p.amount), p.method || '']))];
  C.download(`Month end ${monthName(n)} - ${db.business}.csv`.replace(/[\\/:*?"<>|]/g, ''), C.toCSV(rows), 'text/csv;charset=utf-8'); toast('Month-end CSV downloaded.');
}
// keep what was typed on the New appointment screen before redrawing
const guarda = () => { const g = (id) => document.getElementById(id); if (g('cli-n')) rasc.client = g('cli-n').value; if (g('tel-n')) rasc.phone = g('tel-n').value; if (g('valor-n')) rasc.rate = g('valor-n').value; if (g('sinal')) rasc.deposit = g('sinal').checked; const rb = g('rep-box'); if (rb && g('marcar-bt')) { const r = lerRep(rb, rasc.date); rasc.rep = r.freq; rasc.repDays = rasc.repManual ? r.dias : null; rasc.repN = r.n; rasc.repU = r.u; } };

function toast(m) { const a = document.createElement('div'); a.className = 'toast'; a.textContent = m; $('#toasts').append(a); setTimeout(() => a.remove(), 3600); }
function folha(html, liga) {
  const v = document.createElement('div'); v.className = 'veu'; v.innerHTML = `<div class="folha" role="dialog" aria-modal="true">${html}</div>`;
  const antes = document.activeElement; document.body.append(v);
  const fecha = () => { if (v.classList.contains('saindo')) return; v.classList.add('saindo'); setTimeout(() => v.remove(), calmo() ? 0 : 170); antes?.focus?.(); };
  v.addEventListener('click', (e) => { if (e.target === v || e.target.closest('[data-fecha]')) fecha(); });
  v.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecha(); });
  setTimeout(() => (v.querySelector('input, select') || v.querySelector('button'))?.focus(), 40);
  liga?.(v.querySelector('.folha'), fecha);
}

// ------------------------------------------------------------------ the day clock
const ang = (h) => ((h % 12) / 12) * 2 * Math.PI - Math.PI / 2;
const pt = (r, a) => [160 + r * Math.cos(a), 160 + r * Math.sin(a)].map((n) => n.toFixed(2));
function fatia(h1, h2, r1, r2_) { const a1 = ang(h1), a2 = ang(h2 - 0.001), g = h2 - h1 > 6 ? 1 : 0; const [x1, y1] = pt(r2_, a1), [x2, y2] = pt(r2_, a2), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r1, a1); return `M${x1} ${y1}A${r2_} ${r2_} 0 ${g} 1 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 ${g} 0 ${x4} ${y4}Z`; }
function relogio(d) {
  const l = doDia(d), hA = nowMin() / 60, open = S().open, isToday = d === today();
  const prox = l.find((a) => d > today() || (isToday && a.start / 60 >= hA - 0.25 && a.status !== 'done')) || null, prev = l.reduce((s, a) => s + price(a), 0);
  const marcas = Array.from({ length: 12 }, (_, i) => { const h = open + i, [x, y] = pt(146, ang(h)), [a1, b1] = pt(100, ang(h)), [a2, b2] = pt(106, ang(h)); return `<line x1="${a1}" y1="${b1}" x2="${a2}" y2="${b2}" class="rl-marca"/><text class="rl-hora" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${hourLabel(h)}</text>`; }).join('');
  const linhas = Array.from({ length: 12 }, (_, i) => { const [a1, b1] = pt(58, ang(open + i)), [a2, b2] = pt(94, ang(open + i)); return `<line class="rl-linha" x1="${a1}" y1="${b1}" x2="${a2}" y2="${b2}"/>`; }).join('');
  const arcos = l.map((a) => `<path class="arco" data-ag="${a.id}" d="${fatia(a.start / 60, endOf(a) / 60, 108, 136)}" fill="${svc(a.svc).color}" opacity="${a.status === 'noshow' ? 0.3 : a.status === 'done' ? 0.55 : 1}" stroke-width="2"><title>${timeStr(a.start)} ${t(cli(a.client).name)} · ${t(svc(a.svc).name)}</title></path>`).join('');
  const ponteiro = isToday && hA >= open && hA <= S().close ? (() => { const [x, y] = pt(140, ang(hA)), [x0, y0] = pt(98, ang(hA)); const a = ang(hA), [x1, y1] = pt(98, a + 0.05), [x2, y2] = pt(98, a - 0.05); return `<path class="rl-gnomon" d="M${x1} ${y1}L${x} ${y}L${x2} ${y2}Z"/><circle class="rl-gnomon-c" cx="${x0}" cy="${y0}" r="4.5"/>`; })() : '';
  return `<div class="relogio"><svg viewBox="0 0 320 320" role="img" aria-label="Day clock with ${plural(l.length, 'appointment', 'appointments')}"><circle class="rl-face" cx="160" cy="160" r="152"/><circle class="rl-aro" cx="160" cy="160" r="146"/><circle class="rl-pista" cx="160" cy="160" r="122"/><circle class="rl-miolo" cx="160" cy="160" r="98"/>${linhas}${marcas}${arcos}${ponteiro}</svg>
    <div class="centro">${prox ? `<small>next</small><b>${timeStr(prox.start)}</b><span>${t(first(cli(prox.client).name))} · ${t(svc(prox.svc).name)}</span>` : l.length ? '<small>day finished</small><b>✓</b>' : '<small>free day</small><b>—</b>'}<span style="margin-top:4px">${plural(l.length, 'appointment', 'appointments')} · ${money(prev)}</span></div></div>`;
}

// ------------------------------------------------------------------ screens
const T = {
  dia() {
    const l = doDia(dia), usados = [...new Set(l.map((a) => a.svc))], hj = doDia(today()), falta = hj.filter((a) => a.status === 'booked' || a.status === 'confirmed');
    const ola = `<section class="ola" aria-label="Today at a glance"><p class="ola-t">${greeting()}${first(db.owner) ? `, ${t(first(db.owner))}` : ''}</p><p class="ola-s">${hj.length ? `Today: ${plural(hj.length, 'appointment', 'appointments')} · ${money(hj.reduce((s, a) => s + price(a), 0))}${falta.length ? ` · ${falta.length} to go` : ' · all done'}` : 'Your schedule is free today.'}${db.requests.length ? ` · <a href="#share">${plural(db.requests.length, 'new request', 'new requests')}</a>` : ''}</p>${olaFimMes()}</section>`;
    const amostra = db.sample ? `<section class="cartao" aria-label="Sample data"><b>You are looking at sample data</b><p class="mini" style="margin:4px 0 8px">Explore freely, then clear it to start with your own clients and appointments. Your settings are kept.</p><button type="button" class="bt pq cheio" data-acao="clear-sample">Clear sample data</button></section>` : '';
    return `${ola}${amostra}${dia === today() ? cartaoAgora() : ''}${dia === today() ? todayNotices() : ''}<div class="dias" role="group" aria-label="Choose the day">${Array.from({ length: 8 }, (_, i) => addDays(today(), i - 1)).map((d) => `<button type="button" data-dia="${d}" aria-pressed="${d === dia}"><small>${weekdayShort(d)}</small><b>${parse(d).getDate()}</b>${doDia(d).length ? '<i></i>' : ''}</button>`).join('')}</div>
      <div class="ir-data"><label>Go to another date<input type="date" id="ir-dia" value="${dia}"></label>${dia !== today() ? '<button type="button" class="bt pq" data-dia="today">Today</button>' : ''}</div>
      ${relogio(dia)}<div class="legenda-c">${usados.map((s) => `<span style="--c:${svc(s).color}">${t(svc(s).name)}</span>`).join('')}</div>
      <div class="tit-linha"><h2>${t(Math.abs(diff(dia, today())) > 1 ? dateFull(dia) : dayWordCap(dia))}</h2><a class="bt pq" href="#summary" data-res-dia="${dia}">Day summary</a></div><div class="cartao">${l.map((a) => { const c = cli(a.client), s = svc(a.svc); return `<div class="hora" data-ag="${a.id}" role="button" tabindex="0" style="position:relative"><span class="h">${timeStr(a.start)}</span><span><b>${t(c.name)}</b><small>${t(s.name)} · ${s.min} min · ${money(price(a))}${a.deposit ? ` · deposit ${money(a.deposit.amount)} ${a.deposit.paid ? 'paid' : 'pending'}` : ''}</small></span><span class="selo ${ST[a.status][1]}">${ST[a.status][0]}</span></div>`; }).join('') || `<p class="livre">No appointments on this day. ${dia >= today() ? `<button type="button" class="bt pq" data-novo-dia="${dia}">Book this day</button>` : ''}</p>`}</div>
      ${dia >= today() && db.waitlist.length ? `<div class="cartao"><b>${plural(db.waitlist.length, 'client', 'clients')} on the waitlist</b><p class="mini" style="margin:2px 0 8px">If someone cancels, offer the slot to the people waiting.</p><a class="bt pq" href="#waitlist">See the waitlist</a></div>` : ''}`;
  },
  novo() {
    const s = svc(rasc.svc), nm = nowMin(), h = freeSlots(rasc.date, s.min, rasc.remarca).filter((x) => rasc.date !== today() || x > nm), k = db.clients.find((x) => norm(x.name) === norm(rasc.client)), val = rasc.rate !== '' ? Number(rasc.rate) : k?.rate ?? s.price, pede = val >= S().depositAbove && S().depositAbove > 0;
    const digitado = rasc.start !== null && !h.includes(rasc.start), velho = rasc.remarca && db.appts.find((a) => a.id === rasc.remarca);
    const chips = [...new Set([0, 1, 2, 3, 4, 5].map((o) => addDays(today(), o)).concat(rasc.date))].sort();
    return `<h1>${velho ? 'Reschedule appointment' : 'New appointment'}</h1>${velho ? `<p class="cartao" style="padding:8px 12px">Rescheduling ${t(cli(velho.client).name)}: it was ${t(dayWord(velho.date))} at ${timeStr(velho.start)}. <button type="button" class="bt pq" data-acao="sem-remarcar">Never mind</button></p>` : ''}
      <ol class="passos"><li>Service</li><li>Client</li><li>Day</li><li>Time</li></ol>
      <div class="servicos">${db.services.map((x) => `<button type="button" data-serv="${x.id}" aria-pressed="${x.id === rasc.svc}" style="--c:${x.color}"><span><b>${t(x.name)}</b><small>${x.min} min</small></span><span>${money(x.price)}</span></button>`).join('')}</div>
      <label class="campo">Client<input id="cli-n" list="lista-cli" value="${t(rasc.client)}" placeholder="Type a name or pick from the list" autocomplete="off"><datalist id="lista-cli">${db.clients.map((c) => `<option value="${t(c.name)}">`).join('')}</datalist></label>
      <label class="campo">Client's phone (optional, for WhatsApp)<input id="tel-n" type="tel" inputmode="tel" value="${t(rasc.phone || k?.phone || '')}" placeholder="+1 415 555 0101"></label>
      <div class="chips">${chips.map((d) => `<button type="button" data-ndia="${d}" aria-pressed="${d === rasc.date}">${t(dayWordShort(d))}</button>`).join('')}</div>
      <label class="campo">Or pick any day on the calendar<input type="date" id="nd-data" value="${rasc.date}"></label>
      ${rasc.date < today() ? '<p class="mini" style="margin:-6px 0 10px">That day has passed: use it to log a visit you forgot to book.</p>' : ''}
      <div class="horarios">${h.map((x) => `<button type="button" data-hr="${x}" aria-pressed="${x === rasc.start}">${timeStr(x)}</button>`).join('') || '<p class="livre">No free time on this day for that service.</p>'}</div>
      <label class="campo">Or type a time (any minute)<input id="hr-livre" autocomplete="off" maxlength="8" placeholder="e.g. 9:10 or 2:45 pm" value="${digitado ? timeStr(rasc.start) : ''}"></label>
      <p class="mini" id="aviso-hr" style="margin:-6px 0 10px">${aviso()}</p>
      <label class="campo">Price for this visit (optional)<input id="valor-n" type="number" inputmode="decimal" min="0" step="0.01" value="${t(rasc.rate)}" placeholder="${k?.rate != null ? `${money(k.rate)} (agreed with ${t(first(k.name))})` : `${money(s.price)} (service price)`}"></label>
      ${rasc.remarca ? '' : repControles(rasc.date, { freq: rasc.rep, dias: rasc.repDays, n: rasc.repN, u: rasc.repU }, true)}
      <label class="troca"><span>Ask for a ${money(val * S().depositPct / 100)} deposit<br><small class="mini">${pede ? `Recommended: visits over ${money(S().depositAbove)}` : 'Optional'}</small></span><input type="checkbox" id="sinal" ${rasc.deposit || pede ? 'checked' : ''}></label>
      <button type="button" class="bt cheio largo" id="marcar-bt" data-acao="marcar" ${rasc.start === null ? 'disabled' : ''}>${rotuloMarcar()}</button>`;
  },
  clientes() {
    const l = db.clients.map((c) => ({ ...c, s: svc(c.svc), since: c.last ? diff(today(), c.last) : 0, late: c.last ? diff(today(), c.last) - svc(c.svc).ret : -999, booked: db.appts.some((a) => a.client === c.id && a.date >= today() && a.status !== 'cancelled' && a.status !== 'done' && a.status !== 'noshow') })).sort((a, b) => (b.late >= 0 && !b.booked) - (a.late >= 0 && !a.booked) || b.late - a.late);
    const chamar = l.filter((c) => c.last && c.late >= 0 && !c.booked);
    return `<h1>Clients</h1><p class="sub">${plural(db.clients.length, 'client', 'clients')}. ${chamar.length ? `${chamar.length} past their usual return time with nothing booked (shown first).` : 'Everyone is up to date.'}</p><input type="search" id="busca-cli" class="busca" placeholder="Search clients by name" aria-label="Search clients"><div class="linha imp-bts"><button type="button" class="bt cheio" data-acao="add-cliente">+ Add client</button><button type="button" class="bt" data-acao="import-csv">Import clients (CSV)</button></div>
      ${l.map((c) => `<div class="cartao" data-nome-cli="${t(norm(c.name))}"><div style="display:flex;justify-content:space-between;gap:10px"><div><button type="button" class="nome-cli" data-ficha="${c.id}"><b>${t(c.name)}</b>${birthdayToday(c) ? ' <span class="selo at">birthday today</span>' : ''}</button><small class="mini" style="display:block">${c.last ? `${t(c.s.name)} ${c.since} days ago · returns every ${c.s.ret} days` : 'new client'}${c.rate != null ? ` · pays ${money(c.rate)}` : ''}${isMonthly(c) ? ' · pays at month end' : ''}${c.noShows ? ` · ${plural(c.noShows, 'no-show', 'no-shows')}` : ''}</small></div>${c.booked ? '<span class="selo ok">booked</span>' : !c.last ? '<span class="selo">new</span>' : c.late >= 0 ? '<span class="selo rs">time to call</span>' : `<span class="selo">in ${-c.late} days</span>`}</div>
        <div class="linha">${c.last && !c.booked && c.late >= 0 && c.phone ? `<a class="bt pq rose" target="_blank" rel="noopener" href="${waLink(c.phone, fillMsg('comeback', { name: first(c.name), you: first(db.owner), days: c.since, service: c.s.name.toLowerCase() }))}">Message on WhatsApp</a>` : ''}<button type="button" class="bt pq" data-marca-cli="${c.id}">Book</button><button type="button" class="bt pq" data-ficha="${c.id}">Profile</button><button type="button" class="bt pq" data-edita-cli="${c.id}">Edit</button></div></div>`).join('')}`;
  },
  share() {
    const sv = svc(shareSvc || db.services[0]?.id), txt = slotsText(sv);
    return `<h1>Share</h1><p class="sub">Send your open times in one tap, and keep booking requests in one place.</p>
      ${db.requests.length ? `<h2>Booking requests</h2>${db.requests.map((p) => `<div class="cartao"><b>${t(p.name)}</b><small class="mini" style="display:block">${t(svc(p.svc).name)} · ${t(dayWord(p.date))} at ${timeStr(p.start)}</small><div class="linha"><button type="button" class="bt pq cheio" data-acao="aceitar" data-p="${p.id}">Accept</button><button type="button" class="bt pq" data-acao="recusar" data-p="${p.id}">Suggest another time</button><button type="button" class="bt pq" data-acao="tira-pedido" data-p="${p.id}">Dismiss</button></div></div>`).join('')}` : ''}
      <button type="button" class="bt largo" data-acao="add-pedido">+ Log a booking request</button>
      <h2>My open times</h2><div class="cartao vt-link"><label class="campo" style="margin:0">Service<select id="share-svc">${db.services.map((x) => `<option value="${x.id}" ${x.id === sv.id ? 'selected' : ''}>${t(x.name)} (${x.min} min)</option>`).join('')}</select></label>
        <label class="campo" style="margin:0"><span class="sr">Message with your open times</span><textarea id="slots-txt" rows="7">${t(txt)}</textarea></label>
        <div class="linha" style="margin:0"><button type="button" class="bt pq cheio" data-acao="copiar">Copy text</button><a class="bt pq rose" id="slots-wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Send on WhatsApp</a></div></div>
      <h2>What a client would see</h2><div class="vitrine"><header><b>${t(db.business)}</b><small>${t(db.owner)}${db.owner ? ' · ' : ''}${t(db.field)}</small></header><div class="corpo">${db.services.slice(0, 4).map((s) => `<div class="hora" style="cursor:default"><span class="h" style="font-size:.9rem">${s.min}′</span><span><b>${t(s.name)}</b><small>${freeSlots(addDays(today(), 1), s.min).slice(0, 3).map(timeStr).join(' · ') || 'fully booked'} tomorrow</small></span><span>${money(s.price)}</span></div>`).join('')}<p class="mini">Visits over ${money(S().depositAbove)} ask for a ${S().depositPct}% deposit to hold the slot.</p></div></div>
      <p class="mini" style="margin-top:12px">A hosted booking page where clients pick their own time is planned for the online edition. This local version works without any account.</p>`;
  },
  aniversarios() {
    const l = db.clients.filter((c) => c.birthday).map((c) => ({ c, f: untilBirthday(c) })).sort((a, b) => a.f - b.f);
    return `<a href="#more">← More</a><h1>Birthdays</h1><p class="sub">${l.length ? 'Send wishes on the day: clients remember who remembered them.' : 'No birthdays saved yet. Add one on a client profile (Clients, then Edit).'}</p>
      ${l.map(({ c, f }) => `<div class="cartao niver"><div><b>${t(c.name)}</b><small class="mini" style="display:block">${t(birthdayText(c))} · ${f === 0 ? '<b style="color:var(--noite)">today</b>' : f === 1 ? 'tomorrow' : `in ${f} days`}</small></div>${c.phone ? `<a class="bt pq ${f === 0 ? 'cheio' : ''}" target="_blank" rel="noopener" href="${waLink(c.phone, fillMsg('birthday', { name: first(c.name), you: first(db.owner) }))}">Wish happy birthday</a>` : '<span class="mini">no phone</span>'}</div>`).join('')}`;
  },
  lembretes() {
    const tom = addDays(today(), 1), l = doDia(tom).filter((a) => a.status === 'booked' || a.status === 'confirmed');
    return `<a href="#more">← More</a><h1>Tomorrow's reminders</h1><p class="sub">${l.length ? `${plural(l.length, 'appointment', 'appointments')} tomorrow. One tap on each opens WhatsApp with the message ready.` : 'Nothing booked tomorrow.'}</p>
      ${l.map((a) => { const c = cli(a.client), s = svc(a.svc); return `<div class="cartao niver"><div><b>${timeStr(a.start)} · ${t(c.name)}</b><small class="mini" style="display:block">${t(s.name)}${a.status === 'confirmed' ? ' · already confirmed' : ''}</small></div>${c.phone ? `<a class="bt pq ${a.status === 'confirmed' ? '' : 'cheio'}" target="_blank" rel="noopener" data-lembra="${a.id}" href="${waLink(c.phone, fillMsg('confirm', { name: first(c.name), service: s.name.toLowerCase(), day: dayWord(a.date), time: timeStr(a.start), deposit: depNote(a) }))}">Remind</a>` : '<span class="mini">no phone</span>'}</div>`; }).join('')}`;
  },
  espera() {
    return `<a href="#dia">← Today</a><h1>Waitlist</h1><p class="sub">People who want a spot. When someone cancels, offer the time from here.</p>${db.waitlist.map((e) => `<div class="cartao"><b>${t(e.name)}</b><small class="mini" style="display:block">${t(e.wants)} · ${t(e.when)}</small><div class="linha">${e.phone ? `<a class="bt pq rose" target="_blank" rel="noopener" href="${waLink(e.phone, fillMsg('waitlist', { name: first(e.name), service: String(e.wants || '').toLowerCase() }))}">Offer a slot</a>` : ''}<button type="button" class="bt pq" data-acao="tira-espera" data-e="${e.id}">Already booked</button></div></div>`).join('') || '<p class="livre">Nobody is waiting.</p>'}<button type="button" class="bt largo" data-acao="add-espera">+ Add to waitlist</button>`;
  },
  caixa() {
    const wk = db.appts.filter((a) => a.date <= today() && diff(today(), a.date) < 7), rec = wk.reduce((s, a) => s + sumPaid(a), 0), faltas = wk.filter((a) => a.status === 'noshow'), lost = faltas.reduce((s, a) => s + price(a), 0), prev = db.appts.filter((a) => a.date >= today() && a.status !== 'done' && a.status !== 'noshow' && a.status !== 'cancelled').reduce((s, a) => s + price(a), 0);
    return `<a href="#more">← More</a><h1>Cash</h1><p class="sub">The last 7 days and what is already booked.</p>
      <div class="cartao"><small class="mini">Received (7 days)</small><p style="font:400 2rem var(--serif);margin:2px 0">${money(rec)}</p><small class="mini">Booked ahead: ${money(prev)}</small></div>
      <div class="cartao"><b>No-shows</b><p class="mini" style="margin:2px 0 0">${plural(faltas.length, 'no-show', 'no-shows')} cost ${money(lost)}. A deposit protects you: set it up in Settings.</p></div>
      <h2>Visits</h2><div class="cartao">${wk.filter((a) => a.status === 'done').sort((a, b) => b.date.localeCompare(a.date)).map((a) => `<div class="hora" style="cursor:default"><span class="h">${t(dateShort(a.date))}</span><span>${t(cli(a.client).name)}<small>${t(svc(a.svc).name)}</small></span><span>${a.month && !a.paid ? '<span class="selo">month end</span>' : money(sumPaid(a))}</span></div>`).join('') || '<p class="livre">Nothing yet.</p>'}</div>`;
  },
  monthend() {
    const n0 = monthIdx(today()), n = fm.n ?? n0, c = contaMes(n), f = fm.filtro, nMens = db.clients.filter(isMonthly).length;
    const pagos = c.l.filter((x) => x.falta <= 0), faltam = c.l.filter((x) => x.falta > 0), l = f === 'falta' ? faltam : f === 'pagos' ? pagos : c.l;
    const antigos = db.appts.filter((a) => a.status === 'done' && !a.month && monthIdx(a.date) === n && isMonthly(cli(a.client))), trazidos = agsDoMes(n).filter((a) => a.before), nAt = c.l.reduce((s, x) => s + x.ags.length, 0);
    const cartao = (x) => { const k = cli(x.cli), pn = t(first(k.name));
      return `<div class="cartao fm-cli" data-nome-cli="${t(norm(k.name))}"><div class="fm-topo"><div><b>${t(k.name)}</b><small class="mini">${plural(x.ags.length, 'appointment', 'appointments')} · total ${money(x.total)}${x.pago ? ` · paid ${money(x.pago)}` : ''}</small></div><span class="selo ${x.falta > 0 ? (x.pago > 0 ? 'at' : 'ru') : 'ok'}">${x.falta > 0 ? `${money(x.falta)} due` : 'paid'}</span></div>
        <details class="fm-det"><summary>See dates${x.pags.length ? ' and payments' : ''}</summary><div>${x.ags.map((a) => `<p><span>${t(dateShort(a.date))} · ${t(svc(a.svc).name)}</span><span>${money(price(a))}</span></p>`).join('')}${x.pags.map((p) => `<p class="fm-pag"><span>Paid ${t(dateShort(p.date))} · ${t(p.method || '')}</span><span>${money(p.amount)} <button type="button" class="bt pq" data-fm-despag="${t(p.id)}" aria-label="Undo the ${money(p.amount)} payment">Undo</button></span></p>`).join('')}</div></details>
        <div class="linha">${x.falta > 0 ? `<button type="button" class="bt pq cheio" data-fm-pagar="${t(x.cli)}">Record payment</button>${k.phone ? `<button type="button" class="bt pq rose" data-fm-cobrar="${t(x.cli)}">Send bill on WhatsApp</button>` : `<small class="mini">No phone saved: edit ${pn} in Clients to send bills from here.</small>`}` : ''}</div></div>`; };
    return `<a href="#more">← More</a><h1>Month end</h1><p class="sub">For clients who pay at the end of the month: what each one had, what they paid and what is still due.</p>
      <div class="r-nav"><button type="button" class="bt pq" data-fmpasso="-1" aria-label="Previous month">‹</button><b class="r-tit">${t(cap(monthName(n)))}</b><button type="button" class="bt pq" data-fmpasso="1" aria-label="Next month">›</button></div>
      <div class="r-grade"><div class="cartao"><small class="mini">To collect</small><b class="r-num">${money(c.falta)}</b><small class="mini">${c.cobrar ? `${plural(c.cobrar, 'client', 'clients')} to bill` : 'nobody owes anything'}</small></div>
      <div class="cartao"><small class="mini">Collected</small><b class="r-num">${money(c.pago)}</b><small class="mini">of ${money(c.total)} this month</small></div></div>
      <p class="mini fm-conta">${plural(nAt, 'appointment', 'appointments')} from ${plural(c.l.length, 'client', 'clients')} on the ${t(monthOnly(n))} account.</p>
      ${nMens ? '' : `<div class="cartao"><b>Nobody pays at month end yet</b><p class="mini" style="margin:4px 0 8px">Choose "At month end" on a client (Clients, then Edit) or switch everyone at once.</p><div class="linha" style="margin:0"><a class="bt pq cheio" href="#settings" data-ir-pag>Switch everyone in Settings</a><a class="bt pq" href="#clients">Go to Clients</a></div></div>`}
      ${antigos.length ? `<div class="cartao fm-aviso"><b>${plural(antigos.length, 'visit was', 'visits were')} marked as paid on the day</b><p class="mini" style="margin:4px 0 8px">They belong to clients who now pay at month end. If they have not paid yet, move them to the ${t(monthOnly(n))} account.</p><button type="button" class="bt pq" data-acao="fm-trazer">Move to the month account</button></div>` : ''}
      ${trazidos.length ? `<p class="mini">${plural(trazidos.length, 'older visit was', 'older visits were')} moved to the month account. <button type="button" class="bt pq" data-acao="fm-desfazer-trazer">Undo</button></p>` : ''}
      ${c.l.length ? `<div class="chips" role="group" aria-label="Filter">${[['todos', `All (${c.l.length})`], ['falta', `Unpaid (${faltam.length})`], ['pagos', `Paid (${pagos.length})`]].map(([k, nm]) => `<button type="button" data-fmfiltro="${k}" aria-pressed="${f === k}">${nm}</button>`).join('')}</div>
        ${l.map(cartao).join('') || `<p class="livre">${f === 'falta' ? 'Nobody owes anything this month.' : 'Nobody has paid in full yet this month.'}</p>`}
        <h2>Spreadsheet</h2><div class="linha" style="margin-top:0"><button type="button" class="bt pq" data-acao="fm-csv">Export month as CSV</button></div>`
      : `<p class="livre">No appointments on the ${t(monthOnly(n))} account${n === n0 ? ' yet. When you mark a visit done for someone who pays at month end, it shows up here.' : '.'}</p>`}
      <p class="mini" style="margin:16px 0 0">Months are kept: nothing here deletes appointments or payments.</p>`;
  },
  resumo() {
    const tabs = `<div class="chips" role="tablist">${[['dia', 'Day'], ['mes', 'Month'], ['ano', 'Year']].map(([k, n]) => `<button type="button" role="tab" data-rmodo="${k}" aria-pressed="${res.modo === k}">${n}</button>`).join('')}</div>`;
    const mi = monthIdx(today()), hoje = new Date();
    let nav, l, ant, extra = '';
    if (res.modo === 'dia') {
      nav = `<button type="button" class="bt pq" data-rpasso="-1" aria-label="Previous day">‹</button><label class="r-data"><input type="date" id="r-dia" value="${res.d}" aria-label="Choose the day"></label><button type="button" class="bt pq" data-rpasso="1" aria-label="Next day">›</button>`;
      l = noPeriodo((a) => a.date === res.d); ant = noPeriodo((a) => a.date === addDays(res.d, -7));
      extra = `<h2>Appointments</h2><div class="cartao">${l.lista.map((a) => `<div class="hora" data-ag="${a.id}" role="button" tabindex="0"><span class="h">${timeStr(a.start)}</span><span><b>${t(cli(a.client).name)}</b><small>${t(svc(a.svc).name)}${a.method ? ` · ${t(a.method)}` : ''}</small></span><span class="selo ${ST[a.status]?.[1] || ''}">${a.status === 'done' ? (a.month && !a.paid && !depPaid(a) ? 'month end' : money(sumPaid(a))) : ST[a.status]?.[0] || a.status}</span></div>`).join('') || '<p class="livre">No appointments on this day.</p>'}</div>`;
    } else if (res.modo === 'mes') {
      const alvo = mi + res.m, y = Math.floor(alvo / 12), m = alvo % 12, dias = new Date(y, m + 1, 0).getDate();
      nav = `<button type="button" class="bt pq" data-rpasso="-1" aria-label="Previous month">‹</button><b class="r-tit">${t(cap(monthName(alvo)))}</b><button type="button" class="bt pq" data-rpasso="1" aria-label="Next month">›</button>`;
      l = noPeriodo((a) => monthIdx(a.date) === alvo); ant = noPeriodo((a) => monthIdx(a.date) === alvo - 1);
      const porDia = Array(dias).fill(0); l.feitos.forEach((a) => { porDia[parse(a.date).getDate() - 1] += sumPaid(a); });
      extra = `<h2>Received per day</h2>${barras(porDia.map((v, i) => [i + 1, v]), (i) => (i + 1) % 5 === 0 || i === 0)}${topClients(l)}`;
    } else {
      const y = hoje.getFullYear() + res.a;
      nav = `<button type="button" class="bt pq" data-rpasso="-1" aria-label="Previous year">‹</button><b class="r-tit">${y}</b><button type="button" class="bt pq" data-rpasso="1" aria-label="Next year">›</button>`;
      l = noPeriodo((a) => parse(a.date).getFullYear() === y); ant = noPeriodo((a) => parse(a.date).getFullYear() === y - 1);
      const porMes = Array(12).fill(0); l.feitos.forEach((a) => { porMes[parse(a.date).getMonth()] += sumPaid(a); });
      const melhor = porMes.indexOf(Math.max(...porMes));
      extra = `<h2>Received per month</h2>${barras(porMes.map((v, i) => [monthShort(y * 12 + i), v]), () => true)}${l.rec ? `<p class="mini">Best month: <b>${t(monthOnly(y * 12 + melhor))}</b>, with ${money(porMes[melhor])}.</p>` : ''}${topClients(l)}`;
    }
    const varia = ant.rec && (res.modo !== 'ano' || ant.lista.some((a) => parse(a.date).getMonth() === 0)) ? Math.round(((l.rec - ant.rec) / ant.rec) * 100) : null, comp = { dia: 'same weekday last week', mes: 'previous month', ano: 'previous year' }[res.modo];
    return `<a href="#more">← More</a><h1>Summary</h1><p class="sub">What came in, how many visits and who did not show.</p>${tabs}<div class="r-nav">${nav}</div>
      <div class="r-grade"><div class="cartao"><small class="mini">Received</small><b class="r-num">${money(l.rec)}</b>${varia !== null ? `<small class="mini" style="color:${varia >= 0 ? 'var(--verde, #4f7d68)' : 'var(--verm)'}">${varia >= 0 ? '+' : ''}${varia}% vs ${comp}</small>` : ''}</div>
      <div class="cartao"><small class="mini">Still to receive</small><b class="r-num">${money(l.prev)}</b><small class="mini">${plural(l.abertos.length, 'appointment', 'appointments')} booked</small></div>
      <div class="cartao"><small class="mini">Visits done</small><b class="r-num">${l.feitos.length}</b><small class="mini">average ${money(l.ticket)}</small></div>
      <div class="cartao"><small class="mini">No-shows</small><b class="r-num">${l.faltas.length}</b><small class="mini">${l.faltas.length ? `cost you ${money(l.perdido)}` : 'none'}</small></div></div>
      ${l.feitos.length ? `<h2>By service</h2><div class="cartao">${l.porServ.map(([s, n, v]) => `<div class="hora" style="cursor:default"><span class="h" style="color:${svc(s).color}">●</span><span>${t(svc(s).name)}<small>${plural(n, 'visit', 'visits')}</small></span><span>${money(v)}</span></div>`).join('')}</div>
      <h2>How they paid</h2><div class="chips">${l.formas.filter(([, v]) => v > 0).map(([f, v]) => `<span class="selo">${t(f)}: ${money(v)}</span>`).join('')}</div>` : ''}${res.modo !== 'ano' ? resumoFimMes(l) : ''}${extra}`;
  },
  mais() {
    const fmx = contaMes(monthIdx(today()));
    const l = [['monthend', 'Month end', fmx.falta ? `${money(fmx.falta)} to collect from month-end clients` : 'clients who pay monthly: bill, collect, record payments'], ['reminders', "Tomorrow's reminders", `${doDia(addDays(today(), 1)).filter((a) => a.status === 'booked').length} to confirm on WhatsApp`], ['birthdays', 'Birthdays', birthdaySummary()], ['summary', 'Summary', 'by day, month and year'], ['cash', 'Cash', 'what came in and what no-shows cost'], ['waitlist', 'Waitlist', `${db.waitlist.length} waiting for a slot`], ['settings', 'Settings', 'profile, region and currency, hours, services, messages, your data and license']];
    return `<h1>More</h1><div class="lista-mais">${l.map(([k, n, s]) => `<a href="#${k}"><span><b>${n}</b><small>${t(s)}</small></span><span aria-hidden="true">›</span></a>`).join('')}</div><p class="creditos"><img src="img/jano-completa-480.webp" alt="Jano" width="92" height="88" loading="lazy">Jano · appointments, simply</p>`;
  },
  config() {
    const foto = db.photo ? `<img src="${t(db.photo)}" alt="">` : t(initials(db.owner || db.business));
    const secs = [['cfg-perfil', 'Profile'], ['cfg-cores', 'Colors'], ['cfg-marca', 'Your brand'], ['cfg-guia', 'Guide'], ['cfg-regiao', 'Region and format'], ['cfg-negocio', 'Business and hours'], ['pagamento', 'Payments'], ['cfg-servicos', 'Services'], ['cfg-msgs', 'Messages'], ['cfg-dados', 'Your data'], ['cfg-licenca', 'License']];
    const sel = (id, list, cur) => list.map(([v, n]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${n}</option>`).join('');
    const dow = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return `<a href="#more">← More</a><h1>Settings</h1><p class="sub">Your profile, region, colors, business hours, services, messages and data.</p>
      <nav class="cfg-nav" aria-label="Settings sections">${secs.map(([id, n]) => `<button type="button" data-sec="${id}">${n}</button>`).join('')}</nav>
      <section class="cfg-sec" id="cfg-perfil"><h2>Profile</h2><div class="cartao cfg-eu"><span class="ini grande" aria-hidden="true">${foto}</span><div><b>${t(db.owner || 'Your name')}</b><small>${t(db.business)}</small></div></div>
        <label class="campo">Your name<input data-top="owner" value="${t(db.owner)}"></label></section>
      <section class="cfg-sec" id="cfg-cores"><h2>Color scheme</h2><p class="mini cfg-txt">The color applies across the app: buttons, the day clock and the bottom bar.</p>
        <div class="temas" role="group" aria-label="App color">${TEMAS.map(([k, n, a, b]) => `<button type="button" data-cor-tema="${k}" aria-pressed="${themeNow()[0] === k}" style="--a:${a};--b:${b}"><i aria-hidden="true"></i>${n}</button>`).join('')}</div></section>
      <section class="cfg-sec" id="cfg-marca"><h2>Your brand in the app</h2><p class="mini cfg-txt">Your photo or logo and your business name appear at the top of the app.</p>
        <div class="cartao marca"><span class="ini grande" aria-hidden="true">${foto}</span><div class="marca-bts"><label class="bt pq cheio" for="foto-in">${db.photo ? 'Change photo or logo' : 'Add photo or logo'}</label><input type="file" id="foto-in" accept="image/*" class="sr">${db.photo ? '<button type="button" class="bt pq" data-acao="tira-foto">Remove photo</button>' : ''}</div></div>
        <label class="campo">Business name<input data-top="business" value="${t(db.business)}"></label><label class="campo">What you do<input data-top="field" value="${t(db.field)}"></label></section>
      <section class="cfg-sec" id="cfg-guia"><h2>Guide: how to use Jano</h2><p class="mini cfg-txt">A short walkthrough of each screen. It also opens any time from the <b>?</b> button at the top.</p>
        <div class="cfg-como">${COMO_ORDEM.map((k) => `<button type="button" class="bt pq" data-como="${k}">${COMO[k][0]}</button>`).join('')}</div></section>
      <section class="cfg-sec" id="cfg-regiao"><h2>Region and format</h2><p class="mini" style="margin-top:-6px">Dates, times and money follow these choices. Nothing is converted: amounts are shown in the currency you pick.</p>
        <label class="campo">Language and region (date format)<select data-set="locale">${sel('l', C.LOCALES, S().locale)}</select></label>
        <label class="campo">Currency<select data-set="currency">${sel('c', C.CURRENCIES.map(([c, n]) => [c, `${c} - ${n}`]), S().currency)}</select></label>
        <label class="campo">Clock<select data-set="clock">${sel('k', [['auto', 'Follow my region'], ['12', '12-hour (2:30 PM)'], ['24', '24-hour (14:30)']], S().clock)}</select></label>
        <label class="campo">Week starts on<select data-set="weekStart">${sel('w', dow.map((n, i) => [i, n]), S().weekStart)}</select></label>
        <label class="campo">Default country calling code<input data-set="dialCode" value="${t(S().dialCode)}" placeholder="+1" inputmode="tel"><small class="mini">Used when you type a client's number without a +. Full international numbers (+44 20 7946 0000) always work.</small></label>
        <p class="mini">Preview: ${t(dateFull(today()))} · ${t(timeStr(14 * 60 + 30))} · ${t(money(1234.5))}</p></section>
      <section class="cfg-sec" id="cfg-negocio"><h2>Business type</h2><p class="mini" style="margin-top:-6px">Loads a matching set of services. You can rename them and change times and prices below.</p><div class="chips">${Object.entries(C.MODELS).map(([k, m]) => `<button type="button" data-tipo="${k}" aria-pressed="${(db.type || 'general') === k}">${m.name}</button>`).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:end"><label class="campo">Day starts at (hour)<input data-set="open" type="number" min="0" max="22" value="${S().open}"></label><label class="campo">Day ends at (hour)<input data-set="close" type="number" min="1" max="24" value="${S().close}"></label><label class="campo" style="grid-column:1/-1">Suggested times every<select data-set="step">${[10, 15, 20, 30, 60].map((m) => `<option value="${m}" ${(S().step || 30) === m ? 'selected' : ''}>${m} minutes</option>`).join('')}</select></label></div></section>
      <h2 id="pagamento">Deposits and payments</h2><p class="mini" style="margin-top:-6px">Jano does not process payments. Paste your own payment link (PayPal, Stripe, Wise, a bank page...) and Jano adds it to your messages.</p>
      <label class="campo">Your payment link (optional)<input data-set="payLink" type="url" value="${t(S().payLink)}" placeholder="https://paypal.me/yourname"></label>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><label class="campo">Deposit (%)<input data-set="depositPct" type="number" min="0" max="100" value="${S().depositPct}"></label><label class="campo">Suggest a deposit above (${t(C.currencySymbol())})<input data-set="depositAbove" type="number" min="0" value="${S().depositAbove}"></label></div>
      <p class="mini" style="margin-top:6px">Clients who pay at month end: ${db.clients.filter(isMonthly).length} of ${db.clients.length}.</p>
      <label class="campo">New clients pay<select id="pag-padrao"><option value="visit" ${S().payDefault === 'month' ? '' : 'selected'}>At the visit</option><option value="month" ${S().payDefault === 'month' ? 'selected' : ''}>At month end</option></select></label>
      <button type="button" class="bt largo" data-acao="todos-mes">Set all clients to pay at month end</button>
      <h2 id="cfg-servicos" class="cfg-sec">Services</h2><div class="cartao">${db.services.map((s, i) => `<div class="serv-ed"><span class="h" style="color:${s.color}">●</span><input data-sv="${i}.name" value="${t(s.name)}" aria-label="Service name"><label>min<input data-sv="${i}.min" type="number" min="5" step="5" value="${s.min}"></label><label>${t(C.currencySymbol())}<input data-sv="${i}.price" type="number" min="0" step="0.01" value="${s.price}"></label></div>`).join('')}</div><button type="button" class="bt largo" data-acao="add-serv">+ Add service</button>
      <div class="cfg-sec" id="cfg-msgs">${secMsgs()}</div>
      <section class="cfg-sec" id="cfg-dados"><h2>Your data</h2><p class="mini" style="margin-top:-6px">Everything is stored in this browser on this device. Download a copy often, and any time you want to move to another device. You own your data.</p>
        <div class="cartao"><b>Download</b><div class="linha" style="margin:8px 0 0"><button type="button" class="bt pq cheio" data-acao="export-json">Export everything (JSON)</button><button type="button" class="bt pq" data-acao="export-clients">Clients (CSV)</button><button type="button" class="bt pq" data-acao="export-appts">Appointments (CSV)</button></div></div>
        <div class="cartao"><b>Restore from a JSON export</b><p class="mini" style="margin:2px 0 8px">Replaces everything in the app with the contents of the file.</p><button type="button" class="bt pq" data-acao="import-json">Import JSON file</button></div>
        <div class="cartao"><b>Start over</b><div class="linha" style="margin:8px 0 0"><button type="button" class="bt pq" data-acao="load-sample">Load sample data</button><button type="button" class="bt pq" data-acao="erase-all" style="color:var(--verm)">Erase all data</button></div></div>
        <h2>Install the app</h2><p class="mini" style="margin-top:-6px">Add Jano to your home screen. It opens full screen and works offline.</p><button type="button" class="bt largo" data-acao="instalar">Install the app</button></section>
      <section class="cfg-sec" id="cfg-licenca"><h2>License</h2><p class="mini" style="margin-top:-6px">Enter the code you received with your purchase.</p>
        <form id="lic-form"><label class="campo">License code<input id="lic-code" autocomplete="off" placeholder="XXXX-XXXX-XXXX"></label><button class="bt largo">Activate</button></form></section>
      <div style="height:110px" aria-hidden="true"></div>`;
  },
};

// ------------------------------------------------------------------ now card, birthdays and notices
const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {
  zap: ic('<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>'), ampulheta: ic('<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>'),
  tel: ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'), lapis: ic('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  bolo: ic('<path d="M4 21h16v-8H4zM4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0M12 9v4M12 5c.8.8.8 2 0 2.6-.8-.6-.8-1.8 0-2.6"/>'), agenda: ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
};
function nowInfo() { const hA = nowMin(), l = doDia(today()).filter((a) => a.status === 'booked' || a.status === 'confirmed'); return { hA, em: l.find((a) => a.start <= hA && endOf(a) > hA) || null, prox: l.find((a) => a.start > hA) || null }; }
const RAIO = 30, VOLTA = 2 * Math.PI * RAIO;
function countdown(min) { const tot = Math.max(0, Math.round(min * 60)), h = Math.floor(tot / 3600), m = Math.floor((tot % 3600) / 60), x = tot % 60; return h ? `${h}:${pad(m)}<i>:${pad(x)}</i>` : `${pad(m)}<i>:${pad(x)}</i>`; }
function cartaoAgora() {
  const { hA, em, prox } = nowInfo(); if (!em && !prox) return '';
  const linhaProx = prox ? `<a class="agora-prox" href="#dia" data-ag="${prox.id}">${ICO.ampulheta}<span>Next in <b data-regressiva="${prox.start}">${countdown(prox.start - hA)}</b></span><small>${t(first(cli(prox.client).name))} · ${timeStr(prox.start)}</small></a>` : '';
  if (!em) return `<section class="agora so-prox" aria-label="Next appointment">${linhaProx}</section>`;
  const c = cli(em.client), s = svc(em.svc), d = endOf(em) - em.start, prog = Math.min(1, Math.max(0, (hA - em.start) / d)), left = Math.max(0, Math.ceil(endOf(em) - hA));
  return `<section class="agora" aria-label="Appointment in progress"><p class="agora-fita">Now</p>
    <div class="agora-corpo"><div><small>In session</small><b>${t(c.name)}</b><span><i style="background:${s.color}"></i>${t(s.name)} · until ${timeStr(endOf(em))}</span></div>
    <div class="agora-anel" role="img" aria-label="${left} minutes left"><svg viewBox="0 0 80 80"><circle class="an-fundo" cx="40" cy="40" r="${RAIO}"/><circle class="an-prog" data-anel="${em.start}|${endOf(em)}" cx="40" cy="40" r="${RAIO}" stroke-dasharray="${VOLTA.toFixed(1)}" stroke-dashoffset="${(VOLTA * (1 - prog)).toFixed(1)}"/></svg><span><small>left</small><b data-falta="${endOf(em)}">${left}</b><small>min</small></span></div></div>
    <div class="agora-bts"><button type="button" class="bt pq cheio" data-ag="${em.id}">Mark done</button></div>${linhaProx}</section>`;
}
let estadoAgora = '';
setInterval(() => {
  if (document.hidden) return;
  const { hA, em, prox } = nowInfo(), novo = `${em?.id || ''}|${prox?.id || ''}`;
  if ((location.hash.slice(1) || 'dia') === 'dia' && dia === today() && estadoAgora && novo !== estadoAgora && !document.querySelector('.veu') && !document.activeElement?.matches?.('input, textarea, select')) { estadoAgora = novo; mostra(); return; }
  estadoAgora = novo;
  document.querySelectorAll('[data-regressiva]').forEach((b) => { b.innerHTML = countdown(Number(b.dataset.regressiva) - hA); const i = b.querySelector('i'); if (i && !calmo()) i.classList.add('tic'); });
  document.querySelectorAll('[data-falta]').forEach((b) => { b.textContent = Math.max(0, Math.ceil(Number(b.dataset.falta) - hA)); });
  document.querySelectorAll('[data-anel]').forEach((c) => { const [i, f] = c.dataset.anel.split('|').map(Number), p = Math.min(1, Math.max(0, (hA - i) / (f - i))); c.setAttribute('stroke-dashoffset', (VOLTA * (1 - p)).toFixed(1)); });
}, 1000);
// birthdays are stored as "MM-DD" (no year)
function untilBirthday(c) { const [m, d] = String(c.birthday || '').split('-').map(Number); if (!d || !m) return 999; const h = new Date(); h.setHours(0, 0, 0, 0); let a = new Date(h.getFullYear(), m - 1, d); if (a < h) a = new Date(h.getFullYear() + 1, m - 1, d); return Math.round((a - h) / 864e5); }
const birthdayToday = (c) => !!c.birthday && untilBirthday(c) === 0;
const birthdayText = (c) => { const [m, d] = String(c.birthday || '').split('-').map(Number); return C.isIso(`2000-${c.birthday}`) ? new Intl.DateTimeFormat(S().locale, { month: 'long', day: 'numeric' }).format(new Date(2000, m - 1, d)) : ''; };
function birthdaySummary() { const n = db.clients.filter((c) => c.birthday && untilBirthday(c) <= 30).length; return n ? `${n} in the next 30 days` : 'send wishes on the right day'; }
function todayNotices() {
  const nv = db.clients.filter(birthdayToday), amanha = doDia(addDays(today(), 1)).filter((a) => a.status === 'booked'), tarde = new Date().getHours() >= 12;
  return `${nv.length ? `<a class="aviso-linha" href="#birthdays">${ICO.bolo}<span><b>${nv.length === 1 ? `${t(first(nv[0].name))} has a birthday today` : `${nv.length} birthdays today`}</b><small>Send your wishes</small></span><i>›</i></a>` : ''}${tarde && amanha.length ? `<a class="aviso-linha" href="#reminders">${ICO.zap}<span><b>${plural(amanha.length, 'client', 'clients')} to remind for tomorrow</b><small>One tap each</small></span><i>›</i></a>` : ''}`;
}
function selado(txt) {
  if (calmo()) return;
  const d = document.createElement('div'); d.className = 'selado'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = `<svg viewBox="0 0 80 80"><circle class="sl-anel" cx="40" cy="40" r="30"/><path class="sl-ok" d="M27 41l9 9 17-19"/></svg><b>${t(txt)}</b>`;
  document.body.append(d); setTimeout(() => d.remove(), 950);
}
// client profile: the two faces of Jano (what they did and what is coming)
function abreFicha(id) {
  const c = db.clients.find((x) => x.id === id); if (!c) return;
  const ja = db.appts.filter((a) => a.client === c.id && a.date <= today() && (a.status === 'done' || a.status === 'noshow')).sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);
  const vai = db.appts.filter((a) => a.client === c.id && a.date >= today() && (a.status === 'booked' || a.status === 'confirmed')).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const feitos = ja.filter((a) => a.status === 'done'), gasto = feitos.reduce((s, a) => s + price(a), 0);
  folha(`<div class="ficha-topo"><h2>${t(c.name)}</h2><div class="ficha-ic">${c.phone ? `<a class="bt pq ic-bt" target="_blank" rel="noopener" href="${waLink(c.phone, `Hi ${first(c.name)}!`)}" aria-label="WhatsApp">${ICO.zap}</a><a class="bt pq ic-bt" href="tel:${t(c.phone)}" aria-label="Call">${ICO.tel}</a>` : ''}<button type="button" class="bt pq ic-bt" data-edita-cli="${c.id}" data-fecha aria-label="Edit">${ICO.lapis}</button></div></div>
    <p class="sub">${plural(feitos.length, 'visit', 'visits')} · ${money(gasto)}${c.noShows ? ` · ${plural(c.noShows, 'no-show', 'no-shows')}` : ''}${c.note ? ` · ${t(c.note)}` : ''}${c.phone ? ` · ${t(c.phone)}` : ''}</p>
    <div class="faces"><section class="face ja"><h3>Past visits</h3>${ja.slice(0, 4).map((a) => `<p><b>${t(dateNum(a.date))}</b><small>${t(svc(a.svc).name)} · ${a.status === 'noshow' ? 'no-show' : money(price(a))}</small></p>`).join('') || '<p class="mini">No visits yet.</p>'}</section>
    <span class="faces-moeda" aria-hidden="true"><img src="img/jano-simbolo-96.webp" alt="" width="44" height="44"></span>
    <section class="face vai"><h3>Upcoming</h3>${vai.slice(0, 4).map((a) => `<p><b>${t(dateNum(a.date))} · ${timeStr(a.start)}</b><small>${t(svc(a.svc).name)}</small></p>`).join('') || '<p class="mini">Nothing booked.</p>'}</section></div>
    ${c.birthday ? `<p class="ficha-niver">${ICO.bolo}Birthday: <b>${t(birthdayText(c))}</b>${birthdayToday(c) ? ' · <b>today</b>' : ''}</p>` : ''}
    <div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="bt cheio largo" data-marca-cli="${c.id}" data-fecha>${ICO.agenda}Book a new appointment</button><button type="button" class="bt largo" data-fecha style="border-style:dashed">Close</button></div>`);
}
function slotsText(sv) {
  const days = [0, 1, 2, 3].map((o) => addDays(today(), o)), nm = nowMin();
  const lines = days.map((d) => { const l = freeSlots(d, sv.min).filter((h) => d !== today() || h > nm), pick = l.filter((_, i) => i % Math.max(1, Math.round(60 / (S().step || 30))) === 0).slice(0, 6); return pick.length ? `${dayWordShort(d)}: ${pick.map(timeStr).join(', ')}` : ''; }).filter(Boolean);
  return lines.length ? `Hi! Here are my open times for ${sv.name.toLowerCase()} (${dur(sv.min)}, ${money(sv.price)}):\n\n${lines.join('\n')}\n\nReply with the time you would like and I will book it. ${db.business}` : `Hi! I am fully booked for the next few days. Reply and I will add you to my waitlist. ${db.business}`;
}

// ------------------------------------------------------------------ reports
function noPeriodo(filtro) {
  const lista = db.appts.filter((a) => a.status !== 'cancelled' && filtro(a)).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const feitos = lista.filter((a) => a.status === 'done'), faltas = lista.filter((a) => a.status === 'noshow'), abertos = lista.filter((a) => a.status === 'booked' || a.status === 'confirmed');
  const rec = feitos.reduce((s, a) => s + sumPaid(a), 0);
  const agrupa = (chave) => { const m = new Map(); feitos.forEach((a) => { const k = chave(a), x = m.get(k) || [k, 0, 0]; x[1]++; x[2] += sumPaid(a); m.set(k, x); }); return [...m.values()].sort((a, b) => b[2] - a[2]); };
  return { lista, feitos, faltas, abertos, rec, prev: abertos.reduce((s, a) => s + price(a) - depPaid(a), 0), perdido: faltas.reduce((s, a) => s + price(a), 0), ticket: feitos.length ? rec / feitos.length : 0, porServ: agrupa((a) => a.svc), porCli: agrupa((a) => a.client), formas: agrupa((a) => a.method || 'Not recorded').map(([f, , v]) => [f, v]) };
}
function barras(l, rotulo) { const max = Math.max(1, ...l.map((x) => x[1])); return `<div class="barras" role="img" aria-label="Bar chart">${l.map(([n, v], i) => `<span title="${t(String(n))}: ${money(v)}"><i style="height:${Math.max(2, (v / max) * 100)}%"></i><small>${rotulo(i) ? n : ''}</small></span>`).join('')}</div>`; }
const resumoFimMes = (l) => { const v = r2(l.feitos.filter((a) => a.month).reduce((s, a) => s + Math.max(0, price(a) - depPaid(a) - (Number(a.paid) || 0)), 0)); return v > 0 ? `<p class="cartao mini" style="margin-top:10px">Another ${money(v)} from finished visits is waiting for month-end payment. <a href="#monthend">See Month end</a></p>` : ''; };
const topClients = (l) => (l.porCli.length ? `<h2>Most frequent clients</h2><div class="cartao">${l.porCli.slice(0, 5).map(([c, n, v]) => `<div class="hora" style="cursor:default"><span class="h">${n}×</span><span>${t(cli(c).name)}</span><span>${money(v)}</span></div>`).join('')}</div>` : '');
function aviso() {
  if (rasc.start === null) return '';
  const s = svc(rasc.svc), ch = busy(rasc.date, rasc.start, s.min, rasc.remarca);
  if (rasc.start < S().open * 60 || rasc.start + s.min > S().close * 60) return `<span style="color:var(--verm)">Outside your working hours (${timeStr(S().open * 60)} to ${timeStr(S().close * 60)}). You can still book it.</span>`;
  return ch ? `<span style="color:var(--verm)">Overlaps ${t(first(cli(ch.client).name))}'s appointment (${timeStr(ch.start)} to ${timeStr(endOf(ch))}). You can still book it if it is a squeeze-in.</span>` : `Ends at ${timeStr(rasc.start + s.min)}.`;
}
const rotuloMarcar = () => (rasc.start === null ? 'Choose a time to book' : `${rasc.remarca ? 'Reschedule to' : 'Book'} ${dayWord(rasc.date)} at ${timeStr(rasc.start)}`);

const COMO = {
  dia: ['Today', ['The clock shows your day: each arc is an appointment.', 'Tap an appointment to confirm, collect payment, reschedule or mark a no-show.', 'The days at the top (or "Go to another date") change the day.']],
  novo: ['New appointment', ['Pick the service, the day and a free time (or type your own).', 'Add the client and, if you like, their phone for WhatsApp.', '"Book" saves it and opens the confirmation message.']],
  clientes: ['Clients', ['Clients past their usual return time are listed first.', 'Tap a client to see their profile and book again.']],
  share: ['Share', ['Copy your open times and paste them into any chat.', 'Log requests you receive and accept them with one tap.']],
  monthend: ['Month end', ['For clients who pay monthly: see what is still due.', '"Send bill" opens WhatsApp; "Record payment" closes the balance.']],
  resumo: ['Summary', ['The day, the month and the year: what came in and what is due.', 'See how clients paid.']],
  caixa: ['Cash', ['What came in over the last 7 days and what no-shows cost.']],
  config: ['Settings', ['Profile, region, currency, hours, services, messages and your data.', 'Use the shortcuts at the top to jump to a section.']],
};
const COMO_ORDEM = ['dia', 'novo', 'clientes', 'share', 'monthend', 'resumo', 'caixa', 'config'];
function comoUsar(k) {
  const c = COMO[k] || COMO.dia;
  folha(`<h2>How to use: ${t(c[0])}</h2><ol class="como-lista">${c[1].map((x) => `<li>${t(x)}</li>`).join('')}</ol><div class="linha"><button type="button" class="bt cheio" data-fecha>Got it</button><a class="bt" href="#settings" data-fecha>All screens</a></div>`);
}
const rotaAtual = () => ROTA[location.hash.slice(1)] || 'dia';
// URL hash names are in English; internal screen names stay short
const ROTA = { today: 'dia', clients: 'clientes', new: 'novo', share: 'share', more: 'mais', monthend: 'monthend', reminders: 'lembretes', birthdays: 'aniversarios', waitlist: 'espera', cash: 'caixa', summary: 'resumo', settings: 'config', dia: 'dia' };
const HASH = { dia: 'today', clientes: 'clients', novo: 'new', share: 'share', mais: 'more', monthend: 'monthend', lembretes: 'reminders', aniversarios: 'birthdays', espera: 'waitlist', caixa: 'cash', resumo: 'summary', config: 'settings' };
const route = () => ROTA[location.hash.slice(1)] || 'dia';
const go = (r) => { location.hash = `#${HASH[r] || r}`; };

// ------------------------------------------------------------------ navigation
function mostra() {
  const r = route(), tela = $('#tela');
  tela.innerHTML = (T[r] || T.dia)();
  const aba = { dia: 'dia', clientes: 'clientes', novo: 'novo', share: 'share', mais: 'mais', espera: 'dia' }[r] ?? 'mais';
  document.querySelectorAll('.pilula a').forEach((l) => { if (l.dataset.aba === aba) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current'); });
  applyTheme(); $('#nome-studio').textContent = db.business; $('#nome-pro').textContent = `${db.owner}${db.owner ? ' · ' : ''}${db.field}`; const ini = $('#iniciais'); if (db.photo) { ini.innerHTML = `<img src="${t(db.photo)}" alt="">`; ini.classList.add('com-foto'); } else { ini.textContent = initials(db.owner || db.business); ini.classList.remove('com-foto'); }
  document.title = `${{ dia: 'Today', resumo: 'Summary', novo: rasc.remarca ? 'Reschedule' : 'New appointment', clientes: 'Clients', monthend: 'Month end', share: 'Share', aniversarios: 'Birthdays', lembretes: 'Reminders', espera: 'Waitlist', caixa: 'Cash', mais: 'More', config: 'Settings' }[r] || 'Today'} · ${db.business || 'Jano'}`;
}
const ORDEM = { dia: 0, clientes: 1, novo: 2, share: 3, mais: 4 };
let rotaAntes = route();
addEventListener('hashchange', () => {
  const r = route(), o1 = ORDEM[rotaAntes] ?? 5, o2 = ORDEM[r] ?? 5, tela = $('#tela');
  tela.dataset.dir = o2 < o1 ? 'tras' : 'frente'; rotaAntes = r;
  mostra(); tela.classList.remove('anima'); void tela.offsetWidth; tela.classList.add('anima');
  tela.focus({ preventScroll: true }); scrollTo(0, 0);
});

// ------------------------------------------------------------------ repeating appointments
const diaSem = (iso) => parse(iso).getDay();
const startOfWeek = (iso) => addDays(iso, -((diaSem(iso) - Number(S().weekStart) + 7) % 7));
function repControles(d0, r, comNao) {
  const dias = r.dias && r.dias.length ? r.dias : [diaSem(d0)];
  return `<div class="rep-box" id="rep-box">
      <label class="campo">Repeat this appointment<select id="rep-n">${[...(comNao ? [[0, 'Does not repeat']] : []), [7, 'Every week'], [14, 'Every 2 weeks']].map(([v, n]) => `<option value="${v}" ${v === r.freq ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="rep-mais" ${r.freq ? '' : 'hidden'}>
        <p class="campo" style="margin:0 0 6px">On which days <small class="mini">(tap to pick more than one)</small></p>
        <div class="chips rep-dias">${weekOrder().map((v) => `<button type="button" data-rdia="${v}" aria-pressed="${dias.includes(v)}">${C.weekdayName(v)}</button>`).join('')}</div>
        <div class="linha" style="gap:8px;align-items:end"><label class="campo" style="flex:1">For how long<input id="rep-qn" type="number" inputmode="numeric" min="1" max="104" value="${r.n || 3}"></label>
        <label class="campo" style="flex:1"><span class="sr">Unit</span><select id="rep-qu"><option value="sem" ${r.u === 'sem' ? 'selected' : ''}>weeks</option><option value="mes" ${r.u !== 'sem' ? 'selected' : ''}>months</option></select></label></div>
      </div></div>`;
}
function lerRep(raiz, d0) {
  const q = (sel) => raiz.querySelector(sel); if (!q('#rep-n')) return null;
  const dias = [...raiz.querySelectorAll('[data-rdia][aria-pressed="true"]')].map((b) => Number(b.dataset.rdia)), n = Math.min(104, Math.max(1, Math.round(Number(q('#rep-qn')?.value) || 3)));
  return { freq: Number(q('#rep-n').value), dias: dias.length ? dias : [diaSem(d0)], n, u: q('#rep-qu')?.value === 'sem' ? 'sem' : 'mes' };
}
function repetir(a, r) {
  a.series = a.series || uid();
  const s = svc(a.svc), total = r.u === 'sem' ? r.n * 7 : Math.round(r.n * 30.44), seg0 = startOfWeek(a.date), cada = r.freq / 7;
  let n = 0, choques = 0, ult = a.date;
  for (let o = 1; o < total; o++) {
    const d = addDays(a.date, o);
    if (!r.dias.includes(diaSem(d)) || Math.floor(diff(d, seg0) / 7) % cada) continue;
    if (db.appts.some((x) => x.series === a.series && x.date === d && x.status !== 'cancelled')) continue;
    if (busy(d, a.start, s.min)) choques++;
    db.appts.push({ id: uid(), date: d, start: a.start, client: a.client, svc: a.svc, status: 'booked', paid: 0, rate: a.rate ?? null, deposit: null, series: a.series }); n++; ult = d;
  }
  return { n, choques, ate: ult };
}
const textoRep = (r) => `${r.freq === 14 ? 'every 2 weeks' : 'every week'} (${weekOrder().filter((v) => r.dias.includes(v)).map((v) => C.weekdayName(v)).join(', ')})`;

// ------------------------------------------------------------------ appointment sheet
function abreHorario(id) {
  const a = db.appts.find((x) => x.id === id); if (!a) return;
  const c = cli(a.client), s = svc(a.svc), v = price(a), open = a.status !== 'done' && a.status !== 'noshow';
  folha(`<h2>${timeStr(a.start)} · ${t(c.name)}</h2><p class="sub">${t(s.name)} · ${s.min} min · ${money(v)}${a.rate != null ? ' (agreed)' : ''} · ${t(dayWord(a.date))}</p>${a.deposit ? `<p class="cartao" style="padding:8px 12px">Deposit of ${money(a.deposit.amount)}: <b>${a.deposit.paid ? 'paid' : 'waiting for payment'}</b>${a.deposit.paid ? '' : ' <button type="button" class="bt pq" data-sinal-ok>Received</button>'}</p>` : ''}${a.month && a.status === 'done' ? `<p class="cartao" style="padding:8px 12px">On the month-end account (${t(monthOnly(monthIdx(a.date)))}): ${a.paid + depPaid(a) >= v ? 'paid' : 'waiting for payment'}. <a href="#monthend" data-fm="${monthIdx(a.date)}" data-fecha>See Month end</a></p>` : ''}
    <div style="display:grid;gap:8px">${open ? `${c.phone ? '' : '<p class="mini" style="margin:0">No phone saved: edit the client in Clients to confirm from here.</p>'}<a class="bt rose largo" ${c.phone ? '' : 'hidden'} target="_blank" rel="noopener" href="${waLink(c.phone, fillMsg('confirm', { name: first(c.name), service: s.name.toLowerCase(), day: dayWord(a.date), time: timeStr(a.start), deposit: depNote(a) }))}" data-confirmou>Confirm on WhatsApp</a>
    ${isMonthly(c) ? `<button type="button" class="bt cheio largo" data-conta-mes>Done: add to ${t(monthOnly(monthIdx(a.date)))} account (${money(v - depPaid(a))})</button><button type="button" class="bt largo" data-receber>Paid today: collect now</button>` : `<button type="button" class="bt cheio largo" data-receber>Done: collect ${money(v - depPaid(a))}</button>`}<div class="linha" style="margin:0"><button type="button" class="bt pq" data-remarcar>Reschedule</button><button type="button" class="bt pq" data-faltou>No-show</button><button type="button" class="bt pq" data-desmarcar>Cancel</button></div>${a.series ? '<button type="button" class="bt largo" data-desmarcar-serie>Cancel this and all following</button>' : ''}` : ''}${a.series || !open ? '' : '<button type="button" class="bt largo" data-repetir>Repeat every week</button>'}${!open ? '<button type="button" class="bt largo" data-reabrir>Reopen this appointment</button>' : ''}<button type="button" class="bt largo" data-fecha style="border-style:dashed">Close</button></div>`, (f, fecha) => {
    const ok = (fn, m) => () => { fn(); grava(); fecha(); mostra(); if (m) toast(m); };
    f.querySelector('[data-sinal-ok]')?.addEventListener('click', ok(() => { a.deposit.paid = true; }, 'Deposit received. Slot secured.'));
    f.querySelector('[data-confirmou]')?.addEventListener('click', () => { if (a.status === 'booked') a.status = 'confirmed'; grava(); setTimeout(() => { fecha(); mostra(); }, 200); });
    f.querySelector('[data-conta-mes]')?.addEventListener('click', ok(() => { a.status = 'done'; a.month = true; a.paid = 0; a.method = null; c.last = a.date; c.svc = a.svc; realoca(c.id, monthIdx(a.date)); }, `${money(v - depPaid(a))} added to ${first(c.name)}'s ${monthOnly(monthIdx(a.date))} account. Next return in ${s.ret} days.`));
    f.querySelector('[data-receber]')?.addEventListener('click', () => { f.innerHTML = `<h2>How did ${t(first(c.name))} pay?</h2><div style="display:grid;gap:8px">${METHODS.map((m) => `<button type="button" class="bt largo" data-forma="${m}">${m}</button>`).join('')}</div>`; f.querySelectorAll('[data-forma]').forEach((b) => b.addEventListener('click', ok(() => { a.status = 'done'; a.method = b.dataset.forma; a.paid = v - depPaid(a); c.last = a.date; c.svc = a.svc; delete a.month; }, `${money(v)} received. Next return in ${s.ret} days.`))); });
    f.querySelector('[data-remarcar]')?.addEventListener('click', () => { rasc = { ...RASC(), svc: a.svc, client: c.name, phone: c.phone || '', date: a.date < today() ? today() : a.date, rate: a.rate ?? '', deposit: !!a.deposit, remarca: a.id }; fecha(); go('novo'); });
    f.querySelector('[data-faltou]')?.addEventListener('click', ok(() => { a.status = 'noshow'; c.noShows = (c.noShows || 0) + 1; }, c.noShows >= 1 ? `${first(c.name)} has missed before: consider a deposit next time.` : 'No-show recorded.'));
    f.querySelector('[data-reabrir]')?.addEventListener('click', ok(() => { if (a.status === 'noshow') c.noShows = Math.max(0, (c.noShows || 1) - 1); a.status = 'booked'; a.paid = 0; a.method = null; delete a.month; }, 'Appointment reopened.'));
    f.querySelector('[data-desmarcar-serie]')?.addEventListener('click', ok(() => { db.appts.forEach((x) => { if (x.series === a.series && x.date >= a.date && (x.status === 'booked' || x.status === 'confirmed')) x.status = 'cancelled'; }); }, 'Recurring appointment cancelled from this day on.'));
    f.querySelector('[data-repetir]')?.addEventListener('click', () => {
      f.innerHTML = `<h2>Repeat ${t(first(c.name))} at ${timeStr(a.start)}</h2><p class="sub">Choose the weekdays and for how long. The first one is ${t(dayWord(a.date))}.</p>${repControles(a.date, { freq: 7, dias: [diaSem(a.date)], n: 3, u: 'mes' }, false)}<div style="display:grid;gap:8px;margin-top:10px"><button type="button" class="bt cheio largo" data-rep-ok>Repeat</button><button type="button" class="bt largo" data-volta style="border-style:dashed">Cancel</button></div>`;
      f.querySelector('[data-rep-ok]').addEventListener('click', () => { const rr = lerRep(f, a.date), r = repetir(a, rr); grava(); fecha(); mostra(); toast(`${plural(r.n, 'appointment', 'appointments')} added ${textoRep(rr)} until ${dateMed(r.ate)}${r.choques ? ` (${r.choques} overlap another appointment)` : ''}.`); });
      f.querySelector('[data-volta]').addEventListener('click', fecha);
    });
    f.querySelector('[data-desmarcar]')?.addEventListener('click', ok(() => { a.status = 'cancelled'; }, db.waitlist.length ? `Slot is free. ${plural(db.waitlist.length, 'client', 'clients')} on the waitlist: offer it from More, Waitlist.` : 'Appointment cancelled.'));
  });
}
// record what a client paid toward the month (all or part), with date and method
function pagarFm(cid, n) {
  const x = contaMes(n).l.find((y) => y.cli === cid); if (!x) return; const pn = t(first(cli(cid).name));
  folha(`<h2>Payment from ${pn}</h2><p class="sub">${t(cap(monthName(n)))}: total ${money(x.total)}${x.pago ? `, already paid ${money(x.pago)}` : ''}. ${money(x.falta)} still due.</p>
    <form><label class="campo">Amount received<input name="v" type="number" inputmode="decimal" min="0.01" step="0.01" value="${x.falta.toFixed(2)}" required></label>
    <p class="mini" style="margin:-6px 0 10px">Paid only part of it? Enter the amount that came in: the rest stays due.</p>
    <label class="campo">Payment date<input name="d" type="date" value="${today()}" required></label>
    <p class="campo" style="margin:0 0 6px">Method</p><div class="chips" role="group" aria-label="Payment method">${METHODS.map((m, i) => `<button type="button" data-fpg="${m}" aria-pressed="${i === 0}">${m}</button>`).join('')}</div>
    <button class="bt cheio largo">Record payment</button></form>`, (f, fecha) => {
    f.querySelectorAll('[data-fpg]').forEach((b) => b.addEventListener('click', () => f.querySelectorAll('[data-fpg]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)))));
    f.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault(); const fd = new FormData(e.target), v = r2(String(fd.get('v') || '').replace(',', '.')), d = String(fd.get('d') || '');
      if (!(v > 0)) { toast('Enter the amount that was paid.'); return; }
      const method = f.querySelector('[data-fpg][aria-pressed="true"]')?.dataset.fpg || 'Card';
      db.monthPays.push({ id: uid(), client: cid, month: monthKey(n), amount: v, date: C.isIso(d) ? d : today(), method });
      realoca(cid, n); grava(); fecha(); mostra();
      const r = contaMes(n).l.find((y) => y.cli === cid); toast(r && r.falta > 0 ? `${money(v)} received from ${first(cli(cid).name)}. ${money(r.falta)} still due.` : `${first(cli(cid).name)} has paid everything for ${monthOnly(n)}.`);
    });
  });
}
function cobrarFm(cid, n) {
  const x = contaMes(n).l.find((y) => y.cli === cid), c = cli(cid); if (!x || !c.phone) return; const pn = t(first(c.name)), txt = textoCobranca(x, n);
  folha(`<h2>Bill ${pn}</h2><p class="sub">Check the text and change it if you like. It opens ready to send in WhatsApp.</p>
    <label class="campo"><span class="sr">Billing message</span><textarea id="cob-txt" rows="9">${t(txt)}</textarea></label>
    <p class="mini" style="margin:-4px 0 12px">To change the text for every bill: More, Settings, WhatsApp messages, Month-end bill.</p>
    <div style="display:grid;gap:8px"><a class="bt rose largo" id="cob-ir" target="_blank" rel="noopener" href="${waLink(c.phone, txt)}">Open in WhatsApp</a><button type="button" class="bt largo" data-fecha style="border-style:dashed">Close</button></div>`, (f, fecha) => {
    const ta = f.querySelector('#cob-txt'), a = f.querySelector('#cob-ir');
    ta.addEventListener('input', () => { a.href = waLink(c.phone, ta.value); });
    a.addEventListener('click', () => setTimeout(fecha, 200));
  });
}
function clientForm(c) {
  const novo = !c, futuro = c ? db.appts.filter((a) => a.client === c.id && a.date >= today() && (a.status === 'booked' || a.status === 'confirmed')) : [];
  folha(`<h2>${novo ? 'Add client' : 'Edit client'}</h2><form><label class="campo">Name<input name="n" required autocomplete="off" value="${t(c?.name || '')}"></label><label class="campo">Phone (WhatsApp)<input name="t" type="tel" inputmode="tel" value="${t(c?.phone || '')}" placeholder="+1 415 555 0101"></label><label class="campo">Custom price per visit (optional)<input name="v" type="number" inputmode="decimal" min="0" step="0.01" value="${c?.rate ?? ''}" placeholder="Empty = service price"></label><label class="campo">Usual service<select name="s">${db.services.map((x) => `<option value="${x.id}" ${x.id === c?.svc ? 'selected' : ''}>${t(x.name)} · ${money(x.price)}</option>`).join('')}</select></label><label class="campo">Pays<select name="p"><option value="visit">At the visit</option><option value="month" ${(c ? isMonthly(c) : S().payDefault === 'month') ? 'selected' : ''}>At month end</option></select></label><label class="campo">Birthday (optional, year ignored)<input name="b" type="date" value="${c?.birthday ? `2000-${c.birthday}` : ''}"></label><label class="campo">Notes (optional)<input name="o" value="${t(c?.note || '')}" placeholder="e.g. prefers mornings"></label><button class="bt cheio largo">${novo ? 'Save client' : 'Save'}</button></form>${novo ? '' : `<button type="button" class="bt largo" data-apaga style="margin-top:8px;color:var(--verm)">${futuro.length ? `Delete (has ${plural(futuro.length, 'upcoming appointment', 'upcoming appointments')})` : 'Delete client'}</button>`}`, (f, fecha) => {
    f.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault(); const x = new FormData(e.target), name = String(x.get('n')).trim(); if (!name) return;
      if (db.clients.some((o) => o !== c && norm(o.name) === norm(name))) { toast('You already have a client with that name.'); return; }
      const phone = normPhone(x.get('t')); if (!validPhone(phone)) { toast('That phone number does not look right. Use the international format, like +44 20 7946 0000.'); return; }
      const v = String(x.get('v') || '').trim(), b = String(x.get('b') || '').slice(5);
      const data = { name, phone, rate: v === '' ? null : Number(v), svc: x.get('s'), note: String(x.get('o') || ''), payMode: x.get('p') === 'month' ? 'month' : 'visit', birthday: b };
      if (c) Object.assign(c, data); else db.clients.push({ id: uid(), last: null, noShows: 0, ...data });
      grava(); fecha(); mostra(); toast(novo ? `${first(name)} added.` : 'Client saved.');
    });
    f.querySelector('[data-apaga]')?.addEventListener('click', () => { if (!confirm(futuro.length ? `Delete ${c.name} and cancel ${futuro.length} upcoming appointment(s)?` : `Delete ${c.name}?`)) return; futuro.forEach((a) => { a.status = 'cancelled'; }); db.clients = db.clients.filter((o) => o !== c); grava(); fecha(); mostra(); toast('Client deleted.'); });
  });
}

// ------------------------------------------------------------------ CSV import of clients (name, phone)
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false; const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) { const ch = s[i]; if (q) { if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; } else if (ch === '"') q = true; else if (ch === ',' || ch === ';') { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch; }
  if (cell || row.length) { row.push(cell); rows.push(row); } return rows.filter((r) => r.some((x) => String(x).trim()));
}
function importClientsCSV(text) {
  const rows = parseCSV(text); if (rows.length < 1) throw new Error('The file is empty.');
  const head = rows[0].map((h) => norm(h)), ni = head.findIndex((h) => /name/.test(h)), pi = head.findIndex((h) => /phone|mobile|whatsapp|cell/.test(h)), has = ni >= 0;
  const body = has ? rows.slice(1) : rows; let n = 0, skip = 0;
  body.forEach((r) => { const name = String(r[has ? ni : 0] || '').trim(), phone = normPhone(r[has ? (pi >= 0 ? pi : 1) : 1] || ''); if (!name || db.clients.some((c) => norm(c.name) === norm(name)) || !validPhone(phone)) { skip++; return; } db.clients.push({ id: uid(), name, phone, last: null, svc: db.services[0]?.id, noShows: 0, rate: null, note: '', birthday: '', payMode: S().payDefault === 'month' ? 'month' : 'visit' }); n++; });
  grava(); return { n, skip };
}
function pickFile(accept, onText) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.className = 'sr'; inp.dataset.pick = '1'; document.body.append(inp);
  inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return; try { onText(await f.text()); } catch (e) { toast(e.message || 'Could not read that file.'); } });
  inp.click();
}

// ------------------------------------------------------------------ actions
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
const ACOES = {
  marcar: () => {
    const name = $('#cli-n').value.trim(); if (!name) { toast("Enter the client's name."); $('#cli-n').focus(); return; }
    const hd = $('#hr-livre').value.trim(); if (hd) { const h = readTime(hd); if (h === null) { toast('That time is not valid. Try 9:10 or 2:45 pm.'); $('#hr-livre').focus(); return; } rasc.start = h; }
    if (rasc.start === null) { toast('Choose or type a time.'); return; }
    const raw = $('#tel-n').value.trim(), phone = normPhone(raw); if (!validPhone(phone)) { toast('That phone number does not look right. Use the international format, like +44 20 7946 0000.'); $('#tel-n').focus(); return; }
    let c = db.clients.find((x) => norm(x.name) === norm(name)); if (!c) { c = { id: uid(), name, phone, last: null, svc: rasc.svc, noShows: 0, rate: null, note: '', birthday: '', payMode: S().payDefault === 'month' ? 'month' : 'visit' }; db.clients.push(c); } else if (phone) c.phone = phone;
    const vd = $('#valor-n').value, rate = vd !== '' ? Number(vd) : c.rate ?? null, velho = rasc.remarca && db.appts.find((a) => a.id === rasc.remarca), s = svc(rasc.svc);
    const deposit = velho?.deposit || ($('#sinal').checked ? { amount: Math.round((rate ?? s.price) * S().depositPct) / 100, paid: false } : null);
    if (velho) db.appts = db.appts.filter((a) => a !== velho);
    const novo = { id: uid(), date: rasc.date, start: rasc.start, client: c.id, svc: rasc.svc, status: 'booked', paid: 0, rate, deposit, ...(velho?.series ? { series: velho.series } : {}) };
    db.appts.push(novo);
    const rr = !velho && rasc.rep ? lerRep($('#rep-box'), rasc.date) : null, rep = rr ? repetir(novo, rr) : null;
    const txt = rep ? `Booked ${textoRep(rr)}: ${rep.n + 1} appointments until ${dateMed(rep.ate)}${rep.choques ? ` (${rep.choques} overlap another appointment; check the day)` : ''}.` : `${velho ? 'Rescheduled' : 'Booked'}: ${s.name.toLowerCase()} ${dayWord(rasc.date)} at ${timeStr(rasc.start)}${deposit && !velho ? `. ${money(deposit.amount)} deposit requested` : ''}.`;
    dia = rasc.date; rasc = { ...RASC(), svc: rasc.svc, date: rasc.date }; grava(); go('dia'); selado(velho ? 'Rescheduled' : 'Booked'); toast(txt);
    if (!velho && S().autoWhatsapp !== false && c.phone) window.open(waLink(c.phone, fillMsg('booked', { name: first(c.name), service: s.name.toLowerCase(), day: dayWord(novo.date), time: timeStr(novo.start) })), '_blank', 'noopener');
  },
  'clear-sample': () => { if (!confirm('Clear the sample clients and appointments and start with your own data? Your settings are kept.')) return; C.setDb(C.blankData()); db = C.getDb(); dia = today(); rasc = RASC(); mostra(); toast('Sample data cleared. Add your first client!'); },
  'load-sample': () => { if (!confirm('Replace everything in the app with sample data? Download an export first if you want to keep your data.')) return; const s = { ...C.sampleData(), settings: db.settings }; C.setDb(s); db = C.getDb(); dia = today(); mostra(); toast('Sample data loaded.'); },
  'erase-all': () => { if (!confirm('Erase ALL clients, appointments and payments from this browser? This cannot be undone. Tip: download an export first.')) return; C.setDb(C.blankData()); db = C.getDb(); dia = today(); rasc = RASC(); mostra(); toast('All data erased.'); },
  'export-json': () => { C.download(`jano-backup-${today()}.json`, C.exportJSON(), 'application/json'); toast('Backup downloaded (JSON).'); },
  'export-clients': () => { C.download(`jano-clients-${today()}.csv`, C.clientsCSV(), 'text/csv;charset=utf-8'); toast('Clients downloaded (CSV).'); },
  'export-appts': () => { C.download(`jano-appointments-${today()}.csv`, C.apptsCSV(), 'text/csv;charset=utf-8'); toast('Appointments downloaded (CSV).'); },
  'import-json': () => pickFile('application/json,.json', (txt) => { if (!confirm('Replace everything in the app with the contents of this file?')) return; C.importJSON(txt); db = C.getDb(); dia = today(); mostra(); toast('Data imported.'); }),
  'import-csv': () => pickFile('.csv,text/csv', (txt) => { const r = importClientsCSV(txt); mostra(); toast(`${plural(r.n, 'client', 'clients')} imported${r.skip ? `, ${r.skip} skipped (duplicates or invalid numbers)` : ''}.`); }),
  'todos-mes': () => { const n = db.clients.length; if (!n) { toast('There are no clients yet.'); return; } if (!confirm(`Set all ${n} clients to pay at month end? Only their payment method changes: appointments, prices and history stay as they are.`)) return; db.clients.forEach((c) => { c.payMode = 'month'; }); grava(); mostra(); toast(`${plural(n, 'client now pays', 'clients now pay')} at month end.`); },
  'fm-trazer': () => {
    const n = fm.n ?? monthIdx(today()), l = db.appts.filter((a) => a.status === 'done' && !a.month && monthIdx(a.date) === n && isMonthly(cli(a.client)));
    if (!l.length || !confirm(`Move ${l.length} visit(s) from ${monthOnly(n)} to the month account? They were marked paid on the day; afterwards they show as unpaid until you record the payment. You can undo this.`)) return;
    l.forEach((a) => { a.before = { paid: a.paid, method: a.method ?? null }; a.month = true; }); [...new Set(l.map((a) => a.client))].forEach((cid) => realoca(cid, n)); grava(); mostra(); toast('Visits moved to the month account.');
  },
  'fm-desfazer-trazer': () => {
    const n = fm.n ?? monthIdx(today()), l = agsDoMes(n).filter((a) => a.before); if (!l.length || !confirm(`Return ${l.length} visit(s) to "paid on the day", as they were?`)) return;
    l.forEach((a) => { a.paid = a.before.paid; a.method = a.before.method; delete a.month; delete a.before; }); [...new Set(l.map((a) => a.client))].forEach((cid) => realoca(cid, n)); grava(); mostra(); toast('Done: they are back as they were.');
  },
  'fm-csv': () => exportaMes(fm.n ?? monthIdx(today())),
  'sem-remarcar': () => { rasc = RASC(); go('dia'); },
  'add-cliente': () => clientForm(null),
  'edita-cli': (id) => { const c = db.clients.find((x) => x.id === id); if (c) clientForm(c); },
  instalar: async () => {
    if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => ({})); installEvt = null; toast(r.outcome === 'accepted' ? 'Installed. Look for Jano on your home screen.' : 'Install cancelled.'); return; }
    toast('In your browser menu, choose "Install app" or "Add to Home Screen" (on iPhone: Share, then Add to Home Screen).');
  },
  'tira-foto': () => { db.photo = ''; grava(); mostra(); toast('Photo removed. The top shows your initials.'); },
  'add-serv': () => { const i = db.services.length; db.services.push({ id: `s${Date.now().toString(36)}`, name: 'New service', min: 60, price: 0, color: C.COLOR_LIST[i % C.COLOR_LIST.length], ret: 30 }); grava(); mostra(); setTimeout(() => document.querySelector(`[data-sv="${i}.name"]`)?.select(), 30); },
  como: () => comoUsar(rotaAtual()),
  copiar: () => { const v = document.getElementById('slots-txt')?.value || ''; navigator.clipboard?.writeText(v).then(() => toast('Copied. Paste it into any chat.'), () => toast('Select the text and copy it by hand.')); },
  'add-pedido': () => folha(`<h2>Log a booking request</h2><form><label class="campo">Name<input name="n" required></label><label class="campo">Phone<input name="t" type="tel" inputmode="tel" placeholder="+1 415 555 0101"></label><label class="campo">Service<select name="s">${db.services.map((x) => `<option value="${x.id}">${t(x.name)}</option>`).join('')}</select></label><label class="campo">Day<input name="d" type="date" value="${addDays(today(), 1)}" required></label><label class="campo">Time<input name="h" placeholder="e.g. 3:30 pm" required></label><button class="bt cheio largo">Save request</button></form>`, (f, fecha) => f.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const x = new FormData(e.target), h = readTime(x.get('h')), phone = normPhone(x.get('t')); if (h === null) { toast('That time is not valid. Try 3:30 pm.'); return; } if (!validPhone(phone)) { toast('That phone number does not look right.'); return; } db.requests.push({ id: uid(), name: String(x.get('n')).trim(), phone, svc: x.get('s'), date: String(x.get('d')), start: h }); grava(); fecha(); mostra(); toast('Request saved.'); })),
  aceitar: (d) => { const p = db.requests.find((x) => x.id === d.p); if (!p) return; let c = db.clients.find((x) => norm(x.name) === norm(p.name)); if (!c) { c = { id: uid(), name: p.name, phone: p.phone, last: null, svc: p.svc, noShows: 0, rate: null, note: '', birthday: '', payMode: S().payDefault === 'month' ? 'month' : 'visit' }; db.clients.push(c); } const s = svc(p.svc), big = S().depositAbove > 0 && s.price >= S().depositAbove; db.appts.push({ id: uid(), date: p.date, start: p.start, client: c.id, svc: p.svc, status: 'confirmed', paid: 0, rate: c.rate ?? null, deposit: big ? { amount: Math.round(s.price * S().depositPct) / 100, paid: false } : null }); db.requests = db.requests.filter((x) => x !== p); grava(); mostra(); toast(`${first(p.name)}'s appointment is confirmed.${p.phone ? ' Opening WhatsApp to let them know.' : ''}`); if (p.phone) window.open(waLink(p.phone, fillMsg('accepted', { name: first(p.name), service: s.name.toLowerCase(), day: dayWord(p.date), time: timeStr(p.start) })), '_blank', 'noopener'); },
  recusar: (d) => { const p = db.requests.find((x) => x.id === d.p); if (!p || !p.phone) { toast('No phone saved for this request.'); return; } window.open(waLink(p.phone, fillMsg('declined', { name: first(p.name), slots: freeSlots(p.date, svc(p.svc).min).slice(0, 3).map(timeStr).join(', ') || 'no free times that day' })), '_blank', 'noopener'); },
  'tira-pedido': (d) => { db.requests = db.requests.filter((x) => x.id !== d.p); grava(); mostra(); },
  'tira-espera': (d) => { db.waitlist = db.waitlist.filter((e) => e.id !== d.e); grava(); mostra(); },
  'add-espera': () => folha('<h2>Add to waitlist</h2><form><label class="campo">Name<input name="n" required></label><label class="campo">Phone<input name="t" type="tel" inputmode="tel" placeholder="+1 415 555 0101"></label><label class="campo">Wants<input name="q" placeholder="e.g. 1-hour session"></label><label class="campo">When they can<input name="w" placeholder="e.g. any afternoon"></label><button class="bt cheio largo">Add to waitlist</button></form>', (f, fecha) => f.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const x = new FormData(e.target), phone = normPhone(x.get('t')); if (!validPhone(phone)) { toast('That phone number does not look right.'); return; } db.waitlist.push({ id: uid(), name: String(x.get('n')).trim(), phone, wants: String(x.get('q') || '') || 'any service', when: String(x.get('w') || '') || 'any time' }); grava(); fecha(); mostra(); })),
};

document.addEventListener('click', (e) => {
  const ms = e.target.closest('[data-msug]'); if (ms) { const k = ms.dataset.msug, x = MSGS[k].sug[Number(ms.dataset.i)]; saveMsg(k, x); const ta = document.querySelector(`[data-msg="${k}"]`); if (ta) ta.value = x; ms.parentNode.querySelectorAll('[data-msug]').forEach((b) => b.setAttribute('aria-pressed', String(b === ms))); toast('Message changed.'); return; }
  const mv = e.target.closest('[data-mvar]'); if (mv) { const ta = document.querySelector(`[data-msg="${mv.dataset.mvar}"]`); if (ta) { const i = ta.selectionStart ?? ta.value.length, j = ta.selectionEnd ?? i, w = `{${mv.dataset.v}}`; ta.value = ta.value.slice(0, i) + w + ta.value.slice(j); ta.focus(); ta.setSelectionRange(i + w.length, i + w.length); saveMsg(mv.dataset.mvar, ta.value); } return; }
  const rdia = e.target.closest('[data-rdia]'); if (rdia) { rdia.setAttribute('aria-pressed', String(rdia.getAttribute('aria-pressed') !== 'true')); if ($('#marcar-bt')) { rasc.repManual = true; guarda(); } return; }
  const el = e.target;
  const fml = el.closest('[data-fm]'); if (fml) { fm.n = Number(fml.dataset.fm); if (location.hash === '#monthend') mostra(); return; }
  const ipg = el.closest('[data-ir-pag]'); if (ipg) { setTimeout(() => document.getElementById('pagamento')?.scrollIntoView({ block: 'start' }), 80); return; }
  const fmp = el.closest('[data-fmpasso]'); if (fmp) { fm.n = (fm.n ?? monthIdx(today())) + Number(fmp.dataset.fmpasso); mostra(); return; }
  const fmf = el.closest('[data-fmfiltro]'); if (fmf) { fm.filtro = fmf.dataset.fmfiltro; mostra(); return; }
  const fpg = el.closest('[data-fm-pagar]'); if (fpg) { pagarFm(fpg.dataset.fmPagar, fm.n ?? monthIdx(today())); return; }
  const fcb = el.closest('[data-fm-cobrar]'); if (fcb) { cobrarFm(fcb.dataset.fmCobrar, fm.n ?? monthIdx(today())); return; }
  const fdp = el.closest('[data-fm-despag]'); if (fdp) { const p = db.monthPays.find((x) => x.id === fdp.dataset.fmDespag); if (p && confirm(`Undo the ${money(p.amount)} payment from ${first(cli(p.client).name)} (${dateMed(p.date)})?`)) { const n = fm.n ?? monthIdx(today()); db.monthPays = db.monthPays.filter((x) => x !== p); realoca(p.client, n); grava(); mostra(); toast('Payment undone.'); } return; }
  const ag = el.closest('[data-ag]'); if (ag && !el.closest('.folha')) { e.preventDefault(); abreHorario(ag.dataset.ag); return; }
  const rd = el.closest('[data-res-dia]'); if (rd) { res = { ...res, modo: 'dia', d: rd.dataset.resDia }; return; }
  const d = el.closest('[data-dia]'); if (d) { dia = d.dataset.dia === 'today' ? today() : d.dataset.dia; mostra(); return; }
  const nv = el.closest('[data-novo-dia]'); if (nv) { rasc = { ...RASC(), date: nv.dataset.novoDia }; go('novo'); return; }
  const mc = el.closest('[data-marca-cli]'); if (mc) { const c = db.clients.find((x) => x.id === mc.dataset.marcaCli); rasc = { ...RASC(), client: c.name, phone: c.phone || '', svc: db.services.some((s) => s.id === c.svc) ? c.svc : RASC().svc }; go('novo'); return; }
  const ec = el.closest('[data-edita-cli]'); if (ec) { ACOES['edita-cli'](ec.dataset.editaCli); return; }
  const fi = el.closest('[data-ficha]'); if (fi) { abreFicha(fi.dataset.ficha); return; }
  const lb = el.closest('[data-lembra]'); if (lb) { const a = db.appts.find((x) => x.id === lb.dataset.lembra); if (a && a.status === 'booked') { a.status = 'confirmed'; grava(); setTimeout(mostra, 300); } }
  const rm = el.closest('[data-rmodo]'); if (rm) { res.modo = rm.dataset.rmodo; mostra(); return; }
  const rp = el.closest('[data-rpasso]'); if (rp) { const st = Number(rp.dataset.rpasso); if (res.modo === 'dia') res.d = addDays(res.d, st); else res[{ mes: 'm', ano: 'a' }[res.modo]] += st; mostra(); return; }
  const sv = el.closest('[data-serv]'); if (sv) { guarda(); rasc.svc = sv.dataset.serv; rasc.start = null; mostra(); return; }
  const nd = el.closest('[data-ndia]'); if (nd) { guarda(); rasc.date = nd.dataset.ndia; rasc.start = null; mostra(); return; }
  const hr = el.closest('[data-hr]'); if (hr) { guarda(); rasc.start = Number(hr.dataset.hr); mostra(); return; }
  const tp = el.closest('[data-tipo]'); if (tp) { const m = C.MODELS[tp.dataset.tipo]; db.type = tp.dataset.tipo; db.services = m.services.map((x) => ({ ...x })); if (db.field === 'appointment-based services' || Object.values(C.MODELS).some((x) => x.name.toLowerCase() === db.field)) db.field = m.name.toLowerCase(); grava(); mostra(); toast(`${m.name} services loaded. Adjust prices below.`); return; }
  const cm = el.closest('[data-como]'); if (cm) { comoUsar(cm.dataset.como); return; }
  const sc = el.closest('[data-sec]'); if (sc) { document.getElementById(sc.dataset.sec)?.scrollIntoView({ behavior: calmo() ? 'auto' : 'smooth', block: 'start' }); return; }
  const tm = el.closest('[data-cor-tema]'); if (tm) { S().theme = tm.dataset.corTema; grava(); mostra(); toast(`${themeNow()[1]} applied.`); return; }
  const ac = el.closest('[data-acao]'); if (ac && ACOES[ac.dataset.acao]) ACOES[ac.dataset.acao](ac.dataset);
});
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.ag && e.target.classList.contains('hora')) { e.preventDefault(); abreHorario(e.target.dataset.ag); } });
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'lic-form') return; e.preventDefault();
  const code = $('#lic-code').value.trim(); if (!code) { toast('Enter your license code first.'); return; }
  const r = await C.activateLicense(code); toast(r.message);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'busca-cli') { const q = norm(e.target.value.trim()); document.querySelectorAll('[data-nome-cli]').forEach((c) => { c.hidden = q && !c.dataset.nomeCli.includes(q); }); return; }
  if (e.target.id !== 'hr-livre') return;
  const h = readTime(e.target.value); if (e.target.value.trim() && h === null) return;
  rasc.start = h; document.querySelectorAll('[data-hr]').forEach((b) => b.setAttribute('aria-pressed', String(h !== null && Number(b.dataset.hr) === h)));
  const bt = $('#marcar-bt'); bt.disabled = h === null; bt.textContent = rotuloMarcar(); $('#aviso-hr').innerHTML = aviso();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'hr-livre') { e.preventDefault(); if (rasc.start !== null) ACOES.marcar(); } });
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.msg) { saveMsg(el.dataset.msg, el.value); toast('Message saved.'); }
  if (el.id === 'pag-padrao') { S().payDefault = el.value === 'month' ? 'month' : 'visit'; grava(); mostra(); setTimeout(() => document.getElementById('pagamento')?.scrollIntoView({ block: 'start' }), 30); toast(el.value === 'month' ? 'New clients will pay at month end.' : 'New clients will pay at the visit.'); }
  if (el.id === 'msg-auto') { S().autoWhatsapp = el.checked; grava(); toast(el.checked ? 'After booking, the app opens WhatsApp with the message.' : 'The app will no longer open WhatsApp after booking.'); }
  if (el.id === 'share-svc') { shareSvc = el.value; mostra(); }
  if (el.dataset.top) { db[el.dataset.top] = el.value.trim(); grava(); mostra(); toast('Saved.'); }
  if (el.dataset.set) {
    const k = el.dataset.set; let v = el.value;
    if (['open', 'close', 'depositPct', 'depositAbove', 'step', 'weekStart'].includes(k)) v = Number(v);
    if (k === 'dialCode') { v = `+${String(v).replace(/\D/g, '')}`; if (v === '+') v = ''; }
    if (k === 'payLink' && v && !/^https?:\/\//i.test(v)) { toast('The payment link must start with https://'); el.value = S().payLink; return; }
    if ((k === 'open' && v >= S().close) || (k === 'close' && v <= S().open)) { toast('The day must end after it starts.'); el.value = S()[k]; return; }
    S()[k] = v; grava(); mostra(); toast('Saved.');
  }
  if (el.dataset.sv) { const [i, k] = el.dataset.sv.split('.'), v = k === 'name' ? el.value.trim() || db.services[i].name : Math.max(0, Number(el.value) || 0); db.services[i][k] = k === 'min' ? Math.max(5, v) : v; grava(); toast('Service saved.'); }
  if (el.id === 'ir-dia') { if (C.isIso(el.value)) { dia = el.value; mostra(); } }
  if (el.id === 'nd-data') { if (C.isIso(el.value)) { guarda(); rasc.date = el.value; rasc.start = null; mostra(); } }
  if (el.id === 'r-dia') { if (C.isIso(el.value)) { res.d = el.value; mostra(); } }
  if (el.id === 'rep-n') { const m = el.closest('.rep-box')?.querySelector('.rep-mais'); if (m) m.hidden = !Number(el.value); if ($('#marcar-bt')) guarda(); }
  if (el.id === 'rep-qn' || el.id === 'rep-qu') { if ($('#marcar-bt')) guarda(); }
  if (el.id === 'hr-livre' && el.value.trim() && readTime(el.value) === null) toast('That time is not valid. Try 9:10 or 2:45 pm.');
  if (el.id === 'valor-n' || el.id === 'cli-n') { guarda(); const s = svc(rasc.svc), k = db.clients.find((x) => norm(x.name) === norm(rasc.client)); if (el.id === 'cli-n' && k && !$('#tel-n').value) $('#tel-n').value = k.phone || ''; const v = rasc.rate !== '' ? Number(rasc.rate) : k?.rate ?? s.price, sp = $('#sinal')?.previousElementSibling; if (sp) sp.firstChild.textContent = `Ask for a ${money(v * S().depositPct / 100)} deposit`; }
  if (el.id === 'foto-in' && el.files?.[0]) { readPhoto(el.files[0]).then((u) => { db.photo = u; grava(); mostra(); toast('Photo added at the top of the app.'); }).catch((x) => toast(x.message)); }
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (!location.hash) history.replaceState(null, '', '#today');
mostra();
