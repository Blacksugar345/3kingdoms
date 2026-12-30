'use strict';
/* =========================================================
   Project 3 Kingdoms – City Ledger
   ข้อมูลทั้งหมดเก็บใน localStorage ของเบราว์เซอร์ (อัตโนมัติ)
   ========================================================= */

const STORE_KEY = 'p3k_state_v1';
const UNDO_KEY = 'p3k_undo_v1';
const UI_KEY = 'p3k_ui_v1';
const MAX_UNDO = 15;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = p => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = n => Math.round((+n || 0) * 100) / 100;
const fmt = n => (+n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const fmtS = n => (n > 0 ? '+' : '') + fmt(n);
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const sumBy = (arr, f) => arr.reduce((s, x) => s + (f(x) || 0), 0);
const cls = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : 'muted');

/* ---------------- Defaults ---------------- */
const DEFAULT_RES = [
  // id, name, category, value(มูลค่าต่อหน่วย), icon
  ['money', 'เงินตรา', 'การเงิน', 1, '💰'],
  ['food', 'อาหาร', 'อาหาร/ยา', 1, '🍖'],
  ['medicine', 'ยา', 'อาหาร/ยา', 5, '💊'],
  ['wood', 'ไม้', 'วัตถุดิบ', 1, '🪵'],
  ['stone', 'หิน', 'วัตถุดิบ', 1, '🪨'],
  ['copper', 'ทองแดง', 'แร่โลหะ', 3, '🟤'],
  ['tin', 'ดีบุก', 'แร่โลหะ', 3, '🔘'],
  ['brass', 'ทองเหลือง', 'แร่โลหะ', 5, '🟡'],
  ['iron', 'เหล็ก', 'แร่โลหะ', 4, '⛓️'],
  ['silver', 'เงิน (แร่)', 'แร่มีค่า', 10, '🥈'],
  ['gold', 'ทอง', 'แร่มีค่า', 25, '🥇'],
  ['diamond', 'เพชร', 'อัญมณี', 100, '💎'],
  ['gem', 'พลอย', 'อัญมณี', 50, '💠'],
];
const CAT_ORDER = ['การเงิน', 'อาหาร/ยา', 'วัตถุดิบ', 'แร่โลหะ', 'แร่มีค่า', 'อัญมณี'];

const TERRAIN_LABELS = ['ภูมิประเทศ', 'อุณหภูมิ', 'ปริมาณแหล่งน้ำ', 'ปริมาณป่า', 'พื้นที่ราบเพื่อสิ่งปลูกสร้าง', 'ทรัพยากรเด่น', 'ทรัพยากรเฉพาะถิ่น', 'ทรัพยากรอาหาร', 'ดีบัฟเฉพาะถิ่น', 'บัฟเฉพาะถิ่น'];
const SAMPLE_TERRAIN = {
  'ภูมิประเทศ': 'ภูเขา, ที่ดอน, ป่าสน',
  'อุณหภูมิ': '1-22°c ช่วงหน้าร้อน -2°c ลงไปในช่วงหน้าหนาว ตอนนี้หน้าหนาว และหิมะกำลังตกอยู่',
  'ปริมาณแหล่งน้ำ': 'สูง เพราะเป็นแหล่งต้นน้ำ แต่น้ำส่วนใหญ่เป็นน้ำแข็ง',
  'ปริมาณป่า': 'ปานกลาง-สูง',
  'พื้นที่ราบเพื่อสิ่งปลูกสร้าง': 'น้อย',
  'ทรัพยากรเด่น': 'ไม้สน หิน ทองแดง ดีบุก เหล็ก เงิน ทอง',
  'ทรัพยากรเฉพาะถิ่น': 'เพชร มรกต',
  'ทรัพยากรอาหาร': 'น้อย-น้อยมาก มีเบอรี่และสัตว์ป่าเป็นอาหารหลัก',
  'ดีบัฟเฉพาะถิ่น': 'ประชากรจะไม่ย้ายเข้าถ้าไม่สร้างบ้านให้พวกเขาก่อน และพื้นที่นี้ไม่ติดทะเล',
  'บัฟเฉพาะถิ่น': 'ขุดแร่ได้มากขึ้น 15%',
};
const COLORS = ['#d9a84e', '#5aa6e6', '#e5604f', '#5fbf6a', '#b07ee8', '#e68a3c', '#4fc4c0', '#e86fa8'];
const STATUSES = [
  ['พันธมิตร', '#3fb950'], ['มิตร', '#7ee787'], ['คู่ค้า', '#58a6ff'], ['เป็นกลาง', '#a3a3a3'],
  ['ยังไม่ติดต่อ', '#6e7681'], ['ตึงเครียด', '#e3b341'], ['ศัตรู', '#f85149'], ['สงคราม', '#ff2d2d'],
];
const STEPS = [1, 5, 10, 100, 1000, 10000, 100000];
const stepLabel = s => (s >= 1000 ? s / 1000 + 'k' : String(s));
const PAGES = [
  ['summary', '📊 สรุปเมือง'], ['terrain', '🏔️ สภาพพื้นที่'], ['resources', '📦 ทรัพยากร'],
  ['buildings', '🏗️ สิ่งปลูกสร้าง'], ['production', '🏭 การผลิต'], ['population', '👥 ประชากร'],
  ['happiness', '😊 ความสุข'], ['tax', '🧾 ภาษี'], ['finance', '💰 การเงิน'], ['diplomacy', '🤝 การฑูต'],
  ['politics', '🏛️ การเมือง'], ['military', '⚔️ กองทัพ'], ['notes', '📜 บันทึก'],
];
const KIND = {
  buildings: { label: 'สิ่งปลูกสร้าง', unit: 'หลัง', build: 'สร้าง', remove: 'รื้อถอน' },
  units: { label: 'หน่วยทหาร', unit: 'หน่วย', build: 'เกณฑ์', remove: 'ปลดประจำการ' },
};

// ประเภทผลกระทบของการเมือง (นโยบาย / บัฟ-ดีบัฟ / Focus)
const EFFECT_TYPES = {
  prod_pct: { label: 'ผลผลิตสิ่งปลูกสร้าง (%)', short: 'ผลผลิต', param: 'res', unit: '%' },
  upkeep_pct: { label: 'Upkeep (%)', short: 'Upkeep', param: 'res', unit: '%', bad: true },
  flat: { label: 'ทรัพยากรต่อตา (คงที่)', short: '', param: 'res', unit: '/ตา' },
  tax_pct: { label: 'รายได้ภาษี (%)', short: 'รายได้ภาษี', param: null, unit: '%' },
  consumption_pct: { label: 'การบริโภคอาหาร/ยา (%)', short: 'การบริโภคอาหาร/ยา', param: null, unit: '%', bad: true },
  happiness: { label: 'ความสุข', short: 'ความสุข', param: null, unit: '' },
  stability: { label: 'เสถียรภาพ', short: 'เสถียรภาพ', param: null, unit: '' },
  growth: { label: 'อัตราเติบโตประชากร (%-pt)', short: 'อัตราเติบโตประชากร', param: null, unit: '%' },
  pp: { label: 'แต้มการเมืองต่อตา', short: 'แต้มการเมือง', param: null, unit: '/ตา' },
  relation: { label: 'ความสัมพันธ์ต่อตา', short: 'ความสัมพันธ์', param: 'target', unit: '/ตา' },
  note: { label: 'ข้อความ (ผลอื่นๆ ให้ AI ตีความ)', short: '', param: null, text: true },
};

function newCity(name, sample = false) {
  return ensureCity({
    id: uid('c'),
    name,
    ruler: '',
    color: COLORS[(state?.cities?.length || 0) % COLORS.length],
    description: '',
    terrain: TERRAIN_LABELS.map(l => ({ id: uid('t'), label: l, value: sample ? SAMPLE_TERRAIN[l] : '' })),
    population: sample
      ? { total: 100, growthRate: 2, migration: 0, baseHousing: 100, housingCap: true, foodPerCapita: 0.5, medPerCapita: 0, starvationRate: 5 }
      : undefined,
  });
}

function ensureCity(c) {
  c.terrain ??= TERRAIN_LABELS.map(l => ({ id: uid('t'), label: l, value: '' }));
  c.resources ??= DEFAULT_RES.map(([id, name, category, value, icon]) => ({ id, name, category, value, icon, amount: 0, note: '' }));
  c.buildings ??= [];
  c.units ??= [];
  c.population = Object.assign({ total: 100, growthRate: 2, migration: 0, baseHousing: 0, housingCap: false, foodPerCapita: 0.5, medPerCapita: 0, starvationRate: 5 }, c.population || {});
  c.happiness = Object.assign({ base: 50, factors: [] }, c.happiness || {});
  c.taxes ??= [{ id: uid('tx'), name: 'ภาษีรายหัว', type: 'per_capita', rate: 0.5, resId: 'money', happiness: -2, enabled: true }];
  c.recurring ??= [];
  c.relations ??= {};
  c.ratingBonus ??= 0;
  c.notes ??= '';
  c.log ??= [];
  c.reports ??= [];
  c.color ??= COLORS[0];
  c.localCurrency ??= 'money';
  c.politics = Object.assign({
    government: '', ideology: '', leader: '', stabilityBase: 50, pp: 0, ppPerTurn: 1,
    spirits: [], policies: [], focuses: [], currentFocus: null, focusProgress: 0,
  }, c.politics || {});
  for (const b of c.buildings) b.recipes ??= [];
  return c;
}

/* ---------------- State ---------------- */
let state = null;
let ui = Object.assign({ page: 'summary' }, safeParse(localStorage.getItem(UI_KEY)) || {});

function safeParse(s) { try { return s ? JSON.parse(s) : null; } catch { return null; } }

function load() {
  state = safeParse(localStorage.getItem(STORE_KEY));
  if (!state || !Array.isArray(state.cities)) {
    state = { projectName: 'Project 3 Kingdoms', turn: 1, activeCityId: null, cities: [], factions: [] };
    const c = newCity('เมืองแรก', true);
    state.cities.push(c);
    state.activeCityId = c.id;
  }
  normalizeState();
}
function normalizeState() {
  state.projectName ??= 'Project 3 Kingdoms';
  state.turn ??= 1;
  state.factions ??= [];
  state.cities.forEach(ensureCity);
  state.currencies ??= [{
    id: 'money', name: (state.cities[0] && getRes(state.cities[0], 'money')?.name) || 'เงินตรา',
    symbol: '💰', rate: 1, issuer: '', note: 'เงินกลางสำหรับค้าขายระหว่างประเทศ',
  }];
  state.baseCurrency ??= 'money';
  if (!getCy(state.baseCurrency)) state.baseCurrency = state.currencies[0].id;
  syncCurrencies();
  if (!state.cities.find(c => c.id === state.activeCityId)) state.activeCityId = state.cities[0]?.id ?? null;
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, true); }
}
function saveUI() { localStorage.setItem(UI_KEY, JSON.stringify(ui)); }
function cur() { return state.cities.find(c => c.id === state.activeCityId); }
function getRes(c, id) { return c.resources.find(r => r.id === id); }
function resName(c, id) { return getRes(c, id)?.name ?? `(ลบแล้ว:${id})`; }
function resIcon(c, id) { return getRes(c, id)?.icon ?? '❔'; }

function pushUndo(label) {
  const stack = safeParse(localStorage.getItem(UNDO_KEY)) || [];
  stack.push({ label, at: new Date().toLocaleString('th-TH'), data: JSON.stringify(state) });
  while (stack.length > MAX_UNDO) stack.shift();
  try { localStorage.setItem(UNDO_KEY, JSON.stringify(stack)); } catch { /* quota – ignore */ }
}
function undoStack() { return safeParse(localStorage.getItem(UNDO_KEY)) || []; }
function undo() {
  const stack = undoStack();
  const last = stack.pop();
  if (!last) return toast('ไม่มีประวัติให้ย้อน', true);
  state = JSON.parse(last.data);
  normalizeState();
  localStorage.setItem(UNDO_KEY, JSON.stringify(stack));
  save(); render();
  toast(`ย้อนกลับ: ${last.label}`);
}
function addLog(c, text) {
  c.log.unshift({ turn: state.turn, text, at: Date.now() });
  if (c.log.length > 300) c.log.length = 300;
}

/* ---------------- Currency & Politics helpers ---------------- */
function getCy(id) { return state.currencies.find(x => x.id === id); }
function baseCy() { return getCy(state.baseCurrency) || state.currencies[0]; }
function issuerName(id) {
  if (!id) return 'ส่วนกลาง';
  return state.cities.find(x => x.id === id)?.name || state.factions.find(x => x.id === id)?.name || '–';
}
function syncCurrencies() {
  const base = baseCy();
  if (base) base.rate = 1;
  const cyIds = new Set(state.currencies.map(x => x.id));
  for (const c of state.cities) {
    if (!cyIds.has(c.localCurrency)) c.localCurrency = state.baseCurrency;
    for (const cy of state.currencies) {
      let r = getRes(c, cy.id);
      if (!r) {
        r = { id: cy.id, name: cy.name, category: 'การเงิน', icon: cy.symbol || '🪙', value: num(cy.rate), amount: 0, note: cy.note || '', currencyId: cy.id };
        c.resources.unshift(r);
      } else {
        r.name = cy.name; r.icon = cy.symbol || r.icon || '🪙'; r.value = num(cy.rate); r.category = 'การเงิน'; r.currencyId = cy.id;
      }
    }
    for (const r of c.resources) if (r.currencyId && !cyIds.has(r.currencyId)) delete r.currencyId;
  }
}

function isFactory(b) { return !!b.factory || /ผลิต|โรงงาน/i.test(b.category || ''); }
function stabilityLabel(s) {
  if (s >= 80) return 'มั่นคงมาก 🛡️';
  if (s >= 60) return 'มั่นคง 👍';
  if (s >= 40) return 'ปานกลาง ⚖️';
  if (s >= 20) return 'สั่นคลอน ⚠️';
  return 'วิกฤต 🔥';
}
function activeEffects(c) {
  const P = c.politics; const out = [];
  for (const s of P.spirits) for (const e of s.effects || []) out.push({ ...e, src: `จิตวิญญาณ: ${s.name}` });
  for (const p of P.policies) if (p.active) for (const e of p.effects || []) out.push({ ...e, src: `นโยบาย: ${p.name}` });
  for (const f of P.focuses) if (f.done) for (const e of f.effects || []) out.push({ ...e, src: `Focus: ${f.name}` });
  return out;
}
function effSum(effs, type, param) {
  return sumBy(effs.filter(e => e.type === type && (!param || !e.param || e.param === '*' || e.param === param)), e => num(e.value));
}
function effectText(c, e) {
  const ET = EFFECT_TYPES[e.type];
  if (!ET) return '';
  if (ET.text) return e.text || '–';
  let target = '';
  if (ET.param === 'res') target = !e.param || e.param === '*' ? ' (ทั้งหมด)' : ` (${resName(c, e.param)})`;
  else if (ET.param === 'target') {
    const t = diploTargets(c).find(x => x.id === e.param);
    target = !e.param || e.param === '*' ? ' (ทุกฝ่าย)' : ` (${t?.name || '?'})`;
  }
  const lead = ET.short || (ET.param === 'res' && e.param && e.param !== '*' ? resName(c, e.param) : ET.label);
  const tPart = ET.short ? target : '';
  return `${lead}${tPart} ${fmtS(num(e.value))}${ET.unit}`;
}
function effListHTML(c, effects) {
  if (!effects?.length) return '';
  return `<div class="rchips">${effects.map(e => {
    const ET = EFFECT_TYPES[e.type] || {};
    const good = ET.text ? '' : ((num(e.value) > 0) !== !!ET.bad ? 'pos' : num(e.value) < 0 ? 'neg' : '');
    return `<span class="rchip ${good}">${esc(effectText(c, e))}</span>`;
  }).join('')}</div>`;
}
function focusState(P, f) {
  if (f.done) return 'done';
  if (P.currentFocus === f.id) return 'active';
  if ((f.exclusive || []).some(id => P.focuses.find(x => x.id === id)?.done || P.currentFocus === id)) return 'excluded';
  if ((f.prereqs || []).some(id => !P.focuses.find(x => x.id === id)?.done)) return 'locked';
  return 'available';
}

function factoryCard(c, b) {
  const cap = num(b.craftCap) > 0 ? num(b.craftCap) * num(b.count) : 0;
  const used = num(b.craftedThisTurn);
  const recipes = b.recipes || [];
  return `<div class="bcard">
    <div class="bc-head"><b>🏭 ${esc(b.name)}</b>${b.category ? `<span class="tag">${esc(b.category)}</span>` : ''}<span class="bc-count">×${fmt(b.count)}</span></div>
    <div class="small muted">กำลังผลิตตานี้: ${cap ? `<b>${fmt(used)}/${fmt(cap)}</b> ครั้ง (${fmt(b.craftCap)}/หลัง)` : `ไม่จำกัด (ผลิตไปแล้ว ${fmt(used)} ครั้ง)`}
      <button class="small" data-act="factoryCap" data-id="${b.id}" style="margin-left:6px;padding:1px 6px">⚙ ตั้งกำลังผลิต</button></div>
    ${recipes.length ? `<div class="rcp-list">${recipes.map(rc => `<div class="rcp">
      <div class="rcp-head"><b>${esc(rc.name)}</b>
        <span><button data-act="recipeEdit" data-bid="${b.id}" data-id="${rc.id}" title="แก้ไขสูตร">✏️</button>
        <button class="danger" data-act="recipeDel" data-bid="${b.id}" data-id="${rc.id}" title="ลบสูตร">🗑</button></span></div>
      <div class="bc-row"><span>ใช้วัตถุดิบ</span>${resChips(c, rc.inputs, 1, true)}</div>
      <div class="bc-row"><span>ได้ผลผลิต</span>${resChips(c, rc.outputs)}</div>
      <div class="rcp-btns">${[1, 5, 10, 100].map(q => `<button class="primary" data-act="craftQuick" data-bid="${b.id}" data-id="${rc.id}" data-qty="${q}">ผลิต ×${q}</button>`).join('')}
        <button data-act="craftCustom" data-bid="${b.id}" data-id="${rc.id}">กำหนดเอง…</button></div>
    </div>`).join('')}</div>` : '<div class="muted small">ยังไม่มีสูตรผลิต — กด "+ เพิ่มสูตรผลิต" ด้านล่าง</div>'}
    <div class="bc-actions"><button class="primary" data-act="recipeNew" data-bid="${b.id}">+ เพิ่มสูตรผลิต</button></div>
  </div>`;
}

