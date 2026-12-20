"use strict";

// ---------- state ----------
let data = JSON.parse(localStorage.getItem("gabi:data") || "null") || { people: ["", ""], expenses: [], bills: [], settlements: [] };
let me = data.me || ""; // set by the server from the sign-in session
let billOwner = null;
let payer = null;
let catRange = "month";
let historyMonth = null; // null = current month, "all" = everything
let viewMonth = null;    // month shown on Home, "YYYY-MM"; null = this month
let justLogged = null;   // bill id to animate

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Whole dollars everywhere. Money is still stored as integer cents, but amounts are entered and shown rounded.
const money = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmt = (c) => money.format(Math.round(c) / 100);
const fmtShort = (c) => "$" + Math.round(c / 100).toLocaleString();
const toCents = (v) => Math.round(parseFloat(v)) * 100;
const toDollars = (c) => String(Math.round(c / 100));
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Test clock: on a TEST_MODE server, ?date=YYYY-MM-DD pretends today is that day (?date= clears it).
const qsDate = new URLSearchParams(location.search).get("date");
if (qsDate !== null) qsDate ? localStorage.setItem("gabi:testDate", qsDate) : localStorage.removeItem("gabi:testDate");
const testDate = () => (data.test_mode && /^\d{4}-\d{2}-\d{2}$/.test(localStorage.getItem("gabi:testDate") || "") ? localStorage.getItem("gabi:testDate") : null);
const now = () => (testDate() ? new Date(testDate() + "T12:00:00") : new Date());
const today = () => isoDate(now());
const thisMonth = () => today().slice(0, 7);
const curMonth = () => viewMonth || thisMonth();
// New entries are dated today, or the 1st of the month being viewed when that is another month.
const entryDate = () => (curMonth() === thisMonth() ? today() : curMonth() + "-01");
const shiftMonth = (ym, n) => { const d = asDate(ym); d.setMonth(d.getMonth() + n); return isoDate(d).slice(0, 7); };
const asDate = (iso) => new Date(iso.length === 7 ? iso + "-01T00:00:00" : iso + "T00:00:00");
const monthName = (ym, style = "long") => asDate(ym).toLocaleDateString(undefined, { month: style, year: "numeric" });
const sum = (arr) => arr.reduce((a, e) => a + e.amount_cents, 0);
const other = (p) => data.people.find((x) => x !== p);
const colorOf = (p) => (p === data.people[1] ? "var(--pb)" : "var(--pa)");
const onColorOf = (p) => (p === data.people[1] ? "var(--on-pb)" : "var(--on-pa)");
const initial = (s) => (String(s).trim()[0] || "?").toUpperCase();
const icon = (name, cls = "ic") => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
const you = (p) => (p === me ? "You" : esc(p));

// Category icons by keyword; letter fallback for anything custom.
const CAT_ICONS = [
  [/^house$/i, "house"], [/^utilities$/i, "bolt"], [/^kids?$/i, "kid"], [/^medical$/i, "heart"], [/^food$/i, "cart"],
  [/^entertainment$/i, "ticket"], [/^shopping$/i, "bag"], [/^car$/i, "car"], [/^personal$/i, "spark"], [/^other$/i, "dots"],
  [/grocer|costco|trader|market|food/i, "cart"], [/dining|restaurant|dinner|lunch|coffee|takeout/i, "dining"],
  [/gas\b|fuel/i, "fuel"], [/mortgage|rent|hoa/i, "house"], [/electric|power|energy|utilit/i, "bolt"],
  [/water/i, "drop"], [/insurance/i, "shield"], [/medical|doctor|health|hsa|pharm|dental/i, "heart"],
  [/stream|netflix|hulu|prime video|disney|tv/i, "play"], [/spotify|music|piano|lesson/i, "music"],
  [/phone|mobile|cell/i, "phone"], [/internet|wifi|comcast/i, "wifi"], [/trip|travel|flight|hotel|vacation/i, "plane"],
  [/amazon|shopping|target|clothes|bedding|household/i, "bag"], [/lawn|garden|yard/i, "leaf"],
  [/ticket|tix|movie|concert|theat/i, "ticket"], [/car|auto/i, "car"], [/bed|furniture/i, "bed"],
  [/passport|tax|fee|license|dmv/i, "doc"], [/pest|bug/i, "bug"], [/waste|trash|garbage|roof|repair|home/i, "house"],
];
// Icon for the first of the given labels that matches; letter of the first label otherwise.
const catGlyph = (...labels) => {
  for (const l of labels.filter(Boolean)) {
    const hit = CAT_ICONS.find(([re]) => re.test(l));
    if (hit) return `<svg class="ic"><use href="#c-${hit[1]}"/></svg>`;
  }
  return esc(initial(labels.find(Boolean) || "?"));
};

// The big amount input is sized to what it holds, so "$0" stays centred.
function fitAmount(input) {
  // Measure the text with a hidden twin that shares the input's font, then size the input to it.
  let twin = input.parentElement.querySelector(".amount-twin");
  if (!twin) { twin = document.createElement("span"); twin.className = "amount-twin"; twin.setAttribute("aria-hidden", "true"); input.after(twin); }
  twin.textContent = input.value || input.placeholder || "0";
  input.style.width = `${Math.ceil(twin.getBoundingClientRect().width) + 3}px`;
}
const fitAmounts = (root = document) => $$(".amount-field input", root).forEach(fitAmount);
document.addEventListener("input", (e) => { if (e.target.matches(".amount-field input")) fitAmount(e.target); });

