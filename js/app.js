/* ═══════════════════════════════════════════════
   lord kobbyyyy'S VAULT  ·  app.js
   ═══════════════════════════════════════════════ */
'use strict';

/* ── CONFIG ── */
const EMOJIS = ['🏠','✈️','🚗','📱','🎓','💍','👶','🏋️','🛍️','🎮','💻','🎸','🐶','☕','🌍','🍕','💊','⚽','🌊','🎯'];
const COLORS  = ['#4BAF7C','#E8B94A','#5BB2D0','#D87BC5','#DC5F5F','#8B7BDB','#78C47B','#D4A456','#F4845F','#4AB8B8'];
const STORE   = 'kobbys_vault_v2';

/* ── STATE ── */
let S = {
  total: 0,
  goals: [],
  txns: [],
  currency: 'GH₵',
  dark: true,
};

let selEmoji   = EMOJIS[0];
let txnType    = 'deposit';
let filter     = 'all';
let dark       = true;
let quickGoal  = null;   // goal index for quick-deposit from goal card

/* ── PERSISTENCE ── */
const load = () => {
  try {
    const d = localStorage.getItem(STORE);
    if (d) S = { ...S, ...JSON.parse(d) };
  } catch {}
};
const save = () => {
  try { localStorage.setItem(STORE, JSON.stringify(S)); } catch {}
};

/* ── FORMAT ── */
const fmt  = n => Number(n).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtD = iso => new Date(iso).toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const cur  = () => S.currency || 'GH₵';
const esc  = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

/* ── TOAST ── */
let _tt;
const toast = (msg, col) => {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.borderColor = col || '';
  el.classList.add('show');
  clearTimeout(_tt);
  _tt = setTimeout(() => el.classList.remove('show'), 2800);
};

/* ── GREETING ── */
const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning, saver! ☀️';
  if (h < 17) return 'Good afternoon! 🌤';
  return 'Good evening! 🌙';
};

