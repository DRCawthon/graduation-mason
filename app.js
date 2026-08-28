const RELATIONS = ['Family', 'Friend', 'Teammate', 'Coach', 'Teacher', 'Neighbor'];
const LS_KEY = 'mason-grad-edits';

let data = [];
let filterRel = null;
let query = '';
let soloId = null;
let editMode = false;
let current = null;

const $ = (s) => document.querySelector(s);
const listEl = $('#list');

// Local edits persist in the browser until exported back to recordings.json.
function loadEdits() {
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; }
  catch { return {}; }
}
function saveEdit(id, patch) {
  const edits = loadEdits();
  edits[id] = { ...(edits[id] || {}), ...patch };
  localStorage.setItem(LS_KEY, JSON.stringify(edits));
}

function applyEdits() {
  const edits = loadEdits();
  data.forEach((r) => Object.assign(r, edits[r.id] || {}));
}

function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m ? `${m}:${String(s).padStart(2, '0')}` : `0:${String(s).padStart(2, '0')}`;
}

function shareUrl(id) {
  return `${location.origin}${location.pathname}?r=${id}`;
}

function toast(msg) {
  let el = $('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 1900);
}

async function share(r) {
  const url = shareUrl(r.id);
  const who = r.from || 'a guest';
  const payload = {
    title: "Congratulations Mason Cawthon!",
    text: `A graduation message for Mason from ${who}:`,
    url,
  };
  if (navigator.share) {
    try { await navigator.share(payload); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch {
    prompt('Copy this link:', url);
  }
}

function visible() {
  if (soloId) return data.filter((r) => r.id === soloId);
  const q = query.toLowerCase().trim();
  return data.filter((r) => {
    if (filterRel === '__untagged') {
      if (r.from) return false;
    } else if (filterRel && r.relation !== filterRel) {
      return false;
    }
    if (!q) return true;
    return (`${r.from} ${r.note} ${r.id}`).toLowerCase().includes(q);
  });
}

function renderChips() {
  const counts = {};
  data.forEach((r) => { if (r.relation) counts[r.relation] = (counts[r.relation] || 0) + 1; });
  const untagged = data.filter((r) => !r.from).length;

  const chips = [['All', null]];
  RELATIONS.forEach((rel) => { if (counts[rel]) chips.push([`${rel} (${counts[rel]})`, rel]); });
  if (untagged) chips.push([`Untagged (${untagged})`, '__untagged']);

  $('#chips').innerHTML = chips.map(([label, val]) =>
    `<button class="chip ${filterRel === val ? 'on' : ''}" data-rel="${val ?? ''}">${label}</button>`
  ).join('');

  $('#chips').querySelectorAll('.chip').forEach((c) => {
    c.onclick = () => { filterRel = c.dataset.rel || null; render(); };
  });
}

function card(r) {
  const el = document.createElement('div');
  el.className = 'card';
  el.dataset.id = r.id;

  const nameHtml = r.from
    ? `<div class="name">${r.from}</div>`
    : `<div class="name untagged">Untitled — ${r.id}</div>`;

  const badges = [
    `<span class="badge">${fmt(r.duration)}</span>`,
    r.relation ? `<span class="badge rel">${r.relation}</span>` : '',
    r.duration < 2.5 ? `<span class="badge short">very short</span>` : '',
  ].join('');

  el.innerHTML = `
    <div class="row">
      <button class="play" aria-label="Play">▶</button>
      <div class="meta">
        ${nameHtml}
        ${r.note ? `<div class="note">${r.note}</div>` : ''}
        <div class="badges">${badges}</div>
      </div>
      <div class="actions">
        <button class="icon-btn fav ${r.favorite ? 'on' : ''}" title="Favorite">${r.favorite ? '★' : '☆'}</button>
        <button class="icon-btn shr" title="Share">↗</button>
      </div>
    </div>`;

  const playBtn = el.querySelector('.play');
  playBtn.onclick = () => togglePlay(r, el);
  el.querySelector('.shr').onclick = () => share(r);
  el.querySelector('.fav').onclick = (e) => {
    r.favorite = !r.favorite;
    saveEdit(r.id, { favorite: r.favorite });
    e.target.textContent = r.favorite ? '★' : '☆';
    e.target.classList.toggle('on', r.favorite);
  };

  if (editMode) el.appendChild(editor(r));
  return el;
}

function editor(r) {
  const box = document.createElement('div');
  box.className = 'editor';
  box.innerHTML = `
    <input class="e-from" placeholder="Who is this from? (e.g. Aunt Linda)" value="${r.from || ''}">
    <select class="e-rel">
      <option value="">— relationship —</option>
      ${RELATIONS.map((x) => `<option ${r.relation === x ? 'selected' : ''}>${x}</option>`).join('')}
    </select>
    <input class="e-note" placeholder="Short note (optional)" value="${r.note || ''}">`;

  const push = () => {
    r.from = box.querySelector('.e-from').value.trim();
    r.relation = box.querySelector('.e-rel').value;
    r.note = box.querySelector('.e-note').value.trim();
    saveEdit(r.id, { from: r.from, relation: r.relation, note: r.note });
    renderChips();
  };
  box.querySelectorAll('input, select').forEach((i) => { i.onchange = push; });

  box.querySelector('.e-from').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    push();
    step(r, e.shiftKey ? -1 : 1);
  });
  return box;
}

// Tag-mode flow: hear it, type the name, press Enter, next one starts playing.
function step(from, dir) {
  const rows = visible();
  const next = rows[rows.indexOf(from) + dir];
  if (!next) { stop(); toast('End of list'); return; }
  const el = listEl.querySelector(`[data-id="${next.id}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  stop();
  togglePlay(next, el);
  el.querySelector('.e-from')?.focus();
}

function replayFocused() {
  const el = document.activeElement?.closest('.card');
  if (!el) return;
  const r = data.find((x) => x.id === el.dataset.id);
  if (!r) return;
  stop();
  togglePlay(r, el);
}

function togglePlay(r, el) {
  if (current && current.el !== el) stop();
  if (current && current.el === el) { stop(); return; }

  const audio = new Audio(`audio/${r.file}`);
  audio.controls = true;
  el.appendChild(audio);
  el.classList.add('playing');
  el.querySelector('.play').textContent = '❚❚';

  audio.onerror = () => {
    el.classList.add('failed');
    toast(`Could not play ${r.id}`);
  };

  audio.play().catch((e) => {
    // Autoplay blocked (common on iOS) — leave controls up so a tap works.
    if (e.name !== 'NotAllowedError') toast(`Could not play ${r.id}`);
  });

  audio.onended = () => {
    const wasPlayAll = playAllQueue.length > 0;
    stop();
    if (wasPlayAll) playNext();
  };
  current = { el, audio, r };
}

function stop() {
  if (!current) return;
  current.audio.pause();
  current.audio.remove();
  current.el.classList.remove('playing');
  const b = current.el.querySelector('.play');
  if (b) b.textContent = '▶';
  current = null;
}

let playAllQueue = [];
function playNext() {
  const r = playAllQueue.shift();
  if (!r) { $('#playall').classList.remove('on'); return; }
  const el = listEl.querySelector(`[data-id="${r.id}"]`);
  if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); togglePlay(r, el); }
  else playNext();
}

function render() {
  const rows = visible();
  listEl.innerHTML = '';
  if (!rows.length) {
    listEl.innerHTML = '<div class="empty">No messages match.</div>';
    return;
  }
  rows.forEach((r) => listEl.appendChild(card(r)));
}

function exportJson() {
  const clean = data.map(({ file, id, from, relation, note, duration, favorite }) =>
    ({ file, id, from, relation, note, duration, favorite }));
  const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'recordings.json';
  a.click();
  toast('Replace recordings.json with this file, then commit');
}

async function init() {
  data = await (await fetch('recordings.json')).json();
  applyEdits();

  const shared = new URLSearchParams(location.search).get('r');
  if (shared && data.some((r) => r.id === shared)) {
    soloId = shared;
    $('#solo-banner').hidden = false;
    $('.toolbar').hidden = true;
  }

  renderChips();
  render();

  if (soloId) {
    const el = listEl.querySelector(`[data-id="${soloId}"]`);
    if (el) togglePlay(data.find((r) => r.id === soloId), el);
  }

  $('#search').oninput = (e) => { query = e.target.value; render(); };

  $('#show-all').onclick = () => {
    soloId = null;
    $('#solo-banner').hidden = true;
    $('.toolbar').hidden = false;
    history.replaceState({}, '', location.pathname);
    stop();
    render();
  };

  $('#playall').onclick = (e) => {
    stop();
    if (playAllQueue.length) { playAllQueue = []; e.target.classList.remove('on'); return; }
    playAllQueue = visible().slice();
    e.target.classList.add('on');
    playNext();
  };

  $('#edit-toggle').onclick = (e) => {
    editMode = !editMode;
    e.target.classList.toggle('on', editMode);
    $('#export').hidden = !editMode;
    $('#shortcuts').hidden = !editMode;
    stop();
    render();
    if (editMode) {
      const first = visible()[0];
      if (first) {
        const el = listEl.querySelector(`[data-id="${first.id}"]`);
        togglePlay(first, el);
        el.querySelector('.e-from')?.focus();
      }
    }
  };

  document.addEventListener('keydown', (e) => {
    if (!editMode) return;
    if (e.key === 'Escape') { e.preventDefault(); replayFocused(); }
  });

  $('#export').onclick = exportJson;
}

init();