// ---------- API ----------
async function api(method, path, body) {
  let res;
  try {
    res = await fetch("/api/" + path, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(testDate() ? { "X-Test-Date": testDate() } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      credentials: "same-origin",
    });
  } catch {
    setOffline(true);
    if (method !== "GET") toast("You're offline. That wasn't saved.");
    throw new Error("offline");
  }
  setOffline(false);
  if (res.status === 401) { signedOut(); throw new Error("login"); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    toast(res.status === 409 ? "That name is already taken." : json.error || "Something went wrong. Try again.");
    throw new Error(json.error);
  }
  if (json.expenses) setData(json);
  return json;
}

function setData(d) {
  data = d;
  localStorage.setItem("gabi:data", JSON.stringify(d));
  if (d.me && d.me !== me) setMe(d.me);
  document.body.classList.remove("signed-out");
  render();
}

function setMe(p) {
  me = p;
  billOwner = p;
  payer = p;
}

function setOffline(on) { $("#offline").hidden = !on; }

let toastTimer;
function toast(msg, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button>${esc(action.label)}</button>` : "");
  if (action) $("button", t).onclick = () => { t.hidden = true; action.run(); };
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), action ? 6000 : 3000);
}

// ---------- money logic ----------
// Positive => people[1] owes people[0]. 50/50 split; payments between the two adjust it.
function balance(expenses, settlements = []) {
  const a = data.people[0];
  let net = sum(expenses.filter((e) => e.payer === a)) - sum(expenses) / 2;
  for (const s of settlements) net += s.from_person === a ? s.amount_cents : -s.amount_cents;
  return net;
}

function owes(net) {
  const [a, b] = data.people;
  if (Math.abs(net) < 50) return null; // under 50 cents rounds to $0, so call it square
  return net > 0 ? { debtor: b, creditor: a, amt: net } : { debtor: a, creditor: b, amt: -net };
}

// Settle up by the last day of the current month.
function settleDate() {
  const d = now();
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

// ---------- render ----------
function renderTestBar() {
  const bar = $("#testbar");
  if (!data.test_mode) { bar.hidden = true; return; }
  bar.hidden = false;
  const t = testDate();
  bar.innerHTML = `<b>Test copy</b><span>${t ? "Pretending today is " + asDate(t).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "Using the real date"}</span>
    <span class="tb-actions"><button data-m="-1" aria-label="Previous month">‹</button><button data-m="1" aria-label="Next month">›</button>${t ? '<button data-m="0">Today</button>' : ""}</span>`;
  $$("button", bar).forEach((b) => (b.onclick = () => {
    const m = +b.dataset.m;
    if (!m) localStorage.removeItem("gabi:testDate");
    else { const d = now(); localStorage.setItem("gabi:testDate", isoDate(new Date(d.getFullYear(), d.getMonth() + m, Math.min(d.getDate(), 28)))); }
    historyMonth = null;
    viewMonth = null;
    render();
  }));
}

function render() {
  renderTestBar();
  const btn = $("#me-btn");
  btn.textContent = initial(me);
  btn.style.setProperty("--me-color", colorOf(me));
  btn.style.setProperty("--me-on", onColorOf(me));
  btn.title = me;
  renderBalance();
  renderMonthNav();
  renderMonth();
  renderBills();
  renderRecent();
  renderHomeCats();
  renderCategories();
  renderHistory();
  renderStats();
}

// ---------- entrance animation ----------
// The visible tab's blocks rise in one after another; on load the balance also counts up.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let counting = false, shown = 0, countRaf = 0, enterTimer = 0;
function enter(tab = $(".tab:not([hidden])")) {
  if (!tab || calm.matches) return;
  const items = [...tab.children].flatMap((c) => (c.classList.contains("col") || c.id === "history" ? [...c.children] : [c]));
  let i = 0, col = null;
  for (const el of items) {
    if (el.parentElement !== col) { col = el.parentElement; i = col.classList.contains("col") ? 0 : i; }
    if (el.offsetParent === null) continue; // hidden (e.g. desktop-only on a phone)
    el.style.setProperty("--i", Math.min(i++, 8));
  }
  clearTimeout(enterTimer);
  tab.classList.remove("enter");
  void tab.offsetWidth; // restart the animation
  tab.classList.add("enter");
  enterTimer = setTimeout(() => tab.classList.remove("enter"), 1400);
}
function intro() {
  if (calm.matches) return;
  const root = document.documentElement;
  root.classList.add("booting");
  setTimeout(() => root.classList.remove("booting"), 1400);
  shown = 0;
  enter();
  countUp();
}
function countUp() {
  if (calm.matches) return;
  counting = true;
  const start = performance.now(), from = shown;
  cancelAnimationFrame(countRaf);
  const step = (now) => {
    const o = owes(balance(data.expenses, data.settlements));
    const to = o ? o.amt : 0, t = Math.min((now - start) / 900, 1);
    shown = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
    const big = $("#balance .big:not([style])");
    if (big) big.textContent = fmt(shown);
    if (t < 1) countRaf = requestAnimationFrame(step);
    else counting = false;
  };
  countRaf = requestAnimationFrame(step);
}

function renderBalance() {
  const o = owes(balance(data.expenses, data.settlements));
  const el = $("#balance");
  if (!o) {
    el.innerHTML = `<div class="square"><span class="glyph">${icon("check")}</span>
      <div><div class="big" style="font-size:1.75rem">All square</div><div class="when">Nobody owes anything right now.</div></div></div>`;
    return;
  }
  const label = o.creditor === me ? `${esc(o.debtor)} owes you` : o.debtor === me ? `You owe ${esc(o.creditor)}` : `${esc(o.debtor)} owes ${esc(o.creditor)}`;
  el.innerHTML = `
    <div class="label">${label}</div>
    <div class="big ${o.creditor === me ? "owed" : ""}">${fmt(counting ? shown : o.amt)}</div>
    <div class="foot">
      <span class="when">Settle up by ${settleDate()}</span>
      <button class="primary" id="settle-btn">Settle Up</button>
    </div>`;
  $("#settle-btn").onclick = () => openSettle(o);
}

function setViewMonth(ym) {
  viewMonth = ym && ym !== thisMonth() ? ym : null;
  historyMonth = viewMonth; // Activity follows the month picked on Home
  render();
}

function renderMonthNav() {
  const ym = curMonth(), isNow = ym === thisMonth();
  $("#month-nav").innerHTML = `
    <button class="mn-step" data-n="-1" aria-label="Previous month">${icon("chev-left")}</button>
    <div class="mn-center">
      <label class="mn-label">
        <b>${esc(monthName(ym))}</b>
        <input type="month" id="month-pick" value="${ym}" aria-label="Pick a month">
      </label>
      ${isNow ? "<small>This Month</small>" : '<button class="mn-today">This Month</button>'}
    </div>
    <button class="mn-step" data-n="1" aria-label="Next month">${icon("chev-right")}</button>`;
  $$(".mn-step", $("#month-nav")).forEach((b) => (b.onclick = () => setViewMonth(shiftMonth(ym, +b.dataset.n))));
  const pick = $("#month-pick");
  pick.onchange = () => /^\d{4}-\d{2}$/.test(pick.value) && setViewMonth(pick.value);
  pick.onclick = (e) => { try { e.preventDefault(); pick.showPicker(); } catch {} };
  const back = $(".mn-today", $("#month-nav"));
  if (back) back.onclick = () => setViewMonth(null);
}

function renderMonth() {
  const ym = curMonth();
  const ex = data.expenses.filter((e) => e.created_at.startsWith(ym));
  const o = owes(balance(ex));
  const mon = asDate(ym).toLocaleDateString(undefined, { month: "long" });
  const tile = (p) => `<div class="tile"><small><i style="background:${colorOf(p)}"></i>${p === me ? "You" : esc(p)} paid</small><b>${fmt(sum(ex.filter((e) => e.payer === p)))}</b></div>`;
  const ordered = [me, other(me)];
  const note = ex.length
    ? `${fmt(sum(ex))} spent together in ${mon}, so ${fmt(sum(ex) / 2)} each.`
    : `Nothing logged for ${mon} yet. Tap + to add the first expense.`;
  $("#month-stats").innerHTML = ordered.map(tile).join("") + `<p class="tiles-note">${note}</p>`;
}

function billAdded(bill) {
  const ym = curMonth();
  return data.expenses.find((e) => e.payer === bill.owner && (e.name || e.category) === bill.name && e.created_at.startsWith(ym));
}

function renderBills() {
  if (!billOwner) billOwner = me;
  $("#bill-owner").innerHTML = [me, other(me)]
    .map((p) => `<button role="tab" data-p="${esc(p)}" aria-selected="${p === billOwner}">${p === me ? "Mine" : esc(p) + "'s"}</button>`).join("");
  $$("#bill-owner button").forEach((b) => (b.onclick = () => { billOwner = b.dataset.p; renderBills(); }));

  const bills = data.bills.filter((x) => x.owner === billOwner);
  const box = $("#bills");
  if (!bills.length) {
    box.innerHTML = `<div class="empty"><span><b>No bills yet.</b> Add the ones ${billOwner === me ? "you pay" : esc(billOwner) + " pays"} every month, like rent or internet. Then logging one is a single tap.</span>
      <button class="secondary" id="empty-add-bill">Add a Bill</button></div>`;
    $("#empty-add-bill").onclick = openBills;
    return;
  }
  const ym = curMonth();
  const logged = bills.filter(billAdded).length;
  box.innerHTML = bills.map((x) => {
    const hit = billAdded(x);
    const amt = x.variable || !x.amount_cents ? "Varies" : fmt(x.amount_cents);
    const mine = x.owner === me;
    const mon = asDate(ym).toLocaleDateString(undefined, { month: "long" });
    const sub = hit ? `${x.auto ? "Added automatically" : "Logged"} · ${fmt(hit.amount_cents)}`
      : x.auto && ym > thisMonth() ? `Adds automatically on ${mon} 1`
      : mine ? `Tap to log for ${mon}` : `Not logged yet · ${esc(x.owner)} logs this`;
    return `<button class="row bill ${hit ? "done" : ""} ${mine ? "" : "theirs"} ${justLogged === x.id ? "just" : ""}" data-id="${x.id}" ${hit || !mine ? 'aria-disabled="true"' : ""}>
      <span class="glyph" style="--c:${colorOf(x.owner)}">${catGlyph(x.name, x.category)}</span>
      <span class="row-main"><b>${esc(x.name)}</b><small>${sub}</small></span>
      <span class="amt ${hit ? "muted" : ""}">${amt}</span>
      <span class="check">${icon("check")}</span></button>`;
  }).join("");
  box.setAttribute("aria-label", `${logged} of ${bills.length} logged in ${monthName(ym)}`);
  justLogged = null;
  $$(".bill", box).forEach((b) => (b.onclick = () => {
    if (b.classList.contains("done") || b.classList.contains("theirs")) return;
    addBill(data.bills.find((x) => x.id == b.dataset.id));
  }));
}

async function addBill(bill) {
  let amount = bill.amount_cents;
  if (bill.variable || !amount) {
    amount = await askAmount(bill);
    if (!amount) return;
  }
  justLogged = bill.id;
  const when = entryDate();
  const res = await api("POST", "expenses", { payer: bill.owner, amount_cents: amount, category: bill.category || "Other", name: bill.name, note: "", created_at: when });
  const added = res.expenses.find((e) => e.name === bill.name && e.payer === bill.owner && e.created_at === when);
  toast(`Logged ${bill.name}, ${fmt(amount)}`, added && { label: "Undo", run: () => api("DELETE", "expenses/" + added.id) });
}

function askAmount(bill) {
  const dlg = $("#dlg-amount");
  const f = $("#amount-form");
  $("#dlg-amount-title").textContent = bill.name;
  $("#dlg-amount-hint").textContent = `Paid by ${bill.owner === me ? "you" : bill.owner}. Enter this month's amount.`;
  const input = $("#dlg-amount-input");
  input.value = "";
  dlg.showModal();
  fitAmounts(dlg);
  input.focus();
  return new Promise((resolve) => {
    f.onsubmit = (e) => { e.preventDefault(); dlg.close("ok"); };
    dlg.onclose = () => resolve(dlg.returnValue === "ok" && input.value ? toCents(input.value) : null);
    dlg.returnValue = "";
  });
}