/* ── NAVIGATION ── */
function nav(pageId, el) {
  // Pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const pg = document.getElementById('page-' + pageId);
  if (pg) pg.classList.add('active');

  // Sidebar
  document.querySelectorAll('.sb-link').forEach(l => l.classList.toggle('active', l.dataset.page === pageId));
  // Bottom nav
  document.querySelectorAll('.bn-item').forEach(l => l.classList.toggle('active', l.dataset.page === pageId));
  // Mobile nav
  document.querySelectorAll('.mnav-link').forEach(l => l.classList.toggle('active', l.dataset.page === pageId));

  if (pageId === 'reports') renderReports();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── MOBILE MENU ── */
function toggleMobileMenu() {
  document.getElementById('mobile-nav').classList.toggle('open');
  document.getElementById('mobile-overlay').classList.toggle('open');
}
function closeMobileMenu() {
  document.getElementById('mobile-nav').classList.remove('open');
  document.getElementById('mobile-overlay').classList.remove('open');
}

/* ════════════════════════════════════════
   RENDER ENGINE
════════════════════════════════════════ */
function render() {
  save();
  const c = cur();

  // Currency symbols
  document.querySelectorAll('.cur-sym').forEach(el => (el.textContent = c));
  const cp = document.getElementById('cur-picker');
  if (cp) cp.value = c;

  // Sidebar / mobile nav balance
  document.getElementById('sb-bal').textContent   = c + ' ' + fmt(S.total);
  document.getElementById('mnav-bal').textContent  = c + ' ' + fmt(S.total);

  // Hero
  document.getElementById('hero-num').textContent = fmt(S.total);
  const totalTarget = S.goals.reduce((a, g) => a + Number(g.target), 0);
  const pct = totalTarget > 0 ? Math.min(100, Math.round((S.total / totalTarget) * 100)) : 0;
  document.getElementById('hero-pct').textContent    = pct + '%';
  document.getElementById('hero-prog').style.width   = pct + '%';
  document.getElementById('hero-goal-line').textContent =
    totalTarget > 0 ? `Overall goal: ${c}${fmt(totalTarget)} · ${pct}% reached`
                    : 'Add a goal to track your progress';

  // KPIs
  const now = new Date();
  const mTxns = S.txns.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const mDep = mTxns.filter(t => t.type === 'deposit').reduce((a, t) => a + Number(t.amount), 0);
  const mWd  = mTxns.filter(t => t.type === 'withdraw').reduce((a, t) => a + Number(t.amount), 0);
  document.getElementById('kpi-dep').textContent   = '+' + fmt(mDep);
  document.getElementById('kpi-wd').textContent    = '-' + fmt(mWd);
  document.getElementById('kpi-goals').textContent = S.goals.length;
  document.getElementById('kpi-won').textContent   = S.goals.filter(g => g.saved >= g.target).length;

  renderHomeGoals();
  renderHomeTxns();
  renderGoalsMosaic();
  renderHistory();
  populateGoalDrop();
}

/* ── HOME GOALS ── */
function renderHomeGoals() {
  const c  = cur();
  const el = document.getElementById('home-goals-list');
  if (!S.goals.length) {
    el.innerHTML = '<div class="empty-note">No goals yet. Create one below!</div>';
    return;
  }
  el.innerHTML = S.goals.slice(0, 5).map((g, i) => goalItemHTML(g, i, c)).join('');
}

function goalItemHTML(g, i, c) {
  const p   = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
  const col = COLORS[i % COLORS.length];
  const rem = Math.max(0, g.target - g.saved);
  return `<div class="goal-item">
    <div class="gi-top">
      <div class="gi-emoji">${g.emoji}</div>
      <div class="gi-details">
        <div class="gi-name">${esc(g.name)}</div>
        <div class="gi-target-txt">Target: ${c}${fmt(g.target)}</div>
      </div>
      <div class="gi-right">
        <div class="gi-saved">${c}${fmt(g.saved)}</div>
        <button class="gi-del" onclick="deleteGoal(${i},event)">✕ Remove</button>
      </div>
    </div>
    <div class="gi-track"><div class="gi-fill" style="width:${p}%;background:${col}"></div></div>
    <div class="gi-pct-row">
      <span>${p}% complete</span>
      <span class="${p >= 100 ? 'achieved' : ''}">${p >= 100 ? '🎉 Reached!' : c + fmt(rem) + ' to go'}</span>
    </div>
  </div>`;
}

/* ── HOME TXNS ── */
function renderHomeTxns() {
  const c  = cur();
  const el = document.getElementById('home-txns');
  const rs = [...S.txns].reverse().slice(0, 6);
  el.innerHTML = rs.length ? rs.map(t => txnHTML(t, c)).join('') : '<div class="empty-note">No transactions yet</div>';
}

/* ── GOALS MOSAIC ── */
function renderGoalsMosaic() {
  const c  = cur();
  const el = document.getElementById('goals-mosaic');
  if (!S.goals.length) {
    el.innerHTML = '<div class="empty-note" style="grid-column:1/-1;padding:40px 0">No goals yet. Tap "+ New Goal" to start!</div>';
    return;
  }
  el.innerHTML = S.goals.map((g, i) => {
    const p   = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
    const col = COLORS[i % COLORS.length];
    const rem = Math.max(0, g.target - g.saved);
    return `<div class="goal-card">
      <div class="gc-header">
        <div class="gc-emoji">${g.emoji}</div>
        <div class="gc-info">
          <div class="gc-name">${esc(g.name)}</div>
          <div class="gc-target">Target: ${c}${fmt(g.target)}</div>
        </div>
      </div>
      <div class="gc-saved">${c}${fmt(g.saved)}</div>
      <div class="gc-track"><div class="gc-fill" style="width:${p}%;background:${col}"></div></div>
      <div class="gc-footer">
        <span>${p}% complete</span>
        <span class="${p >= 100 ? 'hit' : ''}">${p >= 100 ? '🎉 Goal hit!' : c + fmt(rem) + ' remaining'}</span>
      </div>
      <div class="gc-actions">
        <button class="gc-dep" onclick="quickDeposit(${i})">+ Deposit</button>
        <button class="gc-del" onclick="deleteGoal(${i},event)">Remove</button>
      </div>
    </div>`;
  }).join('');
}

/* ── HISTORY ── */
function renderHistory() {
  const c  = cur();
  const el = document.getElementById('hist-list');
  let list = [...S.txns].reverse();
  if (filter !== 'all') list = list.filter(t => t.type === filter);
  el.innerHTML = list.length ? list.map(t => txnHTML(t, c)).join('') : `<div class="empty-note">No ${filter === 'all' ? '' : filter} transactions yet</div>`;
}

function setFilter(f, btn) {
  filter = f;
  document.querySelectorAll('.chip').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderHistory();
}

/* ── TXN HTML ── */
function txnHTML(t, c) {
  const d = t.type === 'deposit';
  return `<div class="txn-item">
    <div class="txn-dot ${d ? 'dep' : 'wd'}">${d ? '⬇️' : '⬆️'}</div>
    <div class="txn-meta">
      <div class="txn-lbl">${esc(t.note || (d ? 'Deposit' : 'Withdrawal'))}</div>
      <div class="txn-date">${fmtD(t.date)}</div>
    </div>
    <div class="txn-amt ${d ? 'dep' : 'wd'}">${d ? '+' : '-'}${c}${fmt(t.amount)}</div>
  </div>`;
}

/* ── REPORTS ── */
function renderReports() {
  const c = cur();
  document.getElementById('rk-total').textContent = c + ' ' + fmt(S.total);
  document.getElementById('rk-txns').textContent  = S.txns.length;
  const best = S.txns.filter(t => t.type === 'deposit').reduce((m, t) => Math.max(m, Number(t.amount)), 0);
  document.getElementById('rk-best').textContent  = c + ' ' + fmt(best);
  document.getElementById('rk-done').textContent  = S.goals.filter(g => g.saved >= g.target).length;
  renderBarChart(c);
  renderGoalBreakdown(c);
}

function renderBarChart(c) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { m: d.getMonth(), y: d.getFullYear(), lbl: d.toLocaleString('en', { month: 'short' }) };
  });
  const totals = months.map(m =>
    S.txns.filter(t => {
      const d = new Date(t.date);
      return t.type === 'deposit' && d.getMonth() === m.m && d.getFullYear() === m.y;
    }).reduce((a, t) => a + Number(t.amount), 0)
  );
  const mx = Math.max(...totals, 1);
  document.getElementById('bar-chart').innerHTML = totals.map((v, i) => {
    const h = Math.round((v / mx) * 96) + 4;
    return `<div class="bc-col">
      <div class="bc-bar ${v === 0 ? 'zero' : ''}" style="height:${h}px" title="${c}${fmt(v)}"></div>
      <div class="bc-lbl">${months[i].lbl}</div>
    </div>`;
  }).join('');
}