function currencyCard(c) {
  const base = baseCy();
  const cyOpts = sel => state.currencies.map(cy => `<option value="${cy.id}" ${cy.id === sel ? 'selected' : ''}>${esc(cy.symbol)} ${esc(cy.name)}</option>`).join('');
  return `<div class="card"><h3>💱 สกุลเงิน & อัตราแลกเปลี่ยน <button class="primary" data-act="cyNew">+ เพิ่มสกุลเงิน</button></h3>
    <div class="form-grid" style="margin-bottom:12px">
      <label class="field"><span>สกุลเงินกลาง (ใช้ค้าขายระหว่างประเทศ)</span>
        <select id="baseCySel" data-act-change="cySetBase">${cyOpts(state.baseCurrency)}</select></label>
      <label class="field"><span>สกุลเงินท้องถิ่นของเมืองนี้ (ภาษีเริ่มต้น)</span>
        <select data-bind="localCurrency">${cyOpts(c.localCurrency)}</select></label>
      <div style="align-self:end"><button data-act="taxUseLocal">🧾 เปลี่ยนภาษีทั้งหมดเป็นสกุลท้องถิ่น</button></div>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>สกุลเงิน</th><th>ผู้ออก</th><th class="num">อัตรา (ต่อ 1 ${esc(base.name)})</th><th class="num">เปลี่ยนแปลง</th><th class="num">มีในคลัง</th><th></th></tr></thead>
      <tbody>${state.currencies.map(cy => {
        const isBase = cy.id === state.baseCurrency;
        const pct = num(cy.prevRate) && !isBase ? r2((num(cy.rate) - num(cy.prevRate)) / num(cy.prevRate) * 100) : 0;
        const have = num(getRes(c, cy.id)?.amount);
        return `<tr class="${isBase ? 'hl' : ''}"><td>${esc(cy.symbol)} <b>${esc(cy.name)}</b> ${isBase ? '<span class="tag">เงินกลาง</span>' : ''} ${cy.id === c.localCurrency ? '<span class="tag">ท้องถิ่น</span>' : ''}</td>
          <td class="muted small">${esc(issuerName(cy.issuer))}</td>
          <td class="num">1 = <b>${fmt(cy.rate)}</b> ${esc(base.name)}</td>
          <td class="num ${cls(pct)}">${pct ? fmtS(pct) + '%' : '–'}</td>
          <td class="num"><b>${fmt(have)}</b></td>
          <td style="white-space:nowrap">
            <button data-act="cyEdit" data-id="${cy.id}" title="แก้ไข/ปรับอัตรา">✏️</button>
            ${cy.id !== 'money' && state.currencies.length > 1 ? `<button class="danger" data-act="cyDel" data-id="${cy.id}" title="ลบ">🗑</button>` : ''}
          </td></tr>`;
      }).join('')}</tbody>
    </table></div>
    ${state.currencies.length > 1 ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">
      <div class="small muted" style="margin-bottom:6px">🔄 แลกเปลี่ยนเงินทันที (ในคลังของเมืองนี้)</div>
      <div class="toolbar" style="margin:0">
        <select id="exFrom">${cyOpts(c.localCurrency)}</select>
        <input type="number" step="any" id="exAmt" placeholder="จำนวน" style="width:120px">
        <span>→</span>
        <select id="exTo">${cyOpts(c.localCurrency === state.baseCurrency ? state.currencies.find(x => x.id !== state.baseCurrency)?.id : state.baseCurrency)}</select>
        <button class="primary" data-act="cyExchange">💱 แลกเปลี่ยน</button>
      </div>
    </div>` : ''}
  </div>`;
}

/* ---------------- Calculation ---------------- */
function compute(c) {
  const res = {};
  c.resources.forEach(r => (res[r.id] = { gain: 0, loss: 0, net: 0, items: [] }));
  const add = (rid, amt, src) => {
    if (!res[rid] || !amt) return;
    if (amt > 0) res[rid].gain += amt; else res[rid].loss -= amt;
    res[rid].items.push({ src, amt });
  };
  const pop = num(c.population.total);

  const effs = activeEffects(c);
  for (const kind of ['buildings', 'units']) {
    for (const b of c[kind]) {
      const n = num(b.count);
      if (n <= 0) continue;
      for (const [rid, a] of Object.entries(b.production || {})) add(rid, a * n * Math.max(0, 1 + effSum(effs, 'prod_pct', rid) / 100), `ผลผลิต: ${b.name} ×${n}`);
      for (const [rid, a] of Object.entries(b.upkeep || {})) add(rid, -a * n * Math.max(0, 1 + effSum(effs, 'upkeep_pct', rid) / 100), `Upkeep: ${b.name} ×${n}`);
    }
  }
  const taxMult = Math.max(0, 1 + effSum(effs, 'tax_pct') / 100);
  const taxItems = c.taxes.filter(t => t.enabled).map(t => {
    const amount = (t.type === 'per_capita' ? num(t.rate) * pop : num(t.rate)) * taxMult;
    add(t.resId, amount, `ภาษี: ${t.name}`);
    return { ...t, amount };
  });
  for (const r of c.recurring) add(r.resId, num(r.amount), `ประจำตา: ${r.name}`);
  for (const e of effs) if (e.type === 'flat' && e.param && e.param !== '*') add(e.param, num(e.value), `การเมือง: ${e.src}`);
  const consMult = Math.max(0, 1 + effSum(effs, 'consumption_pct') / 100);
  add('food', -pop * num(c.population.foodPerCapita) * consMult, `ประชากรบริโภค (${fmt(c.population.foodPerCapita)}/คน${consMult !== 1 ? ` ×${fmt(consMult)}` : ''})`);
  add('medicine', -pop * num(c.population.medPerCapita) * consMult, `ประชากรใช้ยา (${fmt(c.population.medPerCapita)}/คน${consMult !== 1 ? ` ×${fmt(consMult)}` : ''})`);

  for (const r of c.resources) {
    const x = res[r.id];
    x.gain = r2(x.gain); x.loss = r2(x.loss); x.net = r2(x.gain - x.loss);
    x.next = r2(num(r.amount) + x.net);
  }

  // housing & population
  const housing = num(c.population.baseHousing) + sumBy(c.buildings, b => num(b.housing) * num(b.count));
  const foodNext = res.food ? res.food.next : Infinity;
  let popDelta, popReason;
  if (foodNext < 0) {
    popDelta = -Math.ceil(pop * num(c.population.starvationRate) / 100);
    popReason = 'อาหารไม่พอ → ประชากรลดลง';
  } else {
    const growthRate = num(c.population.growthRate) + effSum(effs, 'growth');
    popDelta = Math.round(pop * growthRate / 100) + Math.round(num(c.population.migration));
    popReason = 'เติบโตตามอัตรา';
    if (c.population.housingCap && popDelta > 0) {
      const room = Math.max(0, housing - pop);
      if (popDelta > room) { popDelta = room; popReason = room ? 'ถูกจำกัดด้วยที่อยู่อาศัย' : 'ที่อยู่อาศัยเต็ม → ไม่มีคนย้ายเข้า'; }
    }
  }
  if (pop + popDelta < 0) popDelta = -pop;

  // happiness
  const hItems = [{ src: 'ค่าพื้นฐาน', amt: num(c.happiness.base) }];
  for (const b of c.buildings) if (num(b.happiness) && num(b.count) > 0) hItems.push({ src: `${b.name} ×${b.count}`, amt: num(b.happiness) * num(b.count) });
  for (const u of c.units) if (num(u.happiness) && num(u.count) > 0) hItems.push({ src: `${u.name} ×${u.count}`, amt: num(u.happiness) * num(u.count) });
  for (const t of c.taxes) if (t.enabled && num(t.happiness)) hItems.push({ src: `ภาษี: ${t.name}`, amt: num(t.happiness) });
  for (const f of c.happiness.factors) hItems.push({ src: f.name + (f.turns ? ` (เหลือ ${f.turns} ตา)` : ''), amt: num(f.value) });
  for (const e of effs) if (e.type === 'happiness' && num(e.value)) hItems.push({ src: e.src, amt: num(e.value) });
  const hapRaw = sumBy(hItems, i => i.amt);
  const happiness = r2(clamp(hapRaw, 0, 100));

  // misc
  const bcount = sumBy(c.buildings, b => num(b.count));
  const ucount = sumBy(c.units, u => num(u.count));
  const strength = sumBy(c.units, u => num(u.count) * num(u.strength));
  const wealth = sumBy(c.resources, r => Math.max(0, num(r.amount)) * num(r.value));
  const targets = diploTargets(c);
  const avgRel = targets.length ? sumBy(targets, t => num(c.relations[t.id]?.value)) / targets.length : 0;
  const rItems = [
    ['ประชากร (÷10)', pop / 10],
    ['ความสุข', happiness],
    ['สิ่งปลูกสร้าง (×5)', bcount * 5],
    ['ความมั่งคั่ง (มูลค่าทรัพยากร ÷100)', wealth / 100],
    ['การฑูต (ค่าเฉลี่ย ÷2)', avgRel / 2],
    ['กำลังทหาร (÷10)', strength / 10],
    ['โบนัส/ปรับเอง', num(c.ratingBonus)],
  ].map(([src, amt]) => ({ src, amt: r2(amt) }));

  return {
    res, housing, popDelta, popReason, taxItems, bcount, ucount, strength, wealth: r2(wealth), avgRel: r2(avgRel),
    effs,
    stability: r2(clamp(num(c.politics.stabilityBase) + effSum(effs, 'stability'), 0, 100)),
    ppGain: r2(num(c.politics.ppPerTurn) + effSum(effs, 'pp')),
    taxTotal: r2(sumBy(taxItems, t => t.amount * num(getRes(c, t.resId)?.value))),
    happiness: { total: happiness, raw: r2(hapRaw), items: hItems },
    rating: { total: r2(sumBy(rItems, i => i.amt)), items: rItems },
  };
}

function happyLabel(h) {
  if (h >= 80) return 'มีความสุขมาก 😄';
  if (h >= 60) return 'พอใจ 🙂';
  if (h >= 40) return 'เฉยๆ 😐';
  if (h >= 20) return 'ไม่พอใจ 😟';
  return 'ใกล้จลาจล 😡';
}
function diploTargets(c) {
  return [
    ...state.cities.filter(x => x.id !== c.id).map(x => ({ id: x.id, name: x.name, color: x.color, city: x })),
    ...state.factions.map(f => ({ id: f.id, name: f.name, color: f.color || '#8b949e', faction: f })),
  ];
}
function rel(c, id) { return (c.relations[id] ??= { value: 0, status: 'ยังไม่ติดต่อ', note: '' }); }
function statusColor(s) { return (STATUSES.find(x => x[0] === s) || [0, '#a3a3a3'])[1]; }

function warnings(c, k) {
  const w = [];
  for (const r of c.resources) {
    const x = k.res[r.id];
    if (num(r.amount) < 0) w.push(`${r.icon} ${r.name} ติดลบอยู่ (${fmt(r.amount)})`);
    else if (x.next < 0) w.push(`${r.icon} ${r.name} จะติดลบในตาหน้า (${fmt(x.next)})`);
    else if (x.net < 0 && num(r.amount) / -x.net <= 3) w.push(`${r.icon} ${r.name} จะหมดในอีก ~${Math.floor(num(r.amount) / -x.net)} ตา`);
  }
  if (k.popDelta < 0) w.push(`👥 ประชากรกำลังลดลง (${fmtS(k.popDelta)}) – ${k.popReason}`);
  if (c.population.housingCap && num(c.population.total) >= k.housing) w.push(`🏠 ที่อยู่อาศัยเต็ม (${fmt(c.population.total)}/${fmt(k.housing)})`);
  if (k.happiness.total < 30) w.push(`😡 ความสุขต่ำ (${k.happiness.total})`);
  return w;
}

/* ---------------- Rendering helpers ---------------- */
const stat = (lbl, val, sub = '', bad = false) => `<div class="stat ${bad ? 'bad' : ''}"><div class="lbl">${lbl}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
function resChips(c, map, mult = 1, checkHave = false) {
  const e = Object.entries(map || {}).filter(([, a]) => a);
  if (!e.length) return '<span class="muted">–</span>';
  return `<span class="rchips">${e.map(([rid, a]) => {
    const lack = checkHave && num(getRes(c, rid)?.amount) < a * mult;
    return `<span class="rchip ${lack ? 'lack' : ''}">${resIcon(c, rid)} ${esc(resName(c, rid))} ${fmt(a * mult)}</span>`;
  }).join('')}</span>`;
}
function resOptions(c, sel) {
  return c.resources.map(r => `<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>${r.icon} ${esc(r.name)}</option>`).join('');
}
function sortedResources(c) {
  const order = cat => { const i = CAT_ORDER.indexOf(cat); return i < 0 ? 99 : i; };
  return [...c.resources].sort((a, b) => order(a.category) - order(b.category));
}
function groupByCat(list) {
  const m = new Map();
  for (const r of list) { const k = r.category || 'อื่นๆ'; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return m;
}

/* ---------------- Main render ---------------- */
function render() {
  const ae = document.activeElement;
  const focusKey = ae?.dataset?.bind && !ae.closest('dialog') ? ae.dataset.bind : null;

  $('#projectName').value = state.projectName;
  $('#turnNo').textContent = state.turn;
  document.title = `${state.projectName} – ตาที่ ${state.turn}`;
  renderTabs();
  renderCity();

  if (focusKey) {
    const el = $$('[data-bind]', $('#cityView')).find(x => x.dataset.bind === focusKey);
    if (el) el.focus({ preventScroll: true });
  }
}

function renderTabs() {
  $('#cityTabs').innerHTML = state.cities.map(c => `
    <div class="ctab ${c.id === state.activeCityId ? 'active' : ''}" data-act="selectCity" data-id="${c.id}" style="--cc:${esc(c.color)}" title="${esc(c.name)}">
      <span class="dot"></span><span class="ctab-name">${esc(c.name || '(ไม่มีชื่อ)')}</span>
      <button class="ctab-x" data-act="closeCity" data-id="${c.id}" title="ลบเมืองนี้" aria-label="ลบเมือง">×</button>
    </div>`).join('') + `<button class="ctab-add" data-act="addCity" title="เพิ่มเมือง" aria-label="เพิ่มเมือง">+</button>`;
}

function renderCity() {
  const c = cur();
  const view = $('#cityView');
  if (!c) { view.innerHTML = '<div class="empty">ยังไม่มีเมือง — กดปุ่ม + ด้านบนเพื่อเพิ่มเมือง</div>'; return; }
  const k = compute(c);
  const money = getRes(c, 'money');
  const pageFn = PAGE_RENDER[ui.page] || PAGE_RENDER.summary;
  view.innerHTML = `
    <section class="city-head" style="--cc:${esc(c.color)}">
      <div class="ch-main">
        <div class="ch-row">
          <input class="ch-name" data-bind="name" value="${esc(c.name)}" placeholder="ชื่อเมือง" aria-label="ชื่อเมือง">
          <input type="color" data-bind="color" value="${esc(c.color)}" title="สีประจำเมือง">
          <label class="ch-ruler">ผู้ปกครอง (AI): <input data-bind="ruler" value="${esc(c.ruler)}" placeholder="เช่น Claude / Gemini / GPT"></label>
        </div>
        <textarea class="ch-desc" data-bind="description" rows="2" placeholder="คำอธิบายเมืองโดยย่อ...">${esc(c.description)}</textarea>
        <div class="chips">
          <span class="chip">👥 <b>${fmt(c.population.total)}</b> / ${fmt(k.housing)} <span class="${cls(k.popDelta)}">(${fmtS(k.popDelta)})</span></span>
          <span class="chip">😊 <b>${k.happiness.total}</b> ${happyLabel(k.happiness.total)}</span>
          ${money ? `<span class="chip">💰 <b>${fmt(money.amount)}</b> <span class="${cls(k.res.money.net)}">(${fmtS(k.res.money.net)}/ตา)</span></span>` : ''}
          ${c.localCurrency !== 'money' && getRes(c, c.localCurrency) ? `<span class="chip">${esc(getRes(c, c.localCurrency).icon)} <b>${fmt(getRes(c, c.localCurrency).amount)}</b> ${esc(getRes(c, c.localCurrency).name)} <span class="${cls(k.res[c.localCurrency].net)}">(${fmtS(k.res[c.localCurrency].net)}/ตา)</span></span>` : ''}
          <span class="chip">⚖️ เสถียรภาพ <b>${fmt(k.stability)}</b></span>
          <span class="chip">🏗️ <b>${fmt(k.bcount)}</b> หลัง</span>
          <span class="chip">⚔️ <b>${fmt(k.strength)}</b> พลังรบ</span>
          <span class="chip">⭐ Rating <b>${fmt(k.rating.total)}</b></span>
        </div>
      </div>
      <div class="ch-actions">
        <button data-act="exportAI" class="primary">🤖 Export ให้ AI</button>
        <button data-act="dataMenu">⚙️ ข้อมูล / Backup</button>
      </div>
    </section>
    <nav class="page-tabs">${PAGES.map(([id, label]) => `<button data-act="page" data-id="${id}" class="${ui.page === id ? 'active' : ''}">${label}</button>`).join('')}</nav>
    <section class="page">${pageFn(c, k)}</section>`;
}

/* ---------------- Pages ---------------- */
const PAGE_RENDER = {
  summary(c, k) {
    const pop = num(c.population.total);
    const w = warnings(c, k);
    const lifeRow = id => {
      const r = getRes(c, id); if (!r) return '';
      const x = k.res[id];
      const left = x.net < 0 ? (num(r.amount) > 0 ? `พอใช้อีก ~${Math.floor(num(r.amount) / -x.net)} ตา` : 'หมดแล้ว!') : 'ไม่ลดลง';
      return `<tr class="hl"><td>${r.icon} <b>${esc(r.name)}</b></td><td class="num"><b>${fmt(r.amount)}</b></td><td class="num pos">${x.gain ? '+' + fmt(x.gain) : '–'}</td><td class="num neg">${x.loss ? '−' + fmt(x.loss) : '–'}</td><td class="num ${cls(x.net)}">${fmtS(x.net)}</td><td class="${x.net < 0 ? 'warnc' : 'muted'}">${left}</td></tr>`;
    };
    const targets = diploTargets(c);
    const buffs = c.terrain.filter(t => /บัฟ|ดีบัฟ/.test(t.label) && t.value);
    return `
    <div class="stat-grid">
      ${stat('👥 ประชากร', fmt(pop), `ที่อยู่รองรับ ${fmt(k.housing)} · ตาหน้า <span class="${cls(k.popDelta)}">${fmtS(k.popDelta)}</span>`, k.popDelta < 0)}
      ${stat('😊 ความสุขประชากร', k.happiness.total, happyLabel(k.happiness.total), k.happiness.total < 30)}
      ${getRes(c, 'money') ? stat('💰 เงินตรา (คลัง)', fmt(getRes(c, 'money').amount), `สุทธิต่อตา <span class="${cls(k.res.money.net)}">${fmtS(k.res.money.net)}</span>`, num(getRes(c, 'money').amount) < 0) : ''}
      ${stat('🧾 ภาษีต่อตา (มูลค่า)', fmt(k.taxTotal), `เทียบเป็น${esc(baseCy().name)} · ${c.taxes.filter(t => t.enabled).length} รายการ`)}
      ${stat('⭐ City Rating', fmt(k.rating.total), 'ดูรายละเอียดด้านล่าง')}
      ${stat('⚖️ เสถียรภาพ', fmt(k.stability), `${stabilityLabel(k.stability)} · แต้มการเมือง ${fmt(c.politics.pp)} (${fmtS(k.ppGain)}/ตา)`, k.stability < 30)}
      ${stat('🏗️ สิ่งปลูกสร้าง', fmt(k.bcount), `${c.buildings.length} ประเภท`)}
      ${stat('⚔️ กำลังทหาร', fmt(k.strength), `${fmt(k.ucount)} หน่วย`)}
      ${stat('🤝 ความสัมพันธ์เฉลี่ย', fmtS(k.avgRel), `${targets.length} ฝ่าย`)}
    </div>

    <div class="two-col">
      <div class="card"><h3>🍖 อาหาร & 💊 ยา</h3>
        <table><thead><tr><th>ทรัพยากร</th><th class="num">มีอยู่</th><th class="num">ได้/ตา</th><th class="num">เสีย/ตา</th><th class="num">สุทธิ</th><th>สถานะ</th></tr></thead>
        <tbody>${lifeRow('food')}${lifeRow('medicine')}</tbody></table>
      </div>
      <div class="card"><h3>⚠️ ข้อควรระวัง</h3>
        ${w.length ? `<ul class="log">${w.map(x => `<li class="warnc">${esc(x)}</li>`).join('')}</ul>` : '<div class="muted">ไม่มีปัญหาเร่งด่วน ✅</div>'}
      </div>
    </div>

    <div class="card"><h3>📦 ทรัพยากรทั้งหมด <span class="small muted">มีอยู่ / กำลังจะได้ / กำลังจะเสีย / ตาหน้า</span></h3>
      <div class="table-wrap"><table>
        <thead><tr><th>ทรัพยากร</th><th>หมวด</th><th class="num">มีอยู่</th><th class="num">กำลังจะได้</th><th class="num">กำลังจะเสีย</th><th class="num">สุทธิ/ตา</th><th class="num">ตาหน้า</th></tr></thead>
        <tbody>${sortedResources(c).map(r => {
          const x = k.res[r.id];
          return `<tr class="${['food', 'medicine'].includes(r.id) ? 'hl' : ''}"><td>${r.icon} ${esc(r.name)}</td><td class="muted small">${esc(r.category)}</td>
          <td class="num ${num(r.amount) < 0 ? 'neg' : ''}"><b>${fmt(r.amount)}</b></td><td class="num pos">${x.gain ? '+' + fmt(x.gain) : '–'}</td>
          <td class="num neg">${x.loss ? '−' + fmt(x.loss) : '–'}</td><td class="num ${cls(x.net)}">${fmtS(x.net)}</td><td class="num ${x.next < 0 ? 'neg' : ''}">${fmt(x.next)}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
    </div>

    <div class="two-col">
      <div class="card"><h3>🤝 การฑูต</h3>
        ${targets.length ? `<table><tbody>${targets.map(t => {
          const r = rel(c, t.id);
          return `<tr><td><span style="color:${esc(t.color)}">●</span> ${esc(t.name)}</td><td><span class="status-pill" style="background:${statusColor(r.status)}">${esc(r.status)}</span></td><td class="num ${cls(r.value)}"><b>${fmtS(r.value)}</b></td></tr>`;
        }).join('')}</tbody></table>` : '<div class="muted">ยังไม่มีเมือง/ฝ่ายอื่น</div>'}
      </div>
      <div class="card"><h3>⭐ City Rating = ${fmt(k.rating.total)}</h3>
        <table><tbody>${k.rating.items.map(i => `<tr><td>${esc(i.src)}</td><td class="num ${cls(i.amt)}">${fmtS(i.amt)}</td></tr>`).join('')}</tbody></table>
      </div>
    </div>

    <div class="two-col">
      <div class="card"><h3>🏔️ บัฟ / ดีบัฟพื้นที่</h3>
        ${buffs.length ? buffs.map(t => `<div><b>${esc(t.label)}:</b> ${esc(t.value)}</div>`).join('') : '<div class="muted">–</div>'}
      </div>
      <div class="card"><h3>📜 เหตุการณ์ล่าสุด</h3>
        ${c.log.length ? `<ul class="log">${c.log.slice(0, 6).map(l => `<li><span class="t">ตา ${l.turn}</span>${esc(l.text)}</li>`).join('')}</ul>` : '<div class="muted">ยังไม่มีบันทึก</div>'}
      </div>
    </div>`;
  },

  terrain(c) {
    return `<div class="card"><h3>🏔️ สภาพพื้นที่
        <span class="toolbar" style="margin:0"><button data-act="terrainAdd">+ เพิ่มหัวข้อ</button><button data-act="terrainCopy">📋 คัดลอกเป็นข้อความ</button></span></h3>
      <p class="hint">แก้ไขชื่อหัวข้อ (ซ้าย) และรายละเอียด (ขวา) ได้ตามต้องการ — บันทึกอัตโนมัติเมื่อออกจากช่อง</p>
      <table><tbody>${c.terrain.map((t, i) => `
        <tr><td style="width:240px"><input style="width:100%" data-bind="terrain.#${t.id}.label" value="${esc(t.label)}"></td>
        <td><textarea rows="1" data-bind="terrain.#${t.id}.value">${esc(t.value)}</textarea></td>
        <td style="width:110px;white-space:nowrap">
          <button data-act="terrainMove" data-id="${t.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} title="ขึ้น">▲</button>
          <button data-act="terrainMove" data-id="${t.id}" data-dir="1" ${i === c.terrain.length - 1 ? 'disabled' : ''} title="ลง">▼</button>
          <button class="danger" data-act="terrainDel" data-id="${t.id}" title="ลบ">🗑</button></td></tr>`).join('')}
      </tbody></table></div>`;
  },

  resources(c, k) {
    const groups = groupByCat(sortedResources(c));
    return `<div class="toolbar">
        <button class="primary" data-act="resNew">+ เพิ่มประเภททรัพยากร</button>
        <span class="spacer"></span>
        <button data-act="exportRes">📋 Export ทรัพยากร (JSON)</button>
      </div>
      <p class="hint">พิมพ์ตัวเลขในช่องเพื่อกำหนดจำนวนตรงๆ หรือกดปุ่ม +/− · "ต่อตา" คำนวณจากผลผลิต, Upkeep, ภาษี, รายการประจำตา และการบริโภคของประชากร</p>
      ${[...groups].map(([cat, list]) => `<div class="cat-title">${esc(cat)}</div><div class="rgrid">${list.map(r => {
        const x = k.res[r.id];
        return `<div class="rcard ${num(r.amount) < 0 ? 'negative' : ''}">
          <div class="rc-top"><span class="rc-icon">${esc(r.icon)}</span>
            <div class="rc-name">${esc(r.name)}<small>มูลค่า ${fmt(r.value)}/หน่วย${r.note ? ' · ' + esc(r.note) : ''}</small></div>
            <span class="rc-tools"><button data-act="resEdit" data-id="${r.id}" title="แก้ไข">✏️</button><button data-act="resDel" data-id="${r.id}" title="ลบ">🗑</button></span></div>
          <input class="rc-amt" type="number" step="any" data-bind="resources.#${r.id}.amount" data-type="num" value="${r2(r.amount)}" aria-label="จำนวน ${esc(r.name)}">
          <div class="rc-flow">ต่อตา: <span class="pos">+${fmt(x.gain)}</span> <span class="neg">−${fmt(x.loss)}</span> = <b class="${cls(x.net)}">${fmtS(x.net)}</b> → ตาหน้า ${fmt(x.next)}</div>
          <div class="rc-btns plus">${STEPS.map(s => `<button data-act="resAdd" data-id="${r.id}" data-amt="${s}">+${stepLabel(s)}</button>`).join('')}</div>
          <div class="rc-btns minus">${STEPS.map(s => `<button data-act="resAdd" data-id="${r.id}" data-amt="${-s}">−${stepLabel(s)}</button>`).join('')}</div>
          <div class="rc-custom"><input type="number" step="any" class="rc-delta" placeholder="จำนวนกำหนดเอง"><button data-act="resCustom" data-id="${r.id}" data-sign="1">＋ เพิ่ม</button><button data-act="resCustom" data-id="${r.id}" data-sign="-1">− ลด</button></div>
        </div>`;
      }).join('')}</div>`).join('')}`;
  },

  buildings(c, k) { return structuresPage(c, k, 'buildings'); },
  military(c, k) { return structuresPage(c, k, 'units'); },

  population(c, k) {
    const p = c.population;
    const hb = c.buildings.filter(b => num(b.housing) && num(b.count));
    return `<div class="stat-grid">
        ${stat('👥 ประชากรปัจจุบัน', fmt(p.total))}
        ${stat('🏠 ที่อยู่อาศัยรองรับ', fmt(k.housing), p.housingCap ? 'จำกัดการย้ายเข้า: เปิด' : 'จำกัดการย้ายเข้า: ปิด')}
        ${stat('📈 เปลี่ยนแปลงตาหน้า', fmtS(k.popDelta), esc(k.popReason), k.popDelta < 0)}
        ${stat('🍖 อาหารที่ใช้/ตา', fmt(num(p.total) * num(p.foodPerCapita)))}
      </div>
      <div class="card"><h3>⚙️ ตั้งค่าประชากร</h3>
        <div class="form-grid">
          <label class="field"><span>จำนวนประชากร</span><input type="number" data-bind="population.total" data-type="num" value="${p.total}"></label>
          <label class="field"><span>อัตราเติบโตต่อตา (%)</span><input type="number" step="any" data-bind="population.growthRate" data-type="num" value="${p.growthRate}"></label>
          <label class="field"><span>ย้ายเข้า(+)/ออก(−) คงที่ต่อตา (คน)</span><input type="number" data-bind="population.migration" data-type="num" value="${p.migration}"></label>
          <label class="field"><span>ที่อยู่อาศัยพื้นฐาน (นอกเหนือจากสิ่งปลูกสร้าง)</span><input type="number" data-bind="population.baseHousing" data-type="num" value="${p.baseHousing}"></label>
          <label class="field"><span>อาหารที่ใช้ต่อคนต่อตา</span><input type="number" step="any" data-bind="population.foodPerCapita" data-type="num" value="${p.foodPerCapita}"></label>
          <label class="field"><span>ยาที่ใช้ต่อคนต่อตา</span><input type="number" step="any" data-bind="population.medPerCapita" data-type="num" value="${p.medPerCapita}"></label>
          <label class="field"><span>ประชากรลดลงเมื่ออดอาหาร (% ต่อตา)</span><input type="number" step="any" data-bind="population.starvationRate" data-type="num" value="${p.starvationRate}"></label>
          <label class="chk"><input type="checkbox" data-bind="population.housingCap" ${p.housingCap ? 'checked' : ''}> ประชากรเพิ่มได้ไม่เกินที่อยู่อาศัย</label>
        </div>
      </div>
      <div class="two-col">
        <div class="card"><h3>🏠 ที่อยู่อาศัย</h3><table><tbody>
          <tr><td>พื้นฐาน</td><td class="num">${fmt(p.baseHousing)}</td></tr>
          ${hb.map(b => `<tr><td>${esc(b.name)} ×${b.count} (${fmt(b.housing)}/หลัง)</td><td class="num">${fmt(num(b.housing) * num(b.count))}</td></tr>`).join('')}
          <tr><td><b>รวม</b></td><td class="num"><b>${fmt(k.housing)}</b></td></tr></tbody></table>
          <p class="hint">กำหนด "ที่อยู่อาศัย" ของสิ่งปลูกสร้างได้ในหน้า สิ่งปลูกสร้าง → แก้ไข</p></div>
        <div class="card"><h3>📈 ประวัติประชากร</h3>${historyTable(c, r => [fmt(r.population), `<span class="${cls(r.popDelta)}">${fmtS(r.popDelta)}</span>`], ['ประชากร', 'เปลี่ยนแปลง'])}</div>
      </div>`;
  },

  happiness(c, k) {
    const h = c.happiness;
    return `<div class="stat-grid">
        ${stat('😊 ความสุขรวม', k.happiness.total, happyLabel(k.happiness.total), k.happiness.total < 30)}
        ${stat('ค่าดิบ (ก่อนจำกัด 0-100)', fmt(k.happiness.raw))}
      </div>
      <div class="two-col">
        <div class="card"><h3>📋 ที่มาของความสุข</h3><table><tbody>
          ${k.happiness.items.map(i => `<tr><td>${esc(i.src)}</td><td class="num ${cls(i.amt)}">${fmtS(i.amt)}</td></tr>`).join('')}
          <tr><td><b>รวม</b></td><td class="num"><b>${fmt(k.happiness.total)}</b></td></tr></tbody></table>
          <p class="hint">ความสุขจากสิ่งปลูกสร้าง/ทหาร ตั้งได้ในหน้านั้นๆ, จากภาษีตั้งได้ในหน้าภาษี</p></div>
        <div class="card"><h3>⚙️ ปัจจัยความสุข</h3>
          <label class="field"><span>ค่าพื้นฐาน</span><input type="number" step="any" data-bind="happiness.base" data-type="num" value="${h.base}"></label>
          <h3 style="margin-top:14px">ปัจจัยเพิ่มเติม / เหตุการณ์ <button data-act="factorAdd">+ เพิ่มปัจจัย</button></h3>
          ${h.factors.length ? `<table><thead><tr><th>ชื่อ</th><th class="num">ค่า (+/−)</th><th class="num">เหลือ (ตา)</th><th></th></tr></thead><tbody>
          ${h.factors.map(f => `<tr><td><input style="width:100%" data-bind="happiness.factors.#${f.id}.name" value="${esc(f.name)}"></td>
            <td class="num"><input type="number" step="any" style="width:80px" data-bind="happiness.factors.#${f.id}.value" data-type="num" value="${f.value}"></td>
            <td class="num"><input type="number" style="width:80px" data-bind="happiness.factors.#${f.id}.turns" data-type="num" value="${f.turns || ''}" placeholder="ถาวร"></td>
            <td><button class="danger" data-act="factorDel" data-id="${f.id}">🗑</button></td></tr>`).join('')}
          </tbody></table>` : '<div class="muted">ยังไม่มี — เช่น "เทศกาลฤดูหนาว +10 (3 ตา)", "โรคระบาด −15"</div>'}
          <p class="hint">ถ้าใส่จำนวนตา ปัจจัยจะหมดอายุเองเมื่อกด "ตาต่อไป" ครบ · เว้นว่าง = ถาวร</p>
        </div>
      </div>`;
  },

  tax(c, k) {
    return `<div class="stat-grid">
        ${stat('🧾 รายได้ภาษีต่อตา (มูลค่า)', fmt(k.taxTotal), `เทียบเป็น${esc(baseCy().name)}`)}
        ${stat('👥 ประชากรที่เสียภาษี', fmt(c.population.total))}
        ${stat('😊 ผลต่อความสุขรวม', fmtS(sumBy(c.taxes.filter(t => t.enabled), t => num(t.happiness))))}
      </div>
      <div class="card"><h3>รายการภาษี <button class="primary" data-act="taxAdd">+ เพิ่มภาษี</button></h3>
        <div class="table-wrap"><table>
          <thead><tr><th>ใช้</th><th>ชื่อภาษี</th><th>รูปแบบ</th><th class="num">อัตรา</th><th>เก็บเป็น</th><th class="num">ผลต่อความสุข</th><th class="num">รายได้/ตา</th><th></th></tr></thead>
          <tbody>${c.taxes.map(t => {
            const it = k.taxItems.find(x => x.id === t.id);
            return `<tr><td><input type="checkbox" data-bind="taxes.#${t.id}.enabled" ${t.enabled ? 'checked' : ''}></td>
              <td><input data-bind="taxes.#${t.id}.name" value="${esc(t.name)}"></td>
              <td><select data-bind="taxes.#${t.id}.type"><option value="per_capita" ${t.type === 'per_capita' ? 'selected' : ''}>ต่อหัวประชากร</option><option value="flat" ${t.type === 'flat' ? 'selected' : ''}>เหมาจ่ายต่อตา</option></select></td>
              <td class="num"><input type="number" step="any" style="width:90px" data-bind="taxes.#${t.id}.rate" data-type="num" value="${t.rate}"></td>
              <td><select data-bind="taxes.#${t.id}.resId">${resOptions(c, t.resId)}</select></td>
              <td class="num"><input type="number" step="any" style="width:80px" data-bind="taxes.#${t.id}.happiness" data-type="num" value="${t.happiness}"></td>
              <td class="num pos"><b>${it ? '+' + fmt(it.amount) : '–'}</b></td>
              <td><button class="danger" data-act="taxDel" data-id="${t.id}">🗑</button></td></tr>`;
          }).join('') || '<tr><td colspan="8" class="muted">ยังไม่มีภาษี</td></tr>'}</tbody>
        </table></div>
        <p class="hint">ต่อหัว = อัตรา × ประชากร · เหมาจ่าย = ได้เท่าอัตราทุกตา · เก็บเป็นทรัพยากรอื่นได้ (เช่น ภาษีข้าว → อาหาร)</p>
      </div>`;
  },

  finance(c, k) {
    const money = getRes(c, 'money');
    const m = k.res.money || { items: [], gain: 0, loss: 0, net: 0 };
    return `<div class="stat-grid">
        ${stat('💰 เงินในคลัง', fmt(money?.amount), '', num(money?.amount) < 0)}
        ${stat('รายรับ/ตา', '+' + fmt(m.gain))}
        ${stat('รายจ่าย/ตา', '−' + fmt(m.loss))}
        ${stat('สุทธิ/ตา', fmtS(m.net), '', m.net < 0)}
        ${stat('มูลค่าทรัพยากรรวม', fmt(k.wealth), 'คิดจาก "มูลค่า/หน่วย"')}
        ${stat('💱 เงินทุกสกุล (มูลค่า)', fmt(sumBy(c.resources.filter(r => r.currencyId), r => num(r.amount) * num(r.value))), `เทียบเป็น${esc(baseCy().name)}`)}
      </div>
      <div class="two-col">
        <div class="card"><h3>📋 รายละเอียดเงินตราต่อตา</h3>
          ${m.items.length ? `<table><tbody>${m.items.map(i => `<tr><td>${esc(i.src)}</td><td class="num ${cls(i.amt)}">${fmtS(r2(i.amt))}</td></tr>`).join('')}</tbody></table>` : '<div class="muted">ยังไม่มีรายรับ/รายจ่าย</div>'}
        </div>
        <div class="card"><h3>💸 ธุรกรรมครั้งเดียว</h3>
          <p class="hint">เช่น ขายแร่ให้เมืองอื่น, จ่ายบรรณาการ — จะปรับยอดทันทีและบันทึกลงประวัติ</p>
          <div class="form-grid">
            <label class="field"><span>ทรัพยากร</span><select id="txRes">${resOptions(c, 'money')}</select></label>
            <label class="field"><span>จำนวน (+ รับ / − จ่าย)</span><input type="number" step="any" id="txAmt"></label>
            <label class="field"><span>หมายเหตุ</span><input id="txNote" placeholder="เช่น ขายเหล็กให้เมือง B"></label>
          </div>
          <div style="margin-top:8px"><button class="primary" data-act="txApply">บันทึกธุรกรรม</button></div>
        </div>
      </div>
      ${currencyCard(c)}
      <div class="card"><h3>🔁 รายการประจำตา (รับ/จ่ายอัตโนมัติทุกตา) <button class="primary" data-act="recAdd">+ เพิ่มรายการ</button></h3>
        ${c.recurring.length ? `<table><thead><tr><th>ชื่อรายการ</th><th>ทรัพยากร</th><th class="num">จำนวนต่อตา (+/−)</th><th></th></tr></thead><tbody>
        ${c.recurring.map(r => `<tr><td><input style="width:100%" data-bind="recurring.#${r.id}.name" value="${esc(r.name)}"></td>
          <td><select data-bind="recurring.#${r.id}.resId">${resOptions(c, r.resId)}</select></td>
          <td class="num"><input type="number" step="any" data-bind="recurring.#${r.id}.amount" data-type="num" value="${r.amount}"></td>
          <td><button class="danger" data-act="recDel" data-id="${r.id}">🗑</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="muted">เช่น สัญญาการค้า +50 เงิน/ตา, ล่าสัตว์ +20 อาหาร/ตา, ค่าจ้างทูต −10/ตา</div>'}
      </div>
      <div class="card"><h3>📈 ประวัติเงินตรา</h3>${historyTable(c, r => [fmt(r.money), `<span class="${cls(r.moneyNet)}">${fmtS(r.moneyNet)}</span>`], ['เงินคงคลังหลังจบตา', 'สุทธิ'])}</div>`;
  },

  diplomacy(c, k) {
    const targets = diploTargets(c);
    return `<div class="toolbar"><button class="primary" data-act="factionAdd">+ เพิ่มฝ่ายอื่น (ชนเผ่า/อาณาจักร NPC)</button>
      <span class="hint" style="margin:0">เมืองที่เพิ่มในแท็บด้านบนจะแสดงที่นี่อัตโนมัติ · ค่าความสัมพันธ์ −100 ถึง +100 เป็นมุมมองของเมืองนี้</span></div>
      ${targets.length ? `<div class="bgrid">${targets.map(t => {
        const r = rel(c, t.id);
        const back = t.city ? t.city.relations[c.id] : null;
        const fx = sumBy(k.effs.filter(e => e.type === 'relation' && (!e.param || e.param === '*' || e.param === t.id)), e => num(e.value));
        return `<div class="dcard" style="--cc:${esc(t.color)}">
          <div class="d-head"><b>${esc(t.name)}</b> <span class="tag">${t.city ? 'เมือง' : 'ฝ่ายอื่น'}</span>
            <span class="status-pill" style="background:${statusColor(r.status)}">${esc(r.status)}</span>
            <span class="d-val ${cls(r.value)}">${fmtS(r.value)}</span></div>
          <div class="d-bar"><i style="left:${(num(r.value) + 100) / 2}%"></i></div>
          <div class="d-btns">${[-10, -5, -1, 1, 5, 10].map(v => `<button data-act="relAdd" data-id="${t.id}" data-amt="${v}">${v > 0 ? '+' : ''}${v}</button>`).join('')}
            <input type="number" style="width:80px" data-bind="relations.${t.id}.value" data-type="num" value="${r.value}" min="-100" max="100" title="กำหนดค่าเอง"></div>
          <div class="form-grid" style="grid-template-columns:1fr 2fr">
            <label class="field"><span>สถานะ</span><select data-bind="relations.${t.id}.status">${STATUSES.map(([s]) => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
            <label class="field"><span>หมายเหตุ / สนธิสัญญา</span><input data-bind="relations.${t.id}.note" value="${esc(r.note)}" placeholder="เช่น สัญญาค้าขายเหล็ก 10 ตา"></label>
          </div>
          ${fx ? `<div class="small">🏛️ ผลจากการเมือง: <b class="${cls(fx)}">${fmtS(fx)}/ตา</b> (ปรับตอนจบตา)</div>` : ''}
          ${back ? `<div class="small muted">↩ ${esc(t.name)} มองเรา: <span class="status-pill" style="background:${statusColor(back.status)}">${esc(back.status)}</span> <b class="${cls(back.value)}">${fmtS(back.value)}</b></div>` : ''}
          ${t.faction ? `<div class="bc-actions"><button data-act="factionRename" data-id="${t.id}">✏️ เปลี่ยนชื่อ</button><button class="danger" data-act="factionDel" data-id="${t.id}">🗑 ลบฝ่ายนี้ (ทุกเมือง)</button></div>` : ''}
        </div>`;
      }).join('')}</div>` : '<div class="empty">ยังไม่มีเมืองหรือฝ่ายอื่น — กด + ที่แถบเมืองด้านบน หรือเพิ่มฝ่ายอื่น</div>'}`;
  },

  production(c) {
    const fs = c.buildings.filter(isFactory);
    return `<p class="hint">สิ่งปลูกสร้างที่หมวดมีคำว่า "ผลิต" หรือ "โรงงาน" (หรือติ๊ก 🏭 โรงงานผลิต ในหน้าแก้ไข) จะมาอยู่ที่นี่ ·
      กดผลิตแล้วหักวัตถุดิบและได้ผลผลิต<b>ทันที</b> · ตั้ง "กำลังผลิต" เพื่อจำกัดจำนวนครั้งต่อตาได้ (รีเซ็ตเมื่อจบตา)</p>
      ${fs.length ? `<div class="bgrid">${fs.map(b => factoryCard(c, b)).join('')}</div>`
        : '<div class="empty">ยังไม่มีโรงงาน — ไปที่หน้า สิ่งปลูกสร้าง แล้วตั้งหมวดเป็น "การผลิต" หรือติ๊ก 🏭 โรงงานผลิต</div>'}`;
  },

  politics(c, k) {
    const P = c.politics;
    const cf = P.focuses.find(f => f.id === P.currentFocus);
    const branches = groupByCat(P.focuses.map(f => ({ ...f, category: f.branch || 'ทั่วไป' })));
    const fname = id => P.focuses.find(f => f.id === id)?.name || '?';
    const ST = { done: ['✅ สำเร็จ', 'var(--good)'], active: ['⏳ กำลังดำเนินการ', 'var(--gold)'], available: ['▶ พร้อมเริ่ม', 'var(--info)'], locked: ['🔒 ยังล็อก', 'var(--muted)'], excluded: ['⛔ ถูกตัดสิทธิ์', 'var(--bad)'] };
    return `<div class="stat-grid">
        ${stat('🏛️ ระบอบการปกครอง', esc(P.government || '–'), esc(P.ideology || ''))}
        ${stat('👑 ผู้นำ', esc(P.leader || '–'))}
        ${stat('⚖️ เสถียรภาพ', fmt(k.stability), stabilityLabel(k.stability), k.stability < 30)}
        ${stat('🔷 แต้มการเมือง', fmt(P.pp), `${fmtS(k.ppGain)}/ตา`)}
        ${stat('🎯 Focus ปัจจุบัน', cf ? esc(cf.name) : '–', cf ? `${P.focusProgress}/${cf.turns} ตา` : 'ยังไม่ได้เลือก')}
      </div>
      <div class="two-col">
        <div class="card"><h3>⚙️ ตั้งค่าการเมือง</h3><div class="form-grid">
          <label class="field"><span>ระบอบการปกครอง</span><input data-bind="politics.government" value="${esc(P.government)}" placeholder="เช่น สมบูรณาญาสิทธิราชย์, สภาพ่อค้า"></label>
          <label class="field"><span>อุดมการณ์ / ทิศทางเมือง</span><input data-bind="politics.ideology" value="${esc(P.ideology)}" placeholder="เช่น อุตสาหกรรม, การค้า, ทหารนิยม"></label>
          <label class="field"><span>ผู้นำ</span><input data-bind="politics.leader" value="${esc(P.leader)}"></label>
          <label class="field"><span>เสถียรภาพพื้นฐาน (0-100)</span><input type="number" step="any" data-bind="politics.stabilityBase" data-type="num" value="${P.stabilityBase}"></label>
          <label class="field"><span>แต้มการเมืองที่มี</span><input type="number" step="any" data-bind="politics.pp" data-type="num" value="${P.pp}"></label>
          <label class="field"><span>แต้มการเมืองพื้นฐานต่อตา</span><input type="number" step="any" data-bind="politics.ppPerTurn" data-type="num" value="${P.ppPerTurn}"></label>
        </div></div>
        <div class="card"><h3>📊 ผลรวมจากการเมืองที่มีผลอยู่</h3>
          ${k.effs.length ? `<table><tbody>${k.effs.map(e => `<tr><td>${esc(effectText(c, e))}</td><td class="small muted">${esc(e.src)}</td></tr>`).join('')}</tbody></table>` : '<div class="muted">ยังไม่มีผลใดๆ</div>'}
          <p class="hint">ผลเหล่านี้ถูกคำนวณเข้าไปในทรัพยากร/ความสุข/ประชากร/การทูตอัตโนมัติ · ผลแบบ "ข้อความ" จะส่งให้ AI ตีความเองผ่าน Export</p>
        </div>
      </div>

      <div class="card"><h3>🎖️ จิตวิญญาณชาติ / บัฟ-ดีบัฟเมือง <button class="primary" data-act="polNew" data-type="spirit">+ เพิ่ม</button></h3>
        <p class="hint">ผลถาวรหรือมีกำหนดเวลา เช่น บัฟพื้นที่ "ขุดแร่ได้มากขึ้น 15%", เหตุการณ์ "โรคระบาด", ผลจากสนธิสัญญา</p>
        ${P.spirits.length ? `<div class="bgrid">${P.spirits.map(s => `<div class="pcard">
          <div class="d-head"><b>🎖️ ${esc(s.name)}</b><span class="tag">${num(s.turns) ? `เหลือ ${s.turns} ตา` : 'ถาวร'}</span></div>
          ${s.desc ? `<div class="small muted">${esc(s.desc)}</div>` : ''}${effListHTML(c, s.effects)}
          <div class="bc-actions"><button data-act="polEdit" data-type="spirit" data-id="${s.id}">✏️ แก้ไข</button><button class="danger" data-act="polDel" data-type="spirit" data-id="${s.id}">🗑</button></div>
        </div>`).join('')}</div>` : '<div class="muted">ยังไม่มี</div>'}
      </div>

      <div class="card"><h3>📜 นโยบาย <button class="primary" data-act="polNew" data-type="policy">+ เพิ่มนโยบาย</button></h3>
        <p class="hint">เช่น นโยบายกำจัดขยะ, สำรองทรัพยากร, เกณฑ์ทหาร · ประกาศใช้แล้วหักค่าใช้จ่ายทันที ผลมีผลตลอดที่ใช้งาน</p>
        ${P.policies.length ? `<div class="bgrid">${P.policies.map(p => `<div class="pcard ${p.active ? 'on' : ''}">
          <div class="d-head"><b>📜 ${esc(p.name)}</b>${p.category ? `<span class="tag">${esc(p.category)}</span>` : ''}
            <span class="status-pill" style="background:${p.active ? '#3fb950' : '#6e7681'}">${p.active ? (num(p.turnsLeft) ? `ใช้อยู่ (เหลือ ${p.turnsLeft} ตา)` : 'ใช้อยู่') : 'ไม่ได้ใช้'}</span></div>
          ${p.desc ? `<div class="small muted">${esc(p.desc)}</div>` : ''}
          <div class="bc-row"><span>ค่าประกาศใช้</span><span>${resChips(c, p.cost, 1, !p.active)} ${num(p.ppCost) ? `<span class="rchip ${!p.active && num(P.pp) < num(p.ppCost) ? 'lack' : ''}">🔷 ${fmt(p.ppCost)} แต้ม</span>` : ''}</span></div>
          <div class="bc-row"><span>ระยะเวลา</span><span>${num(p.duration) ? `${p.duration} ตา` : 'จนกว่าจะยกเลิก'}</span></div>
          ${effListHTML(c, p.effects)}
          <div class="bc-actions"><button class="${p.active ? '' : 'primary'}" data-act="policyToggle" data-id="${p.id}">${p.active ? '⏹ ยกเลิกนโยบาย' : '📢 ประกาศใช้'}</button>
            <button data-act="polEdit" data-type="policy" data-id="${p.id}">✏️ แก้ไข</button><button class="danger" data-act="polDel" data-type="policy" data-id="${p.id}">🗑</button></div>
        </div>`).join('')}</div>` : '<div class="muted">ยังไม่มีนโยบาย</div>'}
      </div>

      <div class="card"><h3>🎯 แผนพัฒนาชาติ (National Focus) <button class="primary" data-act="polNew" data-type="focus">+ เพิ่ม Focus</button></h3>
        <p class="hint">ทำได้ทีละ 1 Focus · ความคืบหน้า +1 เมื่อกดตาต่อไป · เมื่อสำเร็จจะได้ผลถาวร · กำหนด Focus ที่ต้องทำก่อน หรือที่ขัดแย้งกัน (เลือกได้ทางเดียว) ได้</p>
        ${P.focuses.length ? [...branches].map(([br, list]) => `<div class="cat-title">สาย: ${esc(br)}</div><div class="bgrid">${list.map(f => {
          const st = focusState(P, f); const [stl, stc] = ST[st];
          return `<div class="pcard" style="border-left:4px solid ${stc}">
            <div class="d-head"><b>🎯 ${esc(f.name)}</b><span class="tag">${fmt(f.turns)} ตา</span><span class="small" style="color:${stc}">${stl}</span></div>
            ${st === 'active' ? `<div class="pbar"><i style="width:${num(f.turns) ? Math.min(100, P.focusProgress / num(f.turns) * 100) : 100}%"></i></div><div class="small muted">${P.focusProgress}/${f.turns} ตา</div>` : ''}
            ${f.desc ? `<div class="small muted">${esc(f.desc)}</div>` : ''}
            ${f.prereqs?.length ? `<div class="small">🔒 ต้องทำก่อน: ${f.prereqs.map(id => esc(fname(id))).join(', ')}</div>` : ''}
            ${f.exclusive?.length ? `<div class="small">⛔ ขัดแย้งกับ: ${f.exclusive.map(id => esc(fname(id))).join(', ')}</div>` : ''}
            ${effListHTML(c, f.effects)}
            <div class="bc-actions">
              ${st === 'available' ? `<button class="primary" data-act="focusStart" data-id="${f.id}">▶ เริ่ม</button>` : ''}
              ${st === 'active' ? `<button data-act="focusCancel" data-id="${f.id}">⏹ ยกเลิก</button>` : ''}
              ${st === 'active' || st === 'available' ? `<button data-act="focusComplete" data-id="${f.id}" title="ตั้งเป็นสำเร็จทันที">✔ สำเร็จทันที</button>` : ''}
              ${st === 'done' ? `<button data-act="focusReset" data-id="${f.id}">↺ ยกเลิกผล</button>` : ''}
              <button data-act="polEdit" data-type="focus" data-id="${f.id}">✏️</button><button class="danger" data-act="polDel" data-type="focus" data-id="${f.id}">🗑</button>
            </div></div>`;
        }).join('')}</div>`).join('') : '<div class="muted">ยังไม่มี Focus</div>'}
      </div>`;
  },

  notes(c) {
    return `<div class="two-col">
      <div class="card"><h3>📝 บันทึกอิสระ</h3>
        <textarea rows="16" data-bind="notes" placeholder="นโยบาย, แผนระยะยาว, ข้อตกลงกับ AI, ฯลฯ">${esc(c.notes)}</textarea></div>
      <div class="card"><h3>📜 ประวัติเหตุการณ์ <span><button data-act="logAdd">+ เพิ่มเหตุการณ์</button> <button class="danger" data-act="logClear">ล้าง</button></span></h3>
        ${c.log.length ? `<ul class="log">${c.log.map(l => `<li><span class="t">ตา ${l.turn}</span>${esc(l.text)}</li>`).join('')}</ul>` : '<div class="muted">ยังไม่มีเหตุการณ์</div>'}
      </div></div>
      <div class="card"><h3>⭐ ปรับ City Rating</h3>
        <label class="field" style="max-width:260px"><span>โบนัส/บทลงโทษ (ปรับเอง)</span><input type="number" step="any" data-bind="ratingBonus" data-type="num" value="${c.ratingBonus}"></label></div>`;
  },
};

function historyTable(c, rowFn, heads) {
  const rows = c.reports.slice(-12).reverse();
  if (!rows.length) return '<div class="muted">ยังไม่มีประวัติ (จะเริ่มบันทึกเมื่อกด "ตาต่อไป")</div>';
  return `<table><thead><tr><th>จบตา</th>${heads.map(h => `<th class="num">${h}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r => `<tr><td>${r.turn}</td>${rowFn(r).map(v => `<td class="num">${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function structuresPage(c, k, kind) {
  const K = KIND[kind];
  const list = c[kind];
  const totalUp = {};
  const totalProd = {};
  for (const b of list) {
    for (const [rid, a] of Object.entries(b.upkeep || {})) totalUp[rid] = r2((totalUp[rid] || 0) + a * num(b.count));
    for (const [rid, a] of Object.entries(b.production || {})) totalProd[rid] = r2((totalProd[rid] || 0) + a * num(b.count));
  }
  const isB = kind === 'buildings';
  return `<div class="toolbar">
      <button class="primary" data-act="structNew" data-kind="${kind}">+ เพิ่ม${K.label}แบบใหม่</button>
      <span class="spacer"></span>
      <span class="chip">รวม <b>${fmt(isB ? k.bcount : k.ucount)}</b> ${K.unit}</span>
      ${isB ? '' : `<span class="chip">พลังรบรวม <b>${fmt(k.strength)}</b></span>`}
    </div>
    <div class="two-col" style="margin-bottom:14px">
      <div class="card"><h3>💸 Upkeep รวมต่อตา</h3>${resChips(c, totalUp)}</div>
      <div class="card"><h3>📦 ผลผลิตรวมต่อตา</h3>${resChips(c, totalProd)}</div>
    </div>
    ${list.length ? `<div class="bgrid">${list.map(b => `
      <div class="bcard">
        <div class="bc-head"><b>${esc(b.name)}</b>${b.category ? `<span class="tag">${esc(b.category)}</span>` : ''}<span class="bc-count">×${fmt(b.count)}</span></div>
        ${b.note ? `<div class="small muted">${esc(b.note)}</div>` : ''}
        <div class="bc-row"><span>ค่า${K.build}/${K.unit}</span>${resChips(c, b.cost, 1, true)}</div>
        <div class="bc-row"><span>Upkeep/${K.unit}/ตา</span>${resChips(c, b.upkeep)}</div>
        <div class="bc-row"><span>ผลผลิต/${K.unit}/ตา</span>${resChips(c, b.production)}</div>
        ${isB ? `<div class="bc-row"><span>ที่อยู่อาศัย</span><span>${fmt(b.housing)} คน/หลัง (รวม ${fmt(num(b.housing) * num(b.count))})</span></div>`
              : `<div class="bc-row"><span>พลังรบ</span><span>${fmt(b.strength)}/หน่วย (รวม ${fmt(num(b.strength) * num(b.count))})</span></div>`}
        ${num(b.happiness) ? `<div class="bc-row"><span>ความสุข</span><span class="${cls(b.happiness)}">${fmtS(b.happiness)}/${K.unit}</span></div>` : ''}
        <div class="bc-actions">
          <button class="primary" data-act="buildOpen" data-kind="${kind}" data-id="${b.id}">🔨 ${K.build}</button>
          <button data-act="demolish" data-kind="${kind}" data-id="${b.id}" ${num(b.count) <= 0 ? 'disabled' : ''}>${K.remove}</button>
          ${isB && isFactory(b) ? `<button data-act="page" data-id="production">🏭 ผลิต (${(b.recipes || []).length} สูตร)</button>` : ''}
          <button data-act="structEdit" data-kind="${kind}" data-id="${b.id}">✏️ แก้ไข</button>
          <button class="danger" data-act="structDel" data-kind="${kind}" data-id="${b.id}">🗑</button>
        </div>
      </div>`).join('')}</div>` : `<div class="empty">ยังไม่มี${K.label} — กด "+ เพิ่ม${K.label}แบบใหม่" เพื่อกำหนดค่าสร้าง, Upkeep และผลผลิต</div>`}`;
}

/* ---------------- Modal ---------------- */
function openModal({ title, body, buttons = [], onMount, wide = false }) {
  const dlg = $('#modal');
  dlg.onclick = null; dlg.oninput = null; dlg.onchange = null;
  dlg.className = wide ? 'wide' : '';
  dlg.innerHTML = `<div class="m-head"><h3>${esc(title)}</h3><button type="button" class="m-x" aria-label="ปิด">×</button></div>
    <div class="m-body">${body}</div><div class="m-foot"></div>`;
  const foot = $('.m-foot', dlg);
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = b.cls || ''; btn.textContent = b.label;
    btn.addEventListener('click', () => { if (b.onClick && b.onClick(dlg) === false) return; dlg.close(); });
    foot.append(btn);
  }
  $('.m-x', dlg).addEventListener('click', () => dlg.close());
  if (!dlg.open) dlg.showModal();
  onMount && onMount(dlg);
  const first = $('.m-body input:not([readonly]), .m-body select, .m-body textarea:not([readonly])', dlg);
  first?.focus();
  return dlg;
}

function toast(msg, err = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 2800);
}

/* ---------------- Resource name resolve ---------------- */
function resolveRes(c, name) {
  const n = String(name).trim();
  if (!n) return null;
  let r = c.resources.find(x => x.name.toLowerCase() === n.toLowerCase() || x.id === n);
  if (!r) {
    r = { id: uid('r'), name: n, category: 'อื่นๆ', icon: '📦', value: 1, amount: 0, note: '' };
    c.resources.push(r);
    toast(`เพิ่มทรัพยากรใหม่: ${n}`);
  }
  return r.id;
}
const rowHTML = (name = '', amt = '') => `<div class="rrow"><input class="rr-name" list="resNames" value="${esc(name)}" placeholder="ชื่อทรัพยากร (พิมพ์ชื่อใหม่ = สร้างใหม่)"><input class="rr-amt" type="number" step="any" value="${amt}" placeholder="จำนวน"><button type="button" class="rr-del" title="ลบแถว">×</button></div>`;
const rsetHTML = (c, key, legend, map) => `<fieldset class="rset" data-set="${key}"><legend>${legend}</legend>
  <div class="rrows">${Object.entries(map || {}).map(([rid, a]) => rowHTML(resName(c, rid), a)).join('')}</div>
  <div><button type="button" class="rr-add">+ เพิ่มทรัพยากร</button></div></fieldset>`;
function readSet(c, dlg, key) {
  const out = {};
  for (const row of $$(`[data-set="${key}"] .rrow`, dlg)) {
    const name = $('.rr-name', row).value; const amt = num($('.rr-amt', row).value);
    if (!name.trim() || !amt) continue;
    const id = resolveRes(c, name);
    out[id] = r2((out[id] || 0) + amt);
  }
  return out;
}

/* ---------------- Dialogs ---------------- */
function structEditor(kind, id) {
  const c = cur(); const K = KIND[kind]; const isB = kind === 'buildings';
  const b = id ? c[kind].find(x => x.id === id) : { name: '', category: '', count: 0, cost: {}, upkeep: {}, production: {}, housing: 0, happiness: 0, strength: 0, note: '' };
  openModal({
    title: id ? `แก้ไข: ${b.name}` : `เพิ่ม${K.label}แบบใหม่`, wide: true,
    body: `<datalist id="resNames">${c.resources.map(r => `<option value="${esc(r.name)}">`).join('')}</datalist>
      <div class="form-grid">
        <label class="field"><span>ชื่อ</span><input id="sName" value="${esc(b.name)}" placeholder="${isB ? 'เช่น บ้านไม้, เหมืองเหล็ก' : 'เช่น ทหารราบ, นักธนู'}"></label>
        <label class="field"><span>หมวด</span><input id="sCat" value="${esc(b.category)}" placeholder="${isB ? 'เช่น ที่อยู่อาศัย, การผลิต' : 'เช่น ราบ, ม้า'}"></label>
        <label class="field"><span>จำนวนที่มีอยู่ (แก้ตรงนี้จะไม่หักทรัพยากร)</span><input id="sCount" type="number" value="${b.count}"></label>
        ${isB ? `<label class="field"><span>ที่อยู่อาศัย (คน/หลัง)</span><input id="sHousing" type="number" step="any" value="${b.housing || 0}"></label>`
              : `<label class="field"><span>พลังรบ/หน่วย</span><input id="sStrength" type="number" step="any" value="${b.strength || 0}"></label>`}
        <label class="field"><span>ความสุข (+/− ต่อ${K.unit})</span><input id="sHappy" type="number" step="any" value="${b.happiness || 0}"></label>
      </div>
      <label class="field"><span>คำอธิบาย</span><input id="sNote" value="${esc(b.note)}"></label>
      ${isB ? `<label class="chk"><input type="checkbox" id="sFactory" ${isFactory(b) ? 'checked' : ''}> 🏭 โรงงานผลิต (แสดงในแท็บ "การผลิต" เพื่อใส่สูตรและผลิตทันที)</label>` : ''}
      ${rsetHTML(c, 'cost', `💰 ค่า${K.build} (ต่อ 1 ${K.unit}) — หักทันทีเมื่อกด${K.build}`, b.cost)}
      ${rsetHTML(c, 'upkeep', `💸 Upkeep ต่อ${K.unit}ต่อตา — หักตอนจบตา`, b.upkeep)}
      ${rsetHTML(c, 'production', `📦 ผลผลิตต่อ${K.unit}ต่อตา — ได้ตอนจบตา`, b.production)}`,
    onMount(dlg) {
      dlg.onclick = e => {
        if (e.target.closest('.rr-add')) {
          const rows = $('.rrows', e.target.closest('.rset'));
          rows.insertAdjacentHTML('beforeend', rowHTML());
          $('.rrow:last-child .rr-name', rows).focus();
        } else if (e.target.closest('.rr-del')) e.target.closest('.rrow').remove();
      };
    },
    buttons: [
      { label: 'ยกเลิก' },
      {
        label: '💾 บันทึก', cls: 'primary', onClick(dlg) {
          const name = $('#sName', dlg).value.trim();
          if (!name) { toast('กรุณาใส่ชื่อ', true); return false; }
          Object.assign(b, {
            name, category: $('#sCat', dlg).value.trim(), count: Math.max(0, num($('#sCount', dlg).value)),
            happiness: num($('#sHappy', dlg).value), note: $('#sNote', dlg).value.trim(),
            cost: readSet(c, dlg, 'cost'), upkeep: readSet(c, dlg, 'upkeep'), production: readSet(c, dlg, 'production'),
          });
          if (isB) { b.housing = num($('#sHousing', dlg).value); b.factory = $('#sFactory', dlg).checked; b.recipes ??= []; } else b.strength = num($('#sStrength', dlg).value);
          if (!id) { b.id = uid(isB ? 'b' : 'u'); c[kind].push(b); addLog(c, `เพิ่ม${K.label}แบบใหม่: ${name}`); }
          commit();
        },
      },
    ],
  });
}

function buildDialog(kind, id) {
  const c = cur(); const K = KIND[kind];
  const b = c[kind].find(x => x.id === id); if (!b) return;
  openModal({
    title: `${K.build} ${b.name}`,
    body: `<div class="toolbar" style="margin:0"><label class="field"><span>จำนวน (${K.unit})</span><input id="bq" type="number" min="1" value="1"></label>
        <div class="quick" style="align-self:flex-end">${[1, 5, 10, 50, 100].map(n => `<button type="button" data-q="${n}">${n}</button>`).join('')}</div></div>
      <div id="bcost"></div>
      <label class="chk"><input type="checkbox" id="bfree"> เพิ่มจำนวนโดยไม่หักทรัพยากร (เช่น ได้มาฟรี / ยึดมา)</label>
      <label class="chk"><input type="checkbox" id="bneg"> อนุญาตให้ทรัพยากรติดลบ</label>`,
    onMount(dlg) {
      const upd = () => {
        const q = Math.max(0, Math.floor(num($('#bq', dlg).value)));
        const rows = Object.entries(b.cost || {});
        $('#bcost', dlg).innerHTML = rows.length ? `<table><thead><tr><th>ทรัพยากร</th><th class="num">ต้องใช้</th><th class="num">มีอยู่</th><th class="num">คงเหลือ</th></tr></thead><tbody>
          ${rows.map(([rid, a]) => { const have = num(getRes(c, rid)?.amount); const left = r2(have - a * q);
            return `<tr><td>${resIcon(c, rid)} ${esc(resName(c, rid))}</td><td class="num">${fmt(a * q)}</td><td class="num">${fmt(have)}</td><td class="num ${left < 0 ? 'neg' : 'pos'}"><b>${fmt(left)}</b></td></tr>`; }).join('')}
          </tbody></table>` : '<div class="muted">ไม่มีค่าใช้จ่าย</div>';
      };
      dlg.oninput = upd;
      dlg.onclick = e => { const q = e.target.dataset?.q; if (q) { $('#bq', dlg).value = q; upd(); } };
      upd();
    },
    buttons: [
      { label: 'ยกเลิก' },
      {
        label: `🔨 ${K.build}`, cls: 'primary', onClick(dlg) {
          const q = Math.floor(num($('#bq', dlg).value));
          if (q <= 0) { toast('จำนวนต้องมากกว่า 0', true); return false; }
          const free = $('#bfree', dlg).checked;
          if (!free) {
            const lack = Object.entries(b.cost || {}).filter(([rid, a]) => num(getRes(c, rid)?.amount) < a * q);
            if (lack.length && !$('#bneg', dlg).checked) {
              toast('ทรัพยากรไม่พอ: ' + lack.map(([rid]) => resName(c, rid)).join(', '), true); return false;
            }
            for (const [rid, a] of Object.entries(b.cost || {})) { const r = getRes(c, rid); if (r) r.amount = r2(num(r.amount) - a * q); }
          }
          b.count = num(b.count) + q;
          const costTxt = free ? 'ไม่หักทรัพยากร' : Object.entries(b.cost || {}).map(([rid, a]) => `${resName(c, rid)} ${fmt(a * q)}`).join(', ') || 'ฟรี';
          addLog(c, `${K.build} ${b.name} ×${q} (ใช้: ${costTxt}) → มีทั้งหมด ${b.count}`);
          commit(); toast(`${K.build} ${b.name} ×${q} แล้ว`);
        },
      },
    ],
  });
}

function resEditor(id) {
  const c = cur();
  const r = id ? getRes(c, id) : { name: '', icon: '📦', category: 'อื่นๆ', value: 1, amount: 0, note: '' };
  const cats = [...new Set([...CAT_ORDER, ...c.resources.map(x => x.category)])];
  openModal({
    title: id ? `แก้ไขทรัพยากร: ${r.name}` : 'เพิ่มประเภททรัพยากร',
    body: `<datalist id="catList">${cats.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="form-grid">
        <label class="field"><span>ชื่อ</span><input id="rName" value="${esc(r.name)}" placeholder="เช่น มรกต, ขนสัตว์"></label>
        <label class="field"><span>ไอคอน (emoji)</span><input id="rIcon" value="${esc(r.icon)}"></label>
        <label class="field"><span>หมวด</span><input id="rCat" list="catList" value="${esc(r.category)}"></label>
        <label class="field"><span>มูลค่าต่อหน่วย (ใช้คิด Rating)</span><input id="rVal" type="number" step="any" value="${r.value}"></label>
        ${id ? '' : `<label class="field"><span>จำนวนเริ่มต้น</span><input id="rAmt" type="number" step="any" value="0"></label>`}
      </div>
      <label class="field"><span>หมายเหตุ</span><input id="rNote" value="${esc(r.note)}"></label>`,
    buttons: [{ label: 'ยกเลิก' }, {
      label: '💾 บันทึก', cls: 'primary', onClick(dlg) {
        const name = $('#rName', dlg).value.trim();
        if (!name) { toast('กรุณาใส่ชื่อ', true); return false; }
        if (c.resources.some(x => x !== r && x.name === name)) { toast('มีชื่อนี้อยู่แล้ว', true); return false; }
        Object.assign(r, { name, icon: $('#rIcon', dlg).value.trim() || '📦', category: $('#rCat', dlg).value.trim() || 'อื่นๆ', value: num($('#rVal', dlg).value), note: $('#rNote', dlg).value.trim() });
        if (!id) { r.id = uid('r'); r.amount = num($('#rAmt', dlg).value); c.resources.push(r); }
        commit();
      },
    }],
  });
}

function recipeEditor(bid, rcid) {
  const c = cur(); const b = c.buildings.find(x => x.id === bid); if (!b) return;
  b.recipes ??= [];
  const rc = rcid ? b.recipes.find(x => x.id === rcid) : { name: '', inputs: {}, outputs: {} };
  openModal({
    title: rcid ? `แก้ไขสูตร: ${rc.name}` : `เพิ่มสูตรผลิต (${b.name})`, wide: true,
    body: `<datalist id="resNames">${c.resources.map(r => `<option value="${esc(r.name)}">`).join('')}</datalist>
      <label class="field"><span>ชื่อสูตรผลิต</span><input id="rcpName" value="${esc(rc.name)}" placeholder="เช่น โม่ปูน, บดมะพร้าว, บดธัญพืช"></label>
      ${rsetHTML(c, 'inputs', '📥 วัตถุดิบที่ใช้ (ต่อ 1 ครั้ง)', rc.inputs)}
      ${rsetHTML(c, 'outputs', '📤 ผลผลิตที่ได้ (ต่อ 1 ครั้ง) — พิมพ์ชื่อใหม่เพื่อเพิ่มในคลังอัตโนมัติ', rc.outputs)}`,
    onMount(dlg) {
      dlg.onclick = e => {
        if (e.target.closest('.rr-add')) {
          const rows = $('.rrows', e.target.closest('.rset'));
          rows.insertAdjacentHTML('beforeend', rowHTML());
          $('.rrow:last-child .rr-name', rows).focus();
        } else if (e.target.closest('.rr-del')) e.target.closest('.rrow').remove();
      };
    },
    buttons: [
      { label: 'ยกเลิก' },
      {
        label: '💾 บันทึกสูตร', cls: 'primary', onClick(dlg) {
          const name = $('#rcpName', dlg).value.trim();
          if (!name) { toast('กรุณาใส่ชื่อสูตร', true); return false; }
          const inputs = readSet(c, dlg, 'inputs');
          const outputs = readSet(c, dlg, 'outputs');
          if (!Object.keys(outputs).length) { toast('กรุณาใส่ผลผลิตอย่างน้อย 1 อย่าง', true); return false; }
          Object.assign(rc, { name, inputs, outputs });
          if (!rcid) { rc.id = uid('rcp'); b.recipes.push(rc); }
          commit(); toast(`บันทึกสูตร "${name}" แล้ว`);
        },
      },
    ],
  });
}

function craftRecipe(c, bid, rcid, qty, allowNeg = false) {
  const b = c.buildings.find(x => x.id === bid);
  const rc = b?.recipes?.find(x => x.id === rcid);
  if (!b || !rc) return false;
  qty = Math.floor(num(qty));
  if (qty <= 0) { toast('จำนวนต้องมากกว่า 0', true); return false; }
  if (num(b.count) <= 0) { toast(`ยังไม่มี ${b.name} (จำนวนเป็น 0)`, true); return false; }
  const cap = num(b.craftCap) > 0 ? num(b.craftCap) * num(b.count) : 0;
  const used = num(b.craftedThisTurn);
  if (cap && used + qty > cap) { toast(`เกินกำลังผลิตตานี้ (เหลือ ${fmt(Math.max(0, cap - used))} ครั้ง)`, true); return false; }
  const lack = Object.entries(rc.inputs || {}).filter(([rid, a]) => num(getRes(c, rid)?.amount) < a * qty);
  if (lack.length && !allowNeg) {
    toast('วัตถุดิบไม่พอ: ' + lack.map(([rid]) => resName(c, rid)).join(', '), true);
    return false;
  }
  for (const [rid, a] of Object.entries(rc.inputs || {})) { const r = getRes(c, rid); if (r) r.amount = r2(num(r.amount) - a * qty); }
  for (const [rid, a] of Object.entries(rc.outputs || {})) { const r = getRes(c, rid); if (r) r.amount = r2(num(r.amount) + a * qty); }
  b.craftedThisTurn = used + qty;
  const inTxt = Object.entries(rc.inputs || {}).map(([rid, a]) => `${resName(c, rid)} ${fmt(a * qty)}`).join(', ');
  const outTxt = Object.entries(rc.outputs || {}).map(([rid, a]) => `${resName(c, rid)} ${fmt(a * qty)}`).join(', ');
  addLog(c, `ผลิต (${b.name}): ${rc.name} ×${qty}${inTxt ? ` [ใช้ ${inTxt}]` : ''} → ได้ ${outTxt}`);
  commit();
  toast(`ผลิต ${rc.name} ×${qty} แล้ว ✅`);
  return true;
}

function craftDialog(bid, rcid) {
  const c = cur(); const b = c.buildings.find(x => x.id === bid); const rc = b?.recipes?.find(x => x.id === rcid);
  if (!b || !rc) return;
  openModal({
    title: `🏭 ผลิต: ${rc.name} (${b.name})`,
    body: `<div class="toolbar" style="margin:0"><label class="field"><span>จำนวนครั้ง</span><input id="cq" type="number" min="1" value="1"></label>
        <div class="quick" style="align-self:flex-end">${[1, 5, 10, 50, 100, 1000].map(n => `<button type="button" data-q="${n}">${n}</button>`).join('')}</div></div>
      <div id="cprev"></div>
      <label class="chk"><input type="checkbox" id="cneg"> อนุญาตให้วัตถุดิบติดลบ</label>`,
    onMount(dlg) {
      const upd = () => {
        const q = Math.max(0, Math.floor(num($('#cq', dlg).value)));
        const inRows = Object.entries(rc.inputs || {}).map(([rid, a]) => {
          const have = num(getRes(c, rid)?.amount); const left = r2(have - a * q);
          return `<tr><td>📥 ${resIcon(c, rid)} ${esc(resName(c, rid))}</td><td class="num neg">−${fmt(a * q)}</td><td class="num">${fmt(have)}</td><td class="num ${left < 0 ? 'neg' : ''}"><b>${fmt(left)}</b></td></tr>`;
        }).join('');
        const outRows = Object.entries(rc.outputs || {}).map(([rid, a]) => {
          const have = num(getRes(c, rid)?.amount); const after = r2(have + a * q);
          return `<tr><td>📤 ${resIcon(c, rid)} ${esc(resName(c, rid))}</td><td class="num pos">+${fmt(a * q)}</td><td class="num">${fmt(have)}</td><td class="num pos"><b>${fmt(after)}</b></td></tr>`;
        }).join('');
        $('#cprev', dlg).innerHTML = `<table><thead><tr><th>ทรัพยากร</th><th class="num">เปลี่ยนแปลง</th><th class="num">มีอยู่</th><th class="num">หลังผลิต</th></tr></thead><tbody>${inRows}${outRows}</tbody></table>`;
      };
      dlg.oninput = upd;
      dlg.onclick = e => { const q = e.target.dataset?.q; if (q) { $('#cq', dlg).value = q; upd(); } };
      upd();
    },
    buttons: [
      { label: 'ยกเลิก' },
      { label: '🏭 ผลิตทันที', cls: 'primary', onClick(dlg) { return craftRecipe(c, bid, rcid, $('#cq', dlg).value, $('#cneg', dlg).checked); } },
    ],
  });
}

function cyEditor(id) {
  const cy = id ? getCy(id) : { name: '', symbol: '🪙', rate: 1, issuer: cur()?.id || '', note: '' };
  const isBase = id && id === state.baseCurrency;
  const issuers = [
    ['', 'ส่วนกลาง (ระหว่างประเทศ)'],
    ...state.cities.map(x => [x.id, `เมือง: ${x.name}`]),
    ...state.factions.map(f => [f.id, `ฝ่าย: ${f.name}`]),
  ];
  openModal({
    title: id ? `แก้ไขสกุลเงิน: ${cy.name}` : 'เพิ่มสกุลเงินใหม่',
    body: `<div class="form-grid">
        <label class="field"><span>ชื่อสกุลเงิน</span><input id="cyName" value="${esc(cy.name)}" placeholder="เช่น เหรียญทองแดงเหนือ, เงินดอลลาร์เมือง A"></label>
        <label class="field"><span>สัญลักษณ์ (emoji / ตัวอักษร)</span><input id="cySym" value="${esc(cy.symbol)}"></label>
        <label class="field"><span>ผู้ออกสกุลเงิน</span><select id="cyIss">${issuers.map(([v, l]) => `<option value="${v}" ${v === cy.issuer ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label class="field"><span>อัตราแลกเปลี่ยน (1 หน่วย = กี่ ${esc(baseCy().name)})</span><input id="cyRate" type="number" step="any" value="${cy.rate}" ${isBase ? 'disabled' : ''}></label>
      </div>
      <label class="field"><span>หมายเหตุ</span><input id="cyNote" value="${esc(cy.note || '')}"></label>
      ${isBase ? '<p class="hint">สกุลนี้เป็นเงินกลาง อัตราแลกเปลี่ยนจึงเท่ากับ 1 เสมอ</p>' : ''}`,
    buttons: [
      { label: 'ยกเลิก' },
      {
        label: '💾 บันทึก', cls: 'primary', onClick(dlg) {
          const name = $('#cyName', dlg).value.trim();
          if (!name) { toast('กรุณาใส่ชื่อสกุลเงิน', true); return false; }
          const rate = isBase ? 1 : num($('#cyRate', dlg).value);
          if (rate <= 0) { toast('อัตราแลกเปลี่ยนต้องมากกว่า 0', true); return false; }
          Object.assign(cy, { name, symbol: $('#cySym', dlg).value.trim() || '🪙', issuer: $('#cyIss', dlg).value, rate, note: $('#cyNote', dlg).value.trim() });
          if (!id) { cy.id = uid('cy'); cy.prevRate = rate; state.currencies.push(cy); }
          syncCurrencies(); commit(); toast(`บันทึกสกุลเงิน "${name}" แล้ว`);
        },
      },
    ],
  });
}

function effRowHTML(c, e = { type: 'happiness', param: '*', value: 0, text: '' }) {
  const ET = EFFECT_TYPES[e.type] || EFFECT_TYPES.happiness;
  const typeOpts = Object.entries(EFFECT_TYPES).map(([k, v]) => `<option value="${k}" ${k === e.type ? 'selected' : ''}>${esc(v.label)}</option>`).join('');
  let paramHTML = '';
  if (ET.param === 'res') {
    paramHTML = `<select class="ef-param"><option value="*">ทุกทรัพยากร</option>${c.resources.map(r => `<option value="${r.id}" ${r.id === e.param ? 'selected' : ''}>${r.icon} ${esc(r.name)}</option>`).join('')}</select>`;
  } else if (ET.param === 'target') {
    paramHTML = `<select class="ef-param"><option value="*">ทุกฝ่าย</option>${diploTargets(c).map(t => `<option value="${t.id}" ${t.id === e.param ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`;
  } else {
    paramHTML = `<span class="ef-param-empty"></span>`;
  }
  const valHTML = ET.text
    ? `<input class="ef-text" value="${esc(e.text || '')}" placeholder="ระบุผล เช่น ขุดแร่ได้มากขึ้น 15%">`
    : `<input class="ef-val" type="number" step="any" value="${num(e.value)}" placeholder="ค่า (+/−)">`;
  return `<div class="efrow"><select class="ef-type">${typeOpts}</select>${paramHTML}${valHTML}<button type="button" class="ef-del" title="ลบ">×</button></div>`;
}

function polEditor(type, id) {
  const c = cur(); const P = c.politics;
  const listKey = type === 'spirit' ? 'spirits' : type === 'policy' ? 'policies' : 'focuses';
  const titles = { spirit: 'จิตวิญญาณชาติ / บัฟ-ดีบัฟ', policy: 'นโยบาย', focus: 'National Focus' };
  const item = id ? P[listKey].find(x => x.id === id) : (
    type === 'spirit' ? { name: '', desc: '', turns: 0, effects: [] }
    : type === 'policy' ? { name: '', category: '', desc: '', duration: 0, ppCost: 0, cost: {}, effects: [], active: false, turnsLeft: 0 }
    : { name: '', branch: '', desc: '', turns: 3, prereqs: [], exclusive: [], effects: [], done: false }
  );
  const others = P.focuses.filter(f => f.id !== id);
  const extra = type === 'spirit'
    ? `<label class="field"><span>ระยะเวลา (ตา · 0 = ถาวร)</span><input id="pTurns" type="number" min="0" value="${num(item.turns)}"></label>`
    : type === 'policy'
    ? `<div class="form-grid">
        <label class="field"><span>หมวดนโยบาย</span><input id="pCat" value="${esc(item.category || '')}" placeholder="เช่น สิ่งแวดล้อม, เศรษฐกิจ, ทหาร"></label>
        <label class="field"><span>ระยะเวลา (ตา · 0 = จนกว่าจะยกเลิก)</span><input id="pDur" type="number" min="0" value="${num(item.duration)}"></label>
        <label class="field"><span>ค่าแต้มการเมือง (PP)</span><input id="pPP" type="number" step="any" min="0" value="${num(item.ppCost)}"></label>
      </div>${rsetHTML(c, 'cost', '💰 ค่าทรัพยากรเมื่อประกาศใช้', item.cost)}`
    : `<div class="form-grid">
        <label class="field"><span>สายพัฒนา (Branch)</span><input id="pBranch" value="${esc(item.branch || '')}" placeholder="เช่น เศรษฐกิจ, การทหาร, การทูต"></label>
        <label class="field"><span>จำนวนตาที่ใช้ทำ</span><input id="pFTurns" type="number" min="1" value="${num(item.turns) || 3}"></label>
      </div>
      ${others.length ? `<fieldset class="rset"><legend>🔒 ต้องทำ Focus เหล่านี้ก่อน (Prerequisites)</legend><div class="chips">${others.map(f => `<label class="chk"><input type="checkbox" class="f-pre" value="${f.id}" ${(item.prereqs || []).includes(f.id) ? 'checked' : ''}> ${esc(f.name)}</label>`).join('')}</div></fieldset>
      <fieldset class="rset"><legend>⛔ ขัดแย้งกับ Focus เหล่านี้ (เลือกได้ทางเดียว)</legend><div class="chips">${others.map(f => `<label class="chk"><input type="checkbox" class="f-exc" value="${f.id}" ${(item.exclusive || []).includes(f.id) ? 'checked' : ''}> ${esc(f.name)}</label>`).join('')}</div></fieldset>` : ''}`;

  openModal({
    title: id ? `แก้ไข${titles[type]}: ${item.name}` : `เพิ่ม${titles[type]}`, wide: true,
    body: `<datalist id="resNames">${c.resources.map(r => `<option value="${esc(r.name)}">`).join('')}</datalist>
      <label class="field"><span>ชื่อ</span><input id="pName" value="${esc(item.name)}" placeholder="${type === 'policy' ? 'เช่น นโยบายกำจัดขยะ, สำรองทรัพยากร' : type === 'focus' ? 'เช่น ปฏิรูปอุตสาหกรรม' : 'เช่น ขุดแร่เก่ง'}"></label>
      <label class="field"><span>คำอธิบาย</span><textarea id="pDesc" rows="2">${esc(item.desc || '')}</textarea></label>
      ${extra}
      <fieldset class="rset"><legend>✨ ผลกระทบ (Effects)</legend>
        <div id="efRows">${(item.effects || []).map(e => effRowHTML(c, e)).join('')}</div>
        <div><button type="button" id="efAdd">+ เพิ่มผลกระทบ</button></div>
      </fieldset>`,
    onMount(dlg) {
      dlg.onclick = e => {
        if (e.target.id === 'efAdd') $('#efRows', dlg).insertAdjacentHTML('beforeend', effRowHTML(c));
        else if (e.target.closest('.ef-del')) e.target.closest('.efrow').remove();
        else if (e.target.closest('.rr-add')) {
          const rows = $('.rrows', e.target.closest('.rset'));
          rows.insertAdjacentHTML('beforeend', rowHTML());
        } else if (e.target.closest('.rr-del')) e.target.closest('.rrow').remove();
      };
      dlg.onchange = e => {
        if (e.target.classList.contains('ef-type')) {
          const row = e.target.closest('.efrow');
          row.outerHTML = effRowHTML(c, { type: e.target.value, param: '*', value: 0, text: '' });
        }
      };
    },
    buttons: [
      { label: 'ยกเลิก' },
      {
        label: '💾 บันทึก', cls: 'primary', onClick(dlg) {
          const name = $('#pName', dlg).value.trim();
          if (!name) { toast('กรุณาใส่ชื่อ', true); return false; }
          const effects = $$('#efRows .efrow', dlg).map(row => {
            const t = $('.ef-type', row).value;
            const ET = EFFECT_TYPES[t];
            if (ET.text) return { type: t, text: $('.ef-text', row).value.trim() };
            return { type: t, param: $('.ef-param', row)?.value || '*', value: num($('.ef-val', row).value) };
          }).filter(e => EFFECT_TYPES[e.type].text ? e.text : e.value);

          item.name = name;
          item.desc = $('#pDesc', dlg).value.trim();
          item.effects = effects;
          if (type === 'spirit') item.turns = Math.max(0, Math.floor(num($('#pTurns', dlg).value)));
          else if (type === 'policy') {
            item.category = $('#pCat', dlg).value.trim();
            item.duration = Math.max(0, Math.floor(num($('#pDur', dlg).value)));
            item.ppCost = Math.max(0, num($('#pPP', dlg).value));
            item.cost = readSet(c, dlg, 'cost');
          } else {
            item.branch = $('#pBranch', dlg).value.trim();
            item.turns = Math.max(1, Math.floor(num($('#pFTurns', dlg).value)));
            item.prereqs = $$('.f-pre:checked', dlg).map(x => x.value);
            item.exclusive = $$('.f-exc:checked', dlg).map(x => x.value);
          }
          if (!id) { item.id = uid(type[0]); P[listKey].push(item); }
          commit(); toast(`บันทึก "${name}" แล้ว`);
        },
      },
    ],
  });
}

function textDialog(title, text, filename) {
  openModal({
    title, wide: true,
    body: `<textarea class="export-text" readonly>${esc(text)}</textarea>`,
    buttons: [
      { label: 'ปิด' },
      { label: '💾 ดาวน์โหลดไฟล์', onClick() { download(filename, text); return false; } },
      { label: '📋 คัดลอก', cls: 'primary', onClick(dlg) { copyText(text, $('.export-text', dlg)); return false; } },
    ],
  });
}

function copyText(text, ta) {
  const fallback = () => {
    if (ta) { ta.select(); try { document.execCommand('copy'); toast('คัดลอกแล้ว ✅'); return; } catch { /* ignore */ } }
    toast('คัดลอกไม่สำเร็จ กรุณาเลือกข้อความแล้วกด Ctrl+C', true);
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => toast('คัดลอกแล้ว ✅'), fallback);
  else fallback();
}
function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('ดาวน์โหลดแล้ว: ' + filename);
}
const safeFile = s => String(s || 'city').replace(/[\\/:*?"<>|\s]+/g, '_');

/* ---------------- Export for AI ---------------- */
function exportCityAI(c) {
  const k = compute(c);
  const named = m => Object.fromEntries(Object.entries(m || {}).filter(([, a]) => a).map(([id, a]) => [resName(c, id), a]));
  const structs = list => list.map(b => ({
    name: b.name, category: b.category || undefined, count: num(b.count),
    costEach: named(b.cost), upkeepEachPerTurn: named(b.upkeep), productionEachPerTurn: named(b.production),
    housingEach: b.housing || undefined, strengthEach: b.strength || undefined, happinessEach: b.happiness || undefined, note: b.note || undefined,
    recipes: b.recipes?.length ? b.recipes.map(rc => ({ name: rc.name, inputsEach: named(rc.inputs), outputsEach: named(rc.outputs) })) : undefined,
    craftCapacityPerTurn: b.recipes?.length ? (num(b.craftCap) ? num(b.craftCap) * num(b.count) : 'unlimited') : undefined,
  }));
  return {
    city: c.name, ruler: c.ruler || undefined, turn: state.turn, description: c.description || undefined,
    terrain: Object.fromEntries(c.terrain.filter(t => t.label.trim()).map(t => [t.label, t.value])),
    population: {
      total: num(c.population.total), housingCapacity: k.housing, housingLimitsGrowth: !!c.population.housingCap,
      growthRatePercent: num(c.population.growthRate), expectedChangeNextTurn: k.popDelta, reason: k.popReason,
      foodPerCapita: num(c.population.foodPerCapita), medicinePerCapita: num(c.population.medPerCapita),
    },
    happiness: { total: k.happiness.total, status: happyLabel(k.happiness.total), breakdown: Object.fromEntries(k.happiness.items.map(i => [i.src, i.amt])) },
    resources: Object.fromEntries(sortedResources(c).map(r => {
      const x = k.res[r.id];
      return [r.name, { amount: r2(r.amount), gainPerTurn: x.gain, lossPerTurn: x.loss, netPerTurn: x.net, nextTurn: x.next }];
    })),
    buildings: structs(c.buildings),
    military: { totalStrength: k.strength, units: structs(c.units) },
    taxes: c.taxes.map(t => ({ name: t.name, enabled: !!t.enabled, type: t.type === 'per_capita' ? 'per capita' : 'flat per turn', rate: num(t.rate), collectedAs: resName(c, t.resId), incomePerTurn: k.taxItems.find(x => x.id === t.id)?.amount ?? 0, happinessEffect: num(t.happiness) })),
    recurringPerTurn: c.recurring.map(r => ({ name: r.name, resource: resName(c, r.resId), amount: num(r.amount) })),
    diplomacy: Object.fromEntries(diploTargets(c).map(t => { const r = rel(c, t.id); return [t.name, { relation: num(r.value), status: r.status, note: r.note || undefined }]; })),
    currency: {
      base: baseCy().name, local: getCy(c.localCurrency)?.name,
      rates: Object.fromEntries(state.currencies.map(cy => [cy.name, {
        valueInBase: num(cy.rate), issuer: issuerName(cy.issuer),
        changeSinceLastTurnPercent: num(cy.prevRate) && cy.id !== state.baseCurrency ? r2((num(cy.rate) - num(cy.prevRate)) / num(cy.prevRate) * 100) : undefined,
      }])),
    },
    politics: (() => {
      const P = c.politics; const cf = P.focuses.find(f => f.id === P.currentFocus);
      const ef = list => (list || []).map(e => effectText(c, e));
      return {
        government: P.government || undefined, ideology: P.ideology || undefined, leader: P.leader || undefined,
        stability: k.stability, politicalPower: num(P.pp), politicalPowerPerTurn: k.ppGain,
        nationalSpirits: P.spirits.map(s => ({ name: s.name, description: s.desc || undefined, effects: ef(s.effects), turnsLeft: num(s.turns) || 'permanent' })),
        activePolicies: P.policies.filter(p => p.active).map(p => ({ name: p.name, category: p.category || undefined, description: p.desc || undefined, effects: ef(p.effects), turnsLeft: num(p.turnsLeft) || undefined })),
        availablePolicies: P.policies.filter(p => !p.active).map(p => ({ name: p.name, cost: named(p.cost), politicalPowerCost: num(p.ppCost) || undefined, effects: ef(p.effects) })),
        nationalFocus: {
          current: cf ? { name: cf.name, progress: `${P.focusProgress}/${cf.turns}`, effectsOnComplete: ef(cf.effects) } : null,
          completed: P.focuses.filter(f => f.done).map(f => f.name),
          available: P.focuses.filter(f => focusState(P, f) === 'available').map(f => ({ name: f.name, turns: num(f.turns), effects: ef(f.effects) })),
        },
      };
    })(),
    cityRating: { total: k.rating.total, breakdown: Object.fromEntries(k.rating.items.map(i => [i.src, i.amt])) },
    warnings: warnings(c, k),
    notes: c.notes || undefined,
    recentEvents: c.log.slice(0, 15).map(l => `[ตา ${l.turn}] ${l.text}`),
  };
}
function exportResources(c) {
  const k = compute(c);
  return {
    city: c.name, turn: state.turn,
    resources: Object.fromEntries(sortedResources(c).map(r => [r.name, r2(r.amount)])),
    perTurn: Object.fromEntries(sortedResources(c).map(r => [r.name, { gain: k.res[r.id].gain, loss: k.res[r.id].loss, net: k.res[r.id].net }])),
  };
}
function exportDialog() {
  const c = cur();
  const make = scope => {
    if (scope === 'all') return JSON.stringify({ project: state.projectName, turn: state.turn, cities: state.cities.map(exportCityAI) }, null, 2);
    if (scope === 'res') return JSON.stringify(exportResources(c), null, 2);
    return JSON.stringify(exportCityAI(c), null, 2);
  };
  let scope = 'city';
  openModal({
    title: '🤖 Export ข้อมูลให้ AI', wide: true,
    body: `<div class="toolbar" style="margin:0">
        <label class="chk"><input type="radio" name="sc" value="city" checked> เมืองนี้ (ทั้งหมด)</label>
        <label class="chk"><input type="radio" name="sc" value="res"> เมืองนี้ (ทรัพยากรเท่านั้น)</label>
        <label class="chk"><input type="radio" name="sc" value="all"> ทุกเมือง</label></div>
      <textarea class="export-text" readonly>${esc(make(scope))}</textarea>`,
    onMount(dlg) {
      dlg.onchange = e => { if (e.target.name === 'sc') { scope = e.target.value; $('.export-text', dlg).value = make(scope); } };
    },
    buttons: [
      { label: 'ปิด' },
      { label: '💾 ดาวน์โหลด .json', onClick() { download(`${safeFile(scope === 'all' ? state.projectName : c.name)}_turn${state.turn}${scope === 'res' ? '_resources' : ''}.json`, make(scope)); return false; } },
      { label: '📋 คัดลอก', cls: 'primary', onClick(dlg) { copyText(make(scope), $('.export-text', dlg)); return false; } },
    ],
  });
}

function dataMenu() {
  const c = cur();
  const stack = undoStack();
  openModal({
    title: '⚙️ ข้อมูล / Backup',
    body: `<div class="card" style="margin:0"><h3>💾 Backup ทั้งโปรเจ็ค (นำเข้ากลับได้)</h3>
        <p class="hint">ข้อมูลบันทึกอัตโนมัติในเบราว์เซอร์นี้ (localStorage) แนะนำให้ดาวน์โหลด backup เก็บไว้เป็นระยะ</p>
        <div class="toolbar" style="margin:0"><button type="button" id="bkDl" class="primary">⬇ ดาวน์โหลด Backup</button><button type="button" id="bkCopy">📋 คัดลอก Backup</button></div></div>
      <div class="card" style="margin:0"><h3>📥 นำเข้า Backup</h3>
        <input type="file" id="bkFile" accept=".json,application/json">
        <textarea id="bkPaste" rows="3" placeholder="หรือวาง JSON ของ backup ที่นี่"></textarea>
        <div><button type="button" id="bkImport">นำเข้า (แทนที่ข้อมูลปัจจุบัน)</button></div></div>
      <div class="card" style="margin:0"><h3>↩ ย้อนกลับ</h3>
        <p class="hint">${stack.length ? `ล่าสุด: "${esc(stack[stack.length - 1].label)}" (${esc(stack[stack.length - 1].at)}) · เก็บไว้ ${stack.length} จุด` : 'ยังไม่มีจุดย้อนกลับ (สร้างอัตโนมัติก่อนกดตาต่อไป/ลบเมือง/นำเข้า)'}</p>
        <button type="button" id="bkUndo" ${stack.length ? '' : 'disabled'}>↩ ย้อนกลับ 1 ขั้น</button></div>
      <div class="card" style="margin:0"><h3>🏙️ เมืองนี้: ${esc(c?.name)}</h3>
        <div class="toolbar" style="margin:0"><button type="button" id="cDup">📄 ทำสำเนาเมือง</button><button type="button" id="cDel" class="danger">🗑 ลบเมืองนี้</button>
        <button type="button" id="allReset" class="danger">⚠ ล้างข้อมูลทั้งหมด</button></div></div>`,
    onMount(dlg) {
      const backup = () => JSON.stringify(state, null, 2);
      $('#bkDl', dlg).onclick = () => download(`${safeFile(state.projectName)}_backup_turn${state.turn}.json`, backup());
      $('#bkCopy', dlg).onclick = () => copyText(backup());
      $('#bkFile', dlg).onchange = async e => { const f = e.target.files[0]; if (f) $('#bkPaste', dlg).value = await f.text(); };
      $('#bkImport', dlg).onclick = () => {
        const data = safeParse($('#bkPaste', dlg).value);
        if (!data || !Array.isArray(data.cities)) return toast('ไฟล์ไม่ถูกต้อง (ต้องเป็นไฟล์ Backup)', true);
        if (!confirm('นำเข้าจะแทนที่ข้อมูลปัจจุบันทั้งหมด ดำเนินการต่อ?')) return;
        pushUndo('ก่อนนำเข้า backup');
        state = data; normalizeState(); commit(); dlg.close(); toast('นำเข้าสำเร็จ ✅');
      };
      $('#bkUndo', dlg).onclick = () => { if (confirm('ย้อนกลับไปยังจุดก่อนหน้า?')) { dlg.close(); undo(); } };
      $('#cDup', dlg).onclick = () => {
        const copy = JSON.parse(JSON.stringify(c)); copy.id = uid('c'); copy.name = c.name + ' (สำเนา)'; copy.relations = {};
        state.cities.push(copy); state.activeCityId = copy.id; commit(); dlg.close();
      };
      $('#cDel', dlg).onclick = () => { dlg.close(); closeCity(c.id); };
      $('#allReset', dlg).onclick = () => {
        if (!confirm('ล้างข้อมูลทั้งหมดและเริ่มใหม่? (ย้อนกลับได้จากเมนูนี้)')) return;
        pushUndo('ก่อนล้างข้อมูลทั้งหมด');
        localStorage.removeItem(STORE_KEY); load(); commit(); dlg.close();
      };
    },
    buttons: [{ label: 'ปิด' }],
  });
}

function closeCity(id) {
  const c = state.cities.find(x => x.id === id); if (!c) return;
  if (!confirm(`ลบเมือง "${c.name}" ? (ย้อนกลับได้จากเมนู ข้อมูล/Backup)`)) return;
  pushUndo(`ก่อนลบเมือง ${c.name}`);
  const i = state.cities.indexOf(c);
  state.cities.splice(i, 1);
  state.cities.forEach(x => delete x.relations[id]);
  if (state.activeCityId === id) state.activeCityId = state.cities[Math.max(0, i - 1)]?.id ?? null;
  commit();
}

/* ---------------- Next turn ---------------- */
function nextTurnDialog() {
  if (!state.cities.length) return toast('ยังไม่มีเมือง', true);
  const rows = state.cities.map(c => {
    const k = compute(c);
    const m = k.res.money, f = k.res.food;
    const w = warnings(c, k);
    return `<tr><td><span style="color:${esc(c.color)}">●</span> <b>${esc(c.name)}</b></td>
      <td class="num ${cls(k.popDelta)}">${fmtS(k.popDelta)}</td>
      <td class="num ${cls(m?.net)}">${m ? fmtS(m.net) : '–'}</td>
      <td class="num ${cls(f?.net)}">${f ? fmtS(f.net) : '–'}</td>
      <td class="small warnc">${w.map(esc).join('<br>') || '<span class="muted">–</span>'}</td></tr>`;
  }).join('');
  openModal({
    title: `⏭ จบตาที่ ${state.turn} → เริ่มตาที่ ${state.turn + 1}`, wide: true,
    body: `<p class="hint" style="margin:0">เมื่อยืนยัน ทุกเมืองจะ: เก็บภาษี · ได้ผลผลิต · จ่าย Upkeep · รับ/จ่ายรายการประจำตา · ประชากรบริโภคอาหาร/ยา · ประชากรเปลี่ยนแปลง · ปัจจัยความสุขชั่วคราวลดลง 1 ตา</p>
      <div class="table-wrap"><table><thead><tr><th>เมือง</th><th class="num">ประชากร</th><th class="num">เงินตรา</th><th class="num">อาหาร</th><th>คำเตือน</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint" style="margin:0">ระบบจะสร้างจุดย้อนกลับไว้ก่อน (ย้อนได้ที่ ⚙️ ข้อมูล / Backup)</p>`,
    buttons: [{ label: 'ยกเลิก' }, { label: '⏭ ยืนยัน ตาต่อไป', cls: 'primary', onClick: () => { doNextTurn(); } }],
  });
}

function doNextTurn() {
  pushUndo(`ก่อนจบตาที่ ${state.turn}`);
  const ending = state.turn;
  for (const c of state.cities) {
    const k = compute(c);
    for (const r of c.resources) r.amount = k.res[r.id].next;
    const popBefore = num(c.population.total);
    c.population.total = Math.max(0, popBefore + k.popDelta);
    // reset factory crafting counters
    for (const b of c.buildings) b.craftedThisTurn = 0;
    // politics: PP, spirits, policies, focus, diplomacy effects
    const P = c.politics;
    P.pp = r2(num(P.pp) + k.ppGain);
    P.spirits = P.spirits.filter(s => {
      if (!num(s.turns)) return true;
      s.turns = num(s.turns) - 1;
      if (s.turns <= 0) { addLog(c, `จิตวิญญาณ/บัฟ "${s.name}" หมดอายุ`); return false; }
      return true;
    });
    for (const p of P.policies) {
      if (p.active && num(p.turnsLeft) > 0) {
        p.turnsLeft = num(p.turnsLeft) - 1;
        if (p.turnsLeft <= 0) { p.active = false; addLog(c, `นโยบาย "${p.name}" ครบกำหนดเวลา`); }
      }
    }
    if (P.currentFocus) {
      const cf = P.focuses.find(f => f.id === P.currentFocus);
      if (cf) {
        P.focusProgress = num(P.focusProgress) + 1;
        if (P.focusProgress >= num(cf.turns)) {
          cf.done = true; P.currentFocus = null; P.focusProgress = 0;
          addLog(c, `🎯 National Focus สำเร็จ: ${cf.name}`);
        }
      } else { P.currentFocus = null; P.focusProgress = 0; }
    }
    for (const t of diploTargets(c)) {
      const fx = sumBy(k.effs.filter(e => e.type === 'relation' && (!e.param || e.param === '*' || e.param === t.id)), e => num(e.value));
      if (fx) { const r = rel(c, t.id); r.value = clamp(r2(num(r.value) + fx), -100, 100); }
    }
    // happiness factors expire
    c.happiness.factors = c.happiness.factors.filter(f => {
      if (!num(f.turns)) return true;
      f.turns = num(f.turns) - 1;
      if (f.turns <= 0) { addLog(c, `ปัจจัยความสุข "${f.name}" หมดอายุ`); return false; }
      return true;
    });
    const changes = c.resources.filter(r => k.res[r.id].net).map(r => `${r.name} ${fmtS(k.res[r.id].net)}`);
    addLog(c, `จบตา ${ending}: ${changes.join(', ') || 'ไม่มีการเปลี่ยนแปลงทรัพยากร'} · ประชากร ${fmtS(k.popDelta)} (${k.popReason})`);
    const neg = c.resources.filter(r => num(r.amount) < 0);
    if (neg.length) addLog(c, `⚠ ขาดแคลน: ${neg.map(r => `${r.name} (${fmt(r.amount)})`).join(', ')}`);
    c.reports.push({
      turn: ending, population: c.population.total, popDelta: k.popDelta, happiness: k.happiness.total,
      money: getRes(c, 'money')?.amount ?? 0, moneyNet: k.res.money?.net ?? 0, rating: k.rating.total,
      deltas: Object.fromEntries(c.resources.map(r => [r.id, k.res[r.id].net])),
    });
    if (c.reports.length > 100) c.reports.shift();
  }
  for (const cy of state.currencies) cy.prevRate = num(cy.rate);
  state.turn += 1;
  commit();
  toast(`เริ่มตาที่ ${state.turn} แล้ว ⚔️`);
}

/* ---------------- Events ---------------- */
function setPath(obj, path, value) {
  const parts = path.split('.');
  let o = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    o = p.startsWith('#') ? o.find(x => x.id === p.slice(1)) : o[p];
    if (o == null) return false;
  }
  const last = parts[parts.length - 1];
  if (last.startsWith('#')) return false;
  o[last] = value;
  return true;
}

function commit() { save(); render(); }

let pointerDown = false, pendingRender = false;
function scheduleRender() {
  if (pointerDown) { pendingRender = true; return; }
  setTimeout(render, 0);
}
document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
document.addEventListener('pointerup', () => {
  pointerDown = false;
  if (pendingRender) { pendingRender = false; setTimeout(render, 0); }
}, true);

document.addEventListener('change', e => {
  const el = e.target;
  if (el.closest('dialog')) return;
  if (el.id === 'projectName') { state.projectName = el.value.trim() || 'Project 3 Kingdoms'; save(); scheduleRender(); return; }
  if (el.dataset.actChange === 'cySetBase') {
    const newBase = getCy(el.value);
    if (newBase && newBase.id !== state.baseCurrency) {
      const oldRate = num(newBase.rate) || 1;
      for (const cy of state.currencies) {
        cy.rate = r2(num(cy.rate) / oldRate);
        if (num(cy.prevRate)) cy.prevRate = r2(num(cy.prevRate) / oldRate);
      }
      state.baseCurrency = newBase.id;
      newBase.rate = 1;
      syncCurrencies();
      commit();
      toast(`เปลี่ยนเงินกลางเป็น "${newBase.name}" แล้ว`);
    }
    return;
  }
  const path = el.dataset.bind; if (!path) return;
  const c = cur(); if (!c) return;
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (el.dataset.type === 'num' || el.type === 'number') v = num(el.value);
  else v = el.value;
  if (path.startsWith('relations.') && path.endsWith('.value')) v = clamp(v, -100, 100);
  if (path === 'name' && !String(v).trim()) v = 'เมืองไร้ชื่อ';
  if (setPath(c, path, v)) { save(); scheduleRender(); }
});

const ACTIONS = {
  selectCity(el) { state.activeCityId = el.dataset.id; commit(); },
  closeCity(el) { closeCity(el.dataset.id); },
  addCity() {
    const name = prompt('ชื่อเมืองใหม่:', `เมืองที่ ${state.cities.length + 1}`);
    if (name === null) return;
    const c = newCity(name.trim() || `เมืองที่ ${state.cities.length + 1}`);
    state.cities.push(c); state.activeCityId = c.id;
    addLog(c, 'ก่อตั้งเมือง');
    ui.page = 'terrain'; saveUI();
    commit();
  },
  page(el) { ui.page = el.dataset.id; saveUI(); render(); },
  exportAI: exportDialog,
  dataMenu,

  terrainAdd(el, c) { c.terrain.push({ id: uid('t'), label: 'หัวข้อใหม่', value: '' }); commit(); },
  terrainDel(el, c) { c.terrain = c.terrain.filter(t => t.id !== el.dataset.id); commit(); },
  terrainMove(el, c) {
    const i = c.terrain.findIndex(t => t.id === el.dataset.id); const j = i + num(el.dataset.dir);
    if (j < 0 || j >= c.terrain.length) return;
    [c.terrain[i], c.terrain[j]] = [c.terrain[j], c.terrain[i]]; commit();
  },
  terrainCopy(el, c) { copyText(`[สภาพพื้นที่: ${c.name}]\n` + c.terrain.map(t => `${t.label} : ${t.value}`).join('\n')); },

  resNew() { resEditor(null); },
  resEdit(el) { resEditor(el.dataset.id); },
  resDel(el, c) {
    const r = getRes(c, el.dataset.id);
    const core = ['money', 'food', 'medicine'].includes(r.id) ? '\n(ทรัพยากรนี้ถูกใช้โดยระบบภาษี/การบริโภค)' : '';
    if (!confirm(`ลบทรัพยากร "${r.name}"?${core}`)) return;
    c.resources = c.resources.filter(x => x.id !== r.id);
    for (const b of [...c.buildings, ...c.units]) for (const k of ['cost', 'upkeep', 'production']) delete b[k]?.[r.id];
    c.recurring = c.recurring.filter(x => x.resId !== r.id);
    commit();
  },
  resAdd(el, c) { const r = getRes(c, el.dataset.id); r.amount = r2(num(r.amount) + num(el.dataset.amt)); commit(); },
  resCustom(el, c) {
    const inp = $('.rc-delta', el.closest('.rcard')); const v = num(inp.value);
    if (!v) return toast('ใส่จำนวนก่อน', true);
    const r = getRes(c, el.dataset.id); r.amount = r2(num(r.amount) + v * num(el.dataset.sign)); commit();
  },
  exportRes(el, c) { textDialog(`📦 ทรัพยากร: ${c.name}`, JSON.stringify(exportResources(c), null, 2), `${safeFile(c.name)}_resources_turn${state.turn}.json`); },

  structNew(el) { structEditor(el.dataset.kind, null); },
  structEdit(el) { structEditor(el.dataset.kind, el.dataset.id); },
  structDel(el, c) {
    const kind = el.dataset.kind; const b = c[kind].find(x => x.id === el.dataset.id);
    if (!confirm(`ลบ "${b.name}" ออกจากรายการทั้งหมด? (ไม่คืนทรัพยากร)`)) return;
    c[kind] = c[kind].filter(x => x !== b); addLog(c, `ลบรายการ ${b.name}`); commit();
  },
  buildOpen(el) { buildDialog(el.dataset.kind, el.dataset.id); },
  demolish(el, c) {
    const kind = el.dataset.kind; const K = KIND[kind]; const b = c[kind].find(x => x.id === el.dataset.id);
    const n = prompt(`${K.remove} ${b.name} กี่${K.unit}? (มี ${b.count})`, '1');
    if (n === null) return;
    const q = clamp(Math.floor(num(n)), 0, num(b.count)); if (!q) return;
    b.count = num(b.count) - q; addLog(c, `${K.remove} ${b.name} ×${q} → เหลือ ${b.count}`); commit();
  },

  factorAdd(el, c) { c.happiness.factors.push({ id: uid('f'), name: 'ปัจจัยใหม่', value: 0, turns: 0 }); commit(); },
  factorDel(el, c) { c.happiness.factors = c.happiness.factors.filter(f => f.id !== el.dataset.id); commit(); },

  taxAdd(el, c) { c.taxes.push({ id: uid('tx'), name: 'ภาษีใหม่', type: 'per_capita', rate: 0, resId: c.localCurrency || 'money', happiness: 0, enabled: true }); commit(); },
  taxDel(el, c) { c.taxes = c.taxes.filter(t => t.id !== el.dataset.id); commit(); },
  taxUseLocal(el, c) {
    const cy = getCy(c.localCurrency); if (!cy) return;
    for (const t of c.taxes) t.resId = cy.id;
    commit(); toast(`ตั้งภาษีทั้งหมดเป็น ${cy.name} แล้ว`);
  },

  // Production / Recipes
  factoryCap(el, c) {
    const b = c.buildings.find(x => x.id === el.dataset.id); if (!b) return;
    const v = prompt(`กำลังผลิตต่อหลังต่อตาของ "${b.name}" (0 = ไม่จำกัด):`, String(num(b.craftCap)));
    if (v === null) return;
    b.craftCap = Math.max(0, Math.floor(num(v)));
    commit();
  },
  recipeNew(el) { recipeEditor(el.dataset.bid, null); },
  recipeEdit(el) { recipeEditor(el.dataset.bid, el.dataset.id); },
  recipeDel(el, c) {
    const b = c.buildings.find(x => x.id === el.dataset.bid);
    const rc = b?.recipes?.find(x => x.id === el.dataset.id); if (!rc) return;
    if (!confirm(`ลบสูตร "${rc.name}"?`)) return;
    b.recipes = b.recipes.filter(x => x !== rc); commit();
  },
  craftQuick(el, c) { craftRecipe(c, el.dataset.bid, el.dataset.id, num(el.dataset.qty)); },
  craftCustom(el) { craftDialog(el.dataset.bid, el.dataset.id); },

  // Currencies
  cyNew() { cyEditor(null); },
  cyEdit(el) { cyEditor(el.dataset.id); },
  cyDel(el) {
    const cy = getCy(el.dataset.id); if (!cy || cy.id === 'money') return;
    if (!confirm(`ลบสกุลเงิน "${cy.name}" ออกจากระบบ? (ยอดคงเหลือเดิมจะยังอยู่ในคลัง)`)) return;
    state.currencies = state.currencies.filter(x => x !== cy);
    if (state.baseCurrency === cy.id) state.baseCurrency = state.currencies[0].id;
    syncCurrencies(); commit();
  },
  cyExchange(el, c) {
    const fromId = $('#exFrom').value; const toId = $('#exTo').value; const amt = num($('#exAmt').value);
    if (!amt || amt <= 0) return toast('ใส่จำนวนที่ต้องการแลกก่อน', true);
    if (fromId === toId) return toast('เลือกคนละสกุลเงิน', true);
    const fCy = getCy(fromId), tCy = getCy(toId);
    const fRes = getRes(c, fromId), tRes = getRes(c, toId);
    if (!fCy || !tCy || !fRes || !tRes) return;
    if (num(fRes.amount) < amt && !confirm(`มี ${fCy.name} ไม่พอ (มี ${fmt(fRes.amount)}) ต้องการแลกแบบติดลบ?`)) return;
    const got = r2(amt * num(fCy.rate) / num(tCy.rate));
    fRes.amount = r2(num(fRes.amount) - amt);
    tRes.amount = r2(num(tRes.amount) + got);
    addLog(c, `แลกเปลี่ยนเงิน: ${fmt(amt)} ${fCy.name} → ${fmt(got)} ${tCy.name}`);
    commit(); toast(`แลกได้ ${fmt(got)} ${tCy.name} ✅`);
  },

  // Politics
  polNew(el) { polEditor(el.dataset.type, null); },
  polEdit(el) { polEditor(el.dataset.type, el.dataset.id); },
  polDel(el, c) {
    const type = el.dataset.type;
    const key = type === 'spirit' ? 'spirits' : type === 'policy' ? 'policies' : 'focuses';
    const item = c.politics[key].find(x => x.id === el.dataset.id); if (!item) return;
    if (!confirm(`ลบ "${item.name}"?`)) return;
    c.politics[key] = c.politics[key].filter(x => x !== item);
    if (type === 'focus') {
      if (c.politics.currentFocus === item.id) { c.politics.currentFocus = null; c.politics.focusProgress = 0; }
      for (const f of c.politics.focuses) {
        f.prereqs = (f.prereqs || []).filter(x => x !== item.id);
        f.exclusive = (f.exclusive || []).filter(x => x !== item.id);
      }
    }
    commit();
  },
  policyToggle(el, c) {
    const P = c.politics; const p = P.policies.find(x => x.id === el.dataset.id); if (!p) return;
    if (p.active) {
      p.active = false; p.turnsLeft = 0;
      addLog(c, `ยกเลิกนโยบาย: ${p.name}`);
      commit(); return;
    }
    const lackRes = Object.entries(p.cost || {}).filter(([rid, a]) => num(getRes(c, rid)?.amount) < a);
    const lackPP = num(p.ppCost) > 0 && num(P.pp) < num(p.ppCost);
    if ((lackRes.length || lackPP) && !confirm('ทรัพยากรหรือแต้มการเมืองไม่พอ ต้องการประกาศใช้แบบติดลบ?')) return;
    for (const [rid, a] of Object.entries(p.cost || {})) { const r = getRes(c, rid); if (r) r.amount = r2(num(r.amount) - a); }
    if (num(p.ppCost)) P.pp = r2(num(P.pp) - num(p.ppCost));
    p.active = true; p.turnsLeft = num(p.duration);
    addLog(c, `ประกาศใช้นโยบาย: ${p.name}`);
    commit(); toast(`ประกาศใช้ "${p.name}" แล้ว ✅`);
  },
  focusStart(el, c) {
    const P = c.politics; const f = P.focuses.find(x => x.id === el.dataset.id); if (!f) return;
    if (P.currentFocus && P.currentFocus !== f.id && !confirm('กำลังทำ Focus อื่นอยู่ ต้องการเปลี่ยน? (ความคืบหน้าเดิมจะหาย)')) return;
    P.currentFocus = f.id; P.focusProgress = 0;
    addLog(c, `เริ่ม National Focus: ${f.name} (${f.turns} ตา)`);
    commit();
  },
  focusCancel(el, c) {
    const P = c.politics; const f = P.focuses.find(x => x.id === el.dataset.id);
    P.currentFocus = null; P.focusProgress = 0;
    if (f) addLog(c, `ยกเลิก National Focus: ${f.name}`);
    commit();
  },
  focusComplete(el, c) {
    const P = c.politics; const f = P.focuses.find(x => x.id === el.dataset.id); if (!f) return;
    f.done = true;
    if (P.currentFocus === f.id) { P.currentFocus = null; P.focusProgress = 0; }
    addLog(c, `🎯 National Focus สำเร็จ: ${f.name}`);
    commit();
  },
  focusReset(el, c) {
    const f = c.politics.focuses.find(x => x.id === el.dataset.id); if (!f) return;
    f.done = false; addLog(c, `ยกเลิกผล Focus: ${f.name}`); commit();
  },

  recAdd(el, c) { c.recurring.push({ id: uid('rc'), name: 'รายการใหม่', resId: 'money', amount: 0 }); commit(); },
  recDel(el, c) { c.recurring = c.recurring.filter(r => r.id !== el.dataset.id); commit(); },
  txApply(el, c) {
    const rid = $('#txRes').value; const amt = num($('#txAmt').value); const note = $('#txNote').value.trim();
    if (!amt) return toast('ใส่จำนวนก่อน', true);
    const r = getRes(c, rid); r.amount = r2(num(r.amount) + amt);
    addLog(c, `ธุรกรรม: ${r.name} ${fmtS(amt)}${note ? ' – ' + note : ''}`); commit(); toast('บันทึกธุรกรรมแล้ว');
  },

  relAdd(el, c) { const r = rel(c, el.dataset.id); r.value = clamp(num(r.value) + num(el.dataset.amt), -100, 100); commit(); },
  factionAdd() {
    const name = prompt('ชื่อฝ่าย (เช่น ชนเผ่าหมาป่า, อาณาจักรทางใต้):'); if (!name?.trim()) return;
    state.factions.push({ id: uid('fa'), name: name.trim(), color: '#8b949e' }); commit();
  },
  factionRename(el) {
    const f = state.factions.find(x => x.id === el.dataset.id);
    const name = prompt('ชื่อใหม่:', f.name); if (!name?.trim()) return; f.name = name.trim(); commit();
  },
  factionDel(el) {
    const f = state.factions.find(x => x.id === el.dataset.id);
    if (!confirm(`ลบฝ่าย "${f.name}" ออกจากทุกเมือง?`)) return;
    state.factions = state.factions.filter(x => x !== f); state.cities.forEach(c => delete c.relations[f.id]); commit();
  },

  logAdd(el, c) { const t = prompt('บันทึกเหตุการณ์:'); if (t?.trim()) { addLog(c, t.trim()); commit(); } },
  logClear(el, c) { if (confirm('ล้างประวัติเหตุการณ์ของเมืองนี้?')) { c.log = []; commit(); } },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.closest('dialog')) return;
  const fn = ACTIONS[el.dataset.act]; if (!fn) return;
  e.preventDefault();
  fn(el, cur());
});

$('#nextTurnBtn').addEventListener('click', nextTurnDialog);
$('#projectName').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('#cityView input:not([type=checkbox])')) e.target.blur();
});
window.addEventListener('storage', e => { if (e.key === STORE_KEY) { load(); render(); } });

load();
render();