function expenseRow(e) {
  return `<button class="row" data-kind="expense" data-id="${e.id}">
    <span class="glyph" style="--c:${colorOf(e.payer)}">${catGlyph(e.category, e.name)}</span>
    <span class="row-main"><b>${esc(e.name || e.category)}</b><small>${esc(e.category)} · ${you(e.payer)} paid${e.note ? " · " + esc(e.note) : ""}</small></span>
    <span class="amt">${fmt(e.amount_cents)}</span></button>`;
}

function paymentRow(s) {
  return `<button class="row" data-kind="settlement" data-id="${s.id}">
    <span class="glyph" style="--c:var(--accent)">${icon("arrow")}</span>
    <span class="row-main"><b>Settled up</b><small>${you(s.from_person)} paid ${s.to_person === me ? "you" : esc(s.to_person)}</small></span>
    <span class="amt in">${fmt(s.amount_cents)}</span></button>`;
}

function combined(filter = () => true) {
  return [
    ...data.expenses.filter(filter).map((e) => ({ ...e, kind: "expense" })),
    ...data.settlements.filter(filter).map((s) => ({ ...s, kind: "settlement" })),
  ].sort((x, y) => y.created_at.localeCompare(x.created_at) || y.id - x.id);
}

function bindRows(root) {
  $$(".row[data-kind]", root).forEach((r) => (r.onclick = () => historyAction(r.dataset.kind, +r.dataset.id)));
}