function renderGoalBreakdown(c) {
  const el = document.getElementById('goal-breakdown');
  if (!S.goals.length) { el.innerHTML = '<div class="empty-note">No goals to display</div>'; return; }
  const mx = Math.max(...S.goals.map(g => g.saved), 1);
  el.innerHTML = S.goals.map((g, i) => {
    const bar = Math.round((g.saved / mx) * 100);
    const col = COLORS[i % COLORS.length];
    return `<div class="gbd-item">
      <div class="gbd-emoji">${g.emoji}</div>
      <div class="gbd-name">${esc(g.name)}</div>
      <div class="gbd-bar-wrap">
        <div class="gbd-track"><div class="gbd-fill" style="width:${bar}%;background:${col}"></div></div>
      </div>
      <div class="gbd-val">${c}${fmt(g.saved)}</div>
    </div>`;
  }).join('');
}

/* ── GOAL DROP ── */
function populateGoalDrop() {
  const el = document.getElementById('f-goal');
  el.innerHTML = '<option value="">— General savings —</option>' +
    S.goals.map((g, i) => `<option value="${i}">${g.emoji} ${esc(g.name)}</option>`).join('');
  if (quickGoal !== null) el.value = String(quickGoal);
}

/* ════════════════════════════════════════
   GOAL MODAL
════════════════════════════════════════ */
function openGoalModal() {
  selEmoji = EMOJIS[0];
  document.getElementById('f-gname').value   = '';
  document.getElementById('f-gtarget').value = '';
  buildEmojiGrid();
  document.getElementById('goal-modal-bg').classList.add('open');
  setTimeout(() => document.getElementById('f-gname').focus(), 320);
}
function closeGoalModal() {
  document.getElementById('goal-modal-bg').classList.remove('open');
}
function buildEmojiGrid() {
  document.getElementById('emoji-grid').innerHTML = EMOJIS.map(e =>
    `<div class="e-opt${e === selEmoji ? ' sel' : ''}" onclick="pickEmoji('${e}',this)">${e}</div>`
  ).join('');
}
function pickEmoji(e, el) {
  selEmoji = e;
  document.querySelectorAll('.e-opt').forEach(x => x.classList.remove('sel'));
  el.classList.add('sel');
}
function saveGoal() {
  const name   = document.getElementById('f-gname').value.trim();
  const target = parseFloat(document.getElementById('f-gtarget').value);
  if (!name)           { toast('Please enter a goal name', 'var(--red)'); return; }
  if (!target || target <= 0) { toast('Please enter a valid target amount', 'var(--red)'); return; }
  S.goals.push({ name, target, saved: 0, emoji: selEmoji });
  closeGoalModal();
  render();
  toast('✅ Goal created: ' + name, 'var(--green)');
}
function deleteGoal(i, e) {
  if (e) e.stopPropagation();
  const g = S.goals[i];
  S.goals.splice(i, 1);
  render();
  toast('Goal removed: ' + g.name);
}
function quickDeposit(i) {
  quickGoal = i;
  openTxnModal('deposit');
}