function renderRecent() {
  const items = combined().slice(0, 8);
  $("#recent").innerHTML = items.length
    ? items.map((x) => (x.kind === "expense" ? expenseRow(x) : paymentRow(x))).join("")
    : `<div class="empty">Expenses you log show up here.</div>`;
  bindRows($("#recent"));
}

function renderHistory() {
  const sel = $("#history-month");
  const months = new Set([thisMonth(), curMonth(), ...data.expenses.map((e) => e.created_at.slice(0, 7)), ...data.settlements.map((s) => s.created_at.slice(0, 7))]);
  const cur = historyMonth === "all" ? "all" : historyMonth && months.has(historyMonth) ? historyMonth : thisMonth();
  sel.innerHTML = [...months].sort().reverse().map((m) => `<option value="${m}" ${m === cur ? "selected" : ""}>${monthName(m)}</option>`).join("")
    + `<option value="all" ${cur === "all" ? "selected" : ""}>All Time</option>`;

  const items = combined((x) => cur === "all" || x.created_at.startsWith(cur));
  const spent = sum(items.filter((x) => x.kind === "expense"));
  $("#history-total").textContent = items.length ? `${fmt(spent)} spent` : "";

  // Only the month matters, so entries are grouped by month, never by day.
  const groups = new Map();
  for (const x of items) {
    const m = x.created_at.slice(0, 7);
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(x);
  }
  $("#history").innerHTML = items.length ? [...groups].map(([m, xs]) => {
    const label = m === thisMonth() ? `This month · ${monthName(m)}` : monthName(m);
    const total = sum(xs.filter((x) => x.kind === "expense"));
    return `<div class="day"><div class="day-head"><span>${label}</span><span class="num">${total ? fmt(total) : ""}</span></div>
      <div class="card rows">${xs.map((x) => (x.kind === "expense" ? expenseRow(x) : paymentRow(x))).join("")}</div></div>`;
  }).join("") : `<div class="card"><div class="empty"><span><b>Nothing in ${cur === "all" ? "GabiFi" : monthName(cur)} yet.</b> Tap + to log an expense, or tap a recurring bill on Home.</span></div></div>`;
  bindRows($("#history"));
}

function historyAction(kind, id) {
  if (kind === "settlement") {
    const s = data.settlements.find((x) => x.id === id);
    if (confirm(`Delete the ${fmt(s.amount_cents)} payment from ${s.from_person} to ${s.to_person}? The balance will go back up.`)) api("DELETE", "settlements/" + id);
    return;
  }
  openExpense(data.expenses.find((x) => x.id === id));
}

function renderStats() {
  const [a, b] = data.people;
  const ex = data.expenses;
  const tile = (label, val, dot) => `<div class="tile"><small>${dot ? `<i style="background:${dot}"></i>` : ""}${label}</small><b>${val}</b></div>`;
  $("#alltime-stats").innerHTML =
    tile(`${esc(a)} paid`, fmt(sum(ex.filter((e) => e.payer === a))), colorOf(a)) +
    tile(`${esc(b)} paid`, fmt(sum(ex.filter((e) => e.payer === b))), colorOf(b)) +
    tile("Spent together", fmt(sum(ex))) +
    tile("Expenses logged", ex.length.toLocaleString());

  $("#legend").innerHTML = data.people.map((p) => `<span><i style="background:${colorOf(p)}"></i>${esc(p)}</span>`).join("");
  const months = [];
  const d = now();
  for (let i = 11; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    months.push(`${m.getFullYear()}-${pad(m.getMonth() + 1)}`);
  }
  const per = months.map((m) => {
    const mx = ex.filter((e) => e.created_at.startsWith(m));
    return { m, a: sum(mx.filter((e) => e.payer === a)), b: sum(mx.filter((e) => e.payer === b)) };
  });
  const max = Math.max(1, ...per.map((p) => p.a + p.b));
  $("#by-month").innerHTML = `<div class="scale">${fmtShort(max)}</div>
    <div class="cols" role="img" aria-label="Spending per month for the last 12 months">${per.map((p) => `
      <div class="colm" title="${monthName(p.m, "short")}: ${esc(a)} ${fmt(p.a)}, ${esc(b)} ${fmt(p.b)}">
        <i class="b" style="height:${(p.b / max) * 100}%"></i><i class="a" style="height:${(p.a / max) * 100}%"></i></div>`).join("")}</div>
    <div class="months">${per.map((p) => `<span class="${p.m === thisMonth() ? "now" : ""}">${asDate(p.m).toLocaleDateString(undefined, { month: "narrow" })}</span>`).join("")}</div>`;

  $$("#cat-range button").forEach((btn) => btn.setAttribute("aria-selected", btn.dataset.v === catRange));
  const cutoff = catRange === "month" ? thisMonth() : catRange === "year" ? months[0] : "";
  const totals = {};
  for (const e of ex) if (e.created_at >= cutoff) totals[e.category] = (totals[e.category] || 0) + e.amount_cents;
  $("#by-category").innerHTML = catRows(totals);
}

function catRows(totals, limit = Infinity) {
  const cats = Object.entries(totals).sort((x, y) => y[1] - x[1]).slice(0, limit);
  const cmax = Math.max(1, ...cats.map((c) => c[1]));
  return cats.length ? cats.map(([c, v]) => `
    <div class="row cat"><span class="glyph neutral">${catGlyph(c)}</span>
      <span class="row-main"><b>${esc(c)}</b><span class="track"><i style="width:${(v / cmax) * 100}%"></i></span></span>
      <span class="amt">${fmt(v)}</span></div>`).join("")
    : `<div class="empty">No expenses in this period.</div>`;
}

function renderHomeCats() {
  const ym = curMonth();
  const totals = {};
  for (const e of data.expenses) if (e.created_at.startsWith(ym)) totals[e.category] = (totals[e.category] || 0) + e.amount_cents;
  $("#home-cats-title").textContent = `Where ${asDate(ym).toLocaleDateString(undefined, { month: "long" })} Went`;
  $("#home-cats").innerHTML = catRows(totals, 6);
}

$$("#cat-range button").forEach((b) => (b.onclick = () => { catRange = b.dataset.v; renderStats(); }));

// ---------- expense sheet ----------
const EDIT_CATS = "__edit__";
function renderCategories(want = $("#expense-form").category.value) {
  // Title suggestions: names used before, most frequent first.
  const counts = {};
  for (const e of data.expenses) if (e.name) counts[e.name] = (counts[e.name] || 0) + 1;
  $("#titles").innerHTML = Object.keys(counts).sort((x, y) => counts[y] - counts[x]).map((c) => `<option value="${esc(c)}">`).join("");
  // Category dropdown: the shared broad list, plus a last option that opens the editor.
  const sel = $("#expense-form").category;
  const list = [...(data.categories || [])];
  if (want && !list.includes(want)) list.push(want);
  sel.innerHTML = `<option value="" disabled${want ? "" : " selected"}>Choose</option>`
    + list.map((c) => `<option value="${esc(c)}"${c === want ? " selected" : ""}>${esc(c)}</option>`).join("")
    + `<option value="${EDIT_CATS}">Edit Categories…</option>`;
  sel.dataset.prev = want;
  sel.onchange = () => {
    if (sel.value !== EDIT_CATS) { sel.dataset.prev = sel.value; return; }
    sel.value = sel.dataset.prev;
    openQuick();
  };
}

// Paid by is always the person using the app; editing shows the original payer without changing it.
function renderPayer() {
  if (!payer) payer = me;
  $("#payer-name").textContent = payer === me ? `You (${me})` : payer;
}

function showExpenseMonth(f) {
  const m = f.created_at.value.slice(0, 7);
  $("[data-month]", f).textContent = m === thisMonth() ? `This month (${monthName(m)})` : monthName(m);
}