/* ════════════════════════════════════════
   TRANSACTION MODAL
════════════════════════════════════════ */
function openTxnModal(type) {
  txnType = type || 'deposit';
  document.getElementById('f-amount').value = '';
  document.getElementById('f-note').value   = '';
  setType(txnType);
  populateGoalDrop();
  document.getElementById('txn-modal-bg').classList.add('open');
  setTimeout(() => document.getElementById('f-amount').focus(), 320);
}
function closeTxnModal() {
  document.getElementById('txn-modal-bg').classList.remove('open');
  quickGoal = null;
}
function setType(t) {
  txnType = t;
  document.getElementById('pill-dep').classList.toggle('active', t === 'deposit');
  document.getElementById('pill-wd').classList.toggle('active',  t === 'withdraw');
}
function saveTxn() {
  const amount = parseFloat(document.getElementById('f-amount').value);
  const note   = document.getElementById('f-note').value.trim();
  const gStr   = document.getElementById('f-goal').value;
  const gIdx   = gStr !== '' ? parseInt(gStr) : null;

  if (!amount || amount <= 0) { toast('Enter a valid amount', 'var(--red)'); return; }

  if (txnType === 'withdraw') {
    const avail = gIdx !== null ? S.goals[gIdx].saved : S.total;
    if (amount > avail) { toast('Insufficient balance!', 'var(--red)'); return; }
  }

  if (txnType === 'deposit') {
    S.total += amount;
    if (gIdx !== null) S.goals[gIdx].saved += amount;
  } else {
    S.total -= amount;
    if (gIdx !== null) S.goals[gIdx].saved = Math.max(0, S.goals[gIdx].saved - amount);
  }

  S.txns.push({ type: txnType, amount, note, date: new Date().toISOString(), gIdx });
  closeTxnModal();
  render();

  const c = cur();
  toast(
    txnType === 'deposit' ? `💰 +${c}${fmt(amount)} saved!` : `💸 -${c}${fmt(amount)} withdrawn`,
    txnType === 'deposit' ? 'var(--green)' : 'var(--red)'
  );
}