function openExpense(e) {
  const f = $("#expense-form");
  f.reset();
  f.id.value = e ? e.id : "";
  f.amount.value = e ? toDollars(e.amount_cents) : "";
  f.name.value = e ? e.name || "" : "";
  f.note.value = e ? e.note || "" : "";
  // New expenses start in the current month and can move to any later month.
  // An existing one can also stay in (or go back to) the month it was logged in.
  f.created_at.value = e ? e.created_at : today();
  const orig = f.created_at.value.slice(0, 7);
  f.month.min = orig < thisMonth() ? orig : thisMonth();
  f.month.value = orig;
  f.month.onchange = () => {
    const m = f.month.value;
    if (!/^\d{4}-\d{2}$/.test(m) || m < f.month.min) { f.month.value = f.created_at.value.slice(0, 7); return; }
    f.created_at.value = e && m === orig ? e.created_at : m === thisMonth() ? today() : m + "-01";
    showExpenseMonth(f);
  };
  f.month.onclick = (ev) => { try { ev.preventDefault(); f.month.showPicker(); } catch {} };
  showExpenseMonth(f);
  payer = e ? e.payer : me;
  renderPayer();
  renderCategories(e ? e.category : "");
  $("#expense-form-title").textContent = e ? "Edit Expense" : "New Expense";
  const del = $("#delete-expense");
  del.hidden = !e;
  del.onclick = async () => {
    if (!confirm(`Delete ${e.name || e.category}, ${fmt(e.amount_cents)}?`)) return;
    $("#dlg-expense").close();
    await api("DELETE", "expenses/" + e.id);
    toast("Expense deleted");
  };
  $("#dlg-expense").showModal();
  fitAmounts($("#dlg-expense"));
  if (e) $("#expense-form-title").focus();
}


$("#expense-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  if (!f.category.value) { toast("Pick a category"); f.category.focus(); return; }
  const body = { payer, amount_cents: toCents(f.amount.value), name: f.name.value.trim(), category: f.category.value, note: f.note.value.trim(), created_at: f.created_at.value };
  const id = f.id.value;
  await api(id ? "PUT" : "POST", id ? "expenses/" + id : "expenses", body);
  $("#dlg-expense").close();
  toast(id ? "Changes saved" : `Logged ${body.name}, ${fmt(body.amount_cents)}`);
};

// ---------- category shortcuts ----------
function openQuick() { renderQuick(); $("#dlg-quick").showModal(); }

function renderQuick() {
  const list = data.categories || [];
  $("#quick-list").innerHTML = list.length ? list.map((c, i) => `
    <div class="row">
      <span class="glyph neutral">${catGlyph(c)}</span>
      <span class="row-main"><b>${esc(c)}</b></span>
      <span class="quick-actions">
        <button type="button" class="icon-btn" data-up="${i}" aria-label="Move ${esc(c)} earlier" ${i ? "" : "disabled"}>${icon("chev", "ic up")}</button>
        <button type="button" class="icon-btn danger" data-del="${i}" aria-label="Remove ${esc(c)}">${icon("close")}</button>
      </span>
    </div>`).join("") : `<div class="empty">No shortcuts yet. Add the categories you use most.</div>`;
  $$("[data-del]", $("#quick-list")).forEach((b) => (b.onclick = () => saveQuick(list.filter((_, i) => i !== +b.dataset.del))));
  $$("[data-up]", $("#quick-list")).forEach((b) => (b.onclick = () => {
    const i = +b.dataset.up, next = [...list];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    saveQuick(next);
  }));
}

async function saveQuick(names) {
  await api("PUT", "categories", { names });
  renderQuick();
  renderCategories();
}

$("#quick-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const name = ev.target.name.value.trim();
  if (!name) return;
  if ((data.categories || []).some((c) => c.toLowerCase() === name.toLowerCase())) { toast(`${name} is already a category.`); return; }
  await saveQuick([...(data.categories || []), name]);
  ev.target.name.value = "";
};

// ---------- settle sheet ----------
function openSettle(o) {
  const dlg = $("#dlg-settle");
  const f = $("#settle-form");
  f.reset();
  const from = o.debtor === me ? "You" : o.debtor, to = o.creditor === me ? "you" : o.creditor;
  $("#settle-desc").textContent = `${from} paid ${to}`;
  f.amount.value = toDollars(o.amt);
  f.created_at.value = today();
  $("[data-month]", f).textContent = `This month (${monthName(thisMonth())})`;
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    await api("POST", "settlements", { from_person: o.debtor, to_person: o.creditor, amount_cents: toCents(f.amount.value), note: "", created_at: f.created_at.value });
    dlg.close();
    toast("Payment recorded");
  };
  dlg.showModal();
  fitAmounts(dlg);
}

// ---------- bills editor ----------
function openBills() { renderBillEditor(); fillBillForm(null); $("#dlg-bills").showModal(); }

function renderBillEditor() {
  const box = $("#bill-editor");
  box.innerHTML = data.bills.length ? data.bills.map((x) => `
    <button class="row" data-id="${x.id}">
      <span class="glyph" style="--c:${colorOf(x.owner)}">${catGlyph(x.name)}</span>
      <span class="row-main"><b>${esc(x.name)}</b><small>${esc(x.owner)} · ${esc(x.category || "Other")} · ${x.variable ? "varies" : fmt(x.amount_cents || 0)}${x.auto ? " · auto" : ""}</small></span>
      ${icon("chev", "ic chev")}
    </button>`).join("") : `<div class="empty">No recurring bills yet. Add one below.</div>`;
  $$(".row[data-id]", box).forEach((r) => (r.onclick = () => {
    fillBillForm(data.bills.find((x) => x.id == r.dataset.id));
    $("#bill-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }));
}

function renderBillOwner(owner) {
  const f = $("#bill-form");
  f.owner.value = owner;
  $("#bill-owner-seg").innerHTML = [me, other(me)]
    .map((p) => `<button type="button" data-p="${esc(p)}" aria-selected="${p === owner}">${p === me ? "Me" : esc(p)}</button>`).join("");
  $$("#bill-owner-seg button").forEach((b) => (b.onclick = () => renderBillOwner(b.dataset.p)));
}

// Auto-add needs a fixed amount, so it is off and disabled while the amount changes monthly.
function syncAuto(f) {
  const can = !f.variable.checked;
  f.auto.disabled = !can;
  if (!can) f.auto.checked = false;
  $("#bill-auto-hint").textContent = can
    ? "Logged by itself on the 1st of each month, starting this month. Never ahead of time."
    : "Bills that change monthly can't be added automatically, because the amount is asked each time.";
}

function fillBillForm(bill) {
  const f = $("#bill-form");
  f.reset();
  f.id.value = bill ? bill.id : "";
  f.name.value = bill ? bill.name : "";
  const cats = [...(data.categories || [])];
  if (bill && bill.category && !cats.includes(bill.category)) cats.push(bill.category);
  f.category.innerHTML = `<option value="" disabled>Choose</option>` + cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  f.category.value = bill ? bill.category || "Other" : "";
  renderBillOwner(bill ? bill.owner : billOwner || me);
  f.variable.checked = bill ? !!bill.variable : false;
  f.amount.value = bill && bill.amount_cents != null && !bill.variable ? toDollars(bill.amount_cents) : "";
  f.amount.disabled = f.variable.checked;
  f.amount.placeholder = f.variable.checked ? "Asked each month" : "0";
  f.auto.checked = bill ? !!bill.auto : false;
  syncAuto(f);
  $("#bill-form-title").textContent = bill ? `Editing ${bill.name}` : "Add a Bill";
  $("#bill-cancel").hidden = !bill;
  const del = $("#bill-delete");
  del.hidden = !bill;
  del.onclick = async () => {
    if (!confirm(`Delete the ${bill.name} bill? Expenses already logged stay.`)) return;
    await api("DELETE", "bills/" + bill.id);
    fillBillForm(null);
    renderBillEditor();
  };
}

$("#bill-form").variable.onchange = (e) => {
  const amt = $("#bill-form").amount;
  amt.disabled = e.target.checked;
  amt.placeholder = e.target.checked ? "Asked each month" : "0";
  if (e.target.checked) amt.value = "";
  syncAuto($("#bill-form"));
};
$("#bill-cancel").onclick = () => fillBillForm(null);
$("#bill-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const variable = f.variable.checked;
  const amount = variable ? null : toCents(f.amount.value || "0");
  if (f.auto.checked && !amount) { toast("Add an amount to log this automatically."); return; }
  const body = { name: f.name.value.trim(), owner: f.owner.value, category: f.category.value, variable, auto: f.auto.checked, amount_cents: amount };
  await api(f.id.value ? "PUT" : "POST", f.id.value ? "bills/" + f.id.value : "bills", body);
  fillBillForm(null);
  renderBillEditor();
};
$("#edit-bills").onclick = openBills;

// ---------- appearance ----------
const darkQuery = matchMedia("(prefers-color-scheme: dark)");
const themePref = () => localStorage.getItem("gabi:theme") || "system";
function applyTheme() {
  const t = themePref();
  const dark = t === "dark" || (t === "system" && darkQuery.matches);
  document.documentElement.classList.toggle("dark", dark);
  $('meta[name="theme-color"]').content = dark ? "#000000" : "#f2f2f7";
}
darkQuery.addEventListener("change", applyTheme);
applyTheme();

// ---------- account menu ----------
const menu = $("#me-menu");
function renderMenu() {
  const t = themePref();
  menu.innerHTML = `
    <div class="menu-head"><span class="dot" style="background:${colorOf(me)};color:${onColorOf(me)}">${esc(initial(me))}</span>
      <span>${esc(me)}<small>Signed in</small></span></div>
    <div class="menu-sep"></div>
    <div class="menu-label">Appearance</div>
    <div class="seg small" role="radiogroup" aria-label="Appearance">
      ${["light", "system", "dark"].map((v) => `<button data-theme="${v}" role="radio" aria-checked="${v === t}" aria-selected="${v === t}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}
    </div>
    <div class="menu-sep"></div>
    <div class="menu-label">Data</div>
    <a class="menu-item" href="/api/export" download data-act="export">Download Data</a>
    <button class="menu-item" data-act="import">Import Data…</button>
    <div class="menu-sep"></div>
    <button class="menu-item" data-act="password">Change Password</button>
    <button class="menu-item danger" data-act="signout">Sign Out</button>`;
  $$("[data-theme]", menu).forEach((b) => (b.onclick = () => { localStorage.setItem("gabi:theme", b.dataset.theme); applyTheme(); renderMenu(); }));
  $("[data-act=password]", menu).onclick = () => { menu.hidePopover(); openPassword(); };
  $("[data-act=export]", menu).onclick = () => menu.hidePopover();
  $("[data-act=import]", menu).onclick = () => { menu.hidePopover(); $("#import-file").value = ""; $("#import-file").click(); };
  $("[data-act=signout]", menu).onclick = async () => {
    menu.hidePopover();
    await fetch("/api/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    signedOut();
  };
}
$("#me-btn").onclick = () => { renderMenu(); menu.togglePopover(); };

function openPassword() {
  const f = $("#password-form");
  f.reset();
  f.username.value = me;
  $("#password-err").textContent = "";
  $("#dlg-password").showModal();
}
$("#password-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  if (f.new.value !== f.again.value) { $("#password-err").textContent = "The new passwords don't match."; return; }
  const res = await fetch("/api/password", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current: f.current.value, new: f.new.value }) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) { $("#password-err").textContent = json.error || "That didn't work. Try again."; return; }
  $("#dlg-password").close();
  toast("Password changed");
};

// ---------- import ----------
let importing = null;
$("#import-file").onchange = async (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  let d;
  try { d = JSON.parse(await file.text()); } catch { d = null; }
  if (!d || d.app !== "GabiFi" || !Array.isArray(d.expenses)) { toast("That isn't a GabiFi data file."); return; }
  importing = d;
  const n = (k) => (Array.isArray(d[k]) ? d[k].length : 0);
  const row = (label, value) => `<div class="frow"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  $("#import-summary").innerHTML =
    row("File", file.name) + row("Exported", d.exported_at || "unknown") + row("People", (d.people || []).join(" and ")) +
    row("Expenses", n("expenses")) + row("Bills", n("bills")) + row("Payments", n("settlements")) + row("Categories", n("categories"));
  $("#import-err").textContent = "";
  $("#dlg-import").showModal();
};
$("#import-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const btn = ev.submitter || $("#import-form [type=submit]");
  btn.disabled = true;
  try {
    const res = await fetch("/api/import", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(importing) });
    if (res.status === 401) { $("#dlg-import").close(); signedOut(); return; }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { $("#import-err").textContent = json.error || "That didn't work. Try again."; return; }
    setData(json);
    $("#dlg-import").close();
    toast(`Imported ${json.expenses.length} expenses`);
  } catch {
    $("#import-err").textContent = "You're offline. Nothing was changed.";
  } finally {
    btn.disabled = false;
  }
};

// ---------- nav ----------
const titles = { home: ["GabiFi", "Overview"], activity: ["Activity", "Activity"], stats: ["Stats", "Stats"] };
let currentTab = "home";
function showTab(name) {
  currentTab = name;
  $$(".tab").forEach((t) => (t.hidden = t.id !== "tab-" + name));
  $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === name));
  $(".title-m").innerHTML = name === "home" ? 'Gabi<span class="fi">Fi</span>' : titles[name][0];
  $(".title-d").textContent = titles[name][1];
  window.scrollTo(0, 0);
  enter();
}

$$(".tabs button").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
$$("[data-goto]").forEach((b) => (b.onclick = () => showTab(b.dataset.goto)));
$$("[data-action=add]").forEach((b) => (b.onclick = () => openExpense(null)));
$("#history-month").onchange = (e) => { historyMonth = e.target.value; renderHistory(); };

// dialogs: Cancel buttons, and tapping the backdrop closes a sheet
$$("dialog").forEach((dlg) => {
  $$("[data-close]", dlg).forEach((b) => (b.onclick = () => dlg.close("cancel")));
  if (dlg.id !== "dlg-login") dlg.addEventListener("click", (e) => {
    const r = dlg.getBoundingClientRect();
    if (e.target === dlg && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) dlg.close("cancel");
  });
});

// ---------- sign in ----------
let loginWho = localStorage.getItem("gabi:lastUser") || "";
function signedOut() {
  // Forget cached household data on this device and show the sign-in screen.
  localStorage.removeItem("gabi:data");
  data = { people: data.people, expenses: [], bills: [], settlements: [], categories: [] };
  me = "";
  document.body.classList.add("signed-out");
  $$("dialog[open]").forEach((d) => d.id !== "dlg-login" && d.close());
  showLogin();
}
async function showLogin() {
  const dlg = $("#dlg-login");
  let s = { people: data.people, ready: data.people };
  try { s = await (await fetch("/api/session", { credentials: "same-origin" })).json(); } catch { /* offline: use cached names */ }
  // ?user=Name pre-selects that person (any case); the password is still required.
  const qsUser = (new URLSearchParams(location.search).get("user") || "").toLowerCase();
  loginWho = s.people.find((p) => p.toLowerCase() === qsUser) || loginWho;
  if (!s.people.includes(loginWho)) loginWho = s.people[0];
  const seg = $("#login-who");
  seg.innerHTML = s.people.map((p) => `<button type="button" role="radio" data-p="${esc(p)}" aria-checked="${p === loginWho}" aria-selected="${p === loginWho}">${esc(p)}</button>`).join("");
  const pick = (p) => {
    loginWho = p;
    $$("button", seg).forEach((b) => { b.setAttribute("aria-selected", b.dataset.p === p); b.setAttribute("aria-checked", b.dataset.p === p); });
    $("#login-form").username.value = p;
    $("#login-err").textContent = s.ready && !s.ready.includes(p) ? `${p} doesn't have a password yet. On the server, run: python3 server.py set-password ${p}` : "";
  };
  $$("button", seg).forEach((b) => (b.onclick = () => { pick(b.dataset.p); $("#login-form").password.focus(); }));
  pick(loginWho);
  if (!dlg.open) dlg.showModal();
  $("#login-form").password.focus();
}
$("#dlg-login").oncancel = (e) => e.preventDefault();
$("#login-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const res = await fetch("/api/login", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: loginWho, password: f.password.value }) });
  if (!res.ok) { $("#login-err").textContent = "That password didn't work. Try again."; f.password.select(); return; }
  localStorage.setItem("gabi:lastUser", loginWho);
  f.reset();
  $("#dlg-login").close();
  await load();
  intro();
};

// ---------- boot ----------
async function load() {
  try { await api("GET", "state"); } catch { /* offline or login: cached data already rendered */ }
}

if (me) setMe(me);
else document.body.classList.add("signed-out");
render();
if (me) { intro(); load(); }
else load().then(() => me && intro()); // first visit on this device: nothing cached yet
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && load());
window.addEventListener("online", load);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