/* ── SETTINGS ── */
function changeCurrency(val) {
  S.currency = val;
  render();
  toast('Currency set to ' + val);
}

function toggleTheme() {
  dark = !dark;
  document.body.classList.toggle('light', !dark);
  document.getElementById('theme-toggle').classList.toggle('on', dark);
  toast(dark ? '🌙 Dark mode on' : '☀️ Light mode on');
}

function exportCSV() {
  if (!S.txns.length) { toast('No transactions to export'); return; }
  const c = cur();
  const rows = [['Date', 'Type', `Amount (${c})`, 'Note', 'Goal']];
  [...S.txns].reverse().forEach(t => {
    const goal = t.gIdx !== null && t.gIdx !== undefined && S.goals[t.gIdx] ? S.goals[t.gIdx].name : 'General';
    rows.push([fmtD(t.date), t.type.charAt(0).toUpperCase() + t.type.slice(1), fmt(t.amount), t.note || '', goal]);
  });
  const csv  = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), { href: url, download: 'kobbys-vault-transactions.csv' });
  a.click();
  URL.revokeObjectURL(url);
  toast('📤 Export complete!', 'var(--green)');
}

function showConfirm()  { document.getElementById('confirm-bg').classList.add('open'); }
function hideConfirm()  { document.getElementById('confirm-bg').classList.remove('open'); }
function clearData() {
  S = { total: 0, goals: [], txns: [], currency: S.currency || 'GH₵', dark: S.dark };
  save(); hideConfirm(); render();
  toast('🗑 All data cleared');
}

/* ── KEYBOARD ── */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeGoalModal(); closeTxnModal(); hideConfirm();
  }
  if (e.key === 'Enter') {
    if (document.getElementById('goal-modal-bg').classList.contains('open')) saveGoal();
    else if (document.getElementById('txn-modal-bg').classList.contains('open')) saveTxn();
  }
});

/* ── CLOSE MODALS ON BG CLICK ── */
document.getElementById('goal-modal-bg').addEventListener('click', function(e) {
  if (e.target === this) closeGoalModal();
});
document.getElementById('txn-modal-bg').addEventListener('click', function(e) {
  if (e.target === this) closeTxnModal();
});

/* ════════════════════════════════════════
   INIT
════════════════════════════════════════ */
function init() {
  load();
  dark = S.dark !== false;
  if (!dark) document.body.classList.add('light');

  // Date pill
  const ds = new Date().toLocaleDateString('en-GH', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
  });
  const dp = document.getElementById('date-pill');
  if (dp) dp.textContent = ds;

  // Greeting
  const gr = document.getElementById('greeting');
  if (gr) gr.textContent = greeting();

  // Currency picker
  const cp = document.getElementById('cur-picker');
  if (cp) cp.value = S.currency || 'GH₵';

  // Theme toggle
  const tt = document.getElementById('theme-toggle');
  if (tt) tt.classList.toggle('on', dark);

  render();

  // Splash out
  setTimeout(() => {
    const splash = document.getElementById('splash');
    const app    = document.getElementById('app');
    splash.classList.add('out');
    app.classList.remove('app-hidden');
    app.classList.add('app-visible');
    setTimeout(() => splash.remove(), 600);
  }, 1700);
}

window.addEventListener('beforeunload', () => { S.dark = dark; save(); });

init();
