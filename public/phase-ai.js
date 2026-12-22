/**
 * Phase AI: the chat that opens from the "Ask Phase AI" button at the bottom right.
 * Common questions are answered here from ai-answers.json (no AI call). Anything else goes to /api/chat.
 * Nothing is stored in the browser: the conversation lives in memory and is gone when the page is reloaded.
 */
(function () {
  'use strict';

  const Match = window.PhaseAIMatch;
  const HOURLY_LIMIT = 10;           // AI messages per visitor per hour (the server enforces the same number)
  const MAX_TYPED = 300;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
  const icon = (name) => '<svg aria-hidden="true" focusable="false"><use href="/icons.svg#i-' + name + '"/></svg>';

  const S = { data: null, loading: null, open: false, started: false, msgs: [], aiUsed: [], left: null, brief: '', lastQuestion: '', session: '', formOpen: false };
  let launch, scrim, drawer, log, input, sendBtn, leftEl;

  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const norm = (p) => p.replace(/\.html$/, '').replace(/\/index$/, '/').replace(/(.)\/$/, '$1');
  const pageKey = () => { const p = norm(location.pathname).replace(/^\//, ''); return ['services', 'work', 'process', 'contact'].includes(p) ? p : 'default'; };
  const lockScroll = (on) => (window.lockScroll ? window.lockScroll('chat', on) : (document.body.style.overflow = on ? 'hidden' : ''));   // shared lock: see site.js
  const fullScreen = () => matchMedia('(max-width: 639px)').matches;   // the panel covers the whole screen on phones

  function loadData() {
    if (S.data) return Promise.resolve(S.data);
    return (S.loading = S.loading || fetch('/ai-answers.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => (S.data = d)).catch((e) => { S.loading = null; throw e; }));
  }

  // ---------- building the pieces ----------
  function build() {
    launch = el('button', 'pa-launch', icon('chat') + '<span>Ask Phase AI</span>');
    launch.type = 'button';
    launch.setAttribute('aria-expanded', 'false');
    launch.setAttribute('aria-controls', 'phase-ai');

    scrim = el('div', 'pa-scrim');
    scrim.hidden = true;

    drawer = el('section', 'pa',
      '<div class="pa-head"><div class="pa-title"><strong>Phase AI</strong><span class="pa-status">Answers in English &amp; Hinglish</span></div>' +
        '<button class="pa-close" type="button" aria-label="Close chat">' + icon('close') + '</button></div>' +
      '<div class="pa-log" role="log" aria-live="polite" aria-label="Conversation"></div>' +
      '<div class="pa-foot">' +
        '<form class="pa-input" autocomplete="off"><input type="text" maxlength="' + MAX_TYPED + '" placeholder="Ask in English or Hinglish" aria-label="Your message" enterkeyhint="send">' +
          '<button class="pa-send" type="submit" aria-label="Send message">' + icon('send') + '</button></form>' +
        '<div class="pa-direct"><span class="pa-note">AI assistant. The team confirms every detail. Messages the AI answers are saved. <a href="/privacy">Privacy</a></span><span class="pa-left" aria-live="polite"></span></div>' +
      '</div>');
    drawer.id = 'phase-ai';
    drawer.hidden = true;
    drawer.dataset.state = 'closed';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Phase AI chat');
    document.body.append(launch, scrim, drawer);

    log = drawer.querySelector('.pa-log');
    input = drawer.querySelector('.pa-input input');
    sendBtn = drawer.querySelector('.pa-send');
    leftEl = drawer.querySelector('.pa-left');

    launch.addEventListener('click', () => (S.open ? close() : open()));
    launch.addEventListener('pointerenter', () => loadData().catch(() => {}), { once: true });
    scrim.addEventListener('click', () => close());
    drawer.querySelector('.pa-close').addEventListener('click', () => close());
    drawer.querySelector('.pa-input').addEventListener('submit', (e) => { e.preventDefault(); const t = input.value; input.value = ''; submit(t); });
    drawer.addEventListener('keydown', trapTab);
    drawer.addEventListener('click', onLink);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.open) close(); });
    addEventListener('popstate', () => close()); // Back closes it the same way as the X
    // on a phone the full-screen panel shrinks to what the on-screen keyboard leaves visible
    if (window.visualViewport) visualViewport.addEventListener('resize', fit);

    const prefetch = () => loadData().catch(() => {});
    if (window.requestIdleCallback) requestIdleCallback(prefetch, { timeout: 4000 }); else setTimeout(prefetch, 2500);
  }

  function fit() {
    if (!drawer) return;
    if (S.open && fullScreen() && window.visualViewport) drawer.style.height = visualViewport.height + 'px'; else drawer.style.height = '';
  }

  let closeTimer = 0;   // the pending "finish closing" step: a reopen or a second close replaces it, so an old close can never cut a newer one short
  function open() {
    if (S.open) return;
    clearTimeout(closeTimer);
    S.open = true;
    scrim.hidden = false;
    requestAnimationFrame(() => scrim.classList.add('on'));
    drawer.hidden = false;
    drawer.dataset.state = 'open';
    launch.setAttribute('aria-expanded', 'true');
    lockScroll(true);
    fit();
    S.session = S.session || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
    start();
    setTimeout(() => { if (S.open && !fullScreen()) input.focus(); }, 200);
  }

  function close(immediate, keepFocus, after) {
    if (!S.open) return;
    S.open = false;
    launch.setAttribute('aria-expanded', 'false');
    scrim.classList.remove('on');
    const done = () => {
      if (S.open) return;
      drawer.hidden = true; drawer.dataset.state = 'closed'; scrim.hidden = true;
      fit();
      lockScroll(false);
      if (!keepFocus && !immediate) launch.focus({ preventScroll: true });
      if (after) requestAnimationFrame(after);   // runs once the page can scroll again
    };
    if (immediate || reduced) done();
    else { drawer.dataset.state = 'closing'; clearTimeout(closeTimer); closeTimer = setTimeout(done, 160); }
  }

  function trapTab(e) {
    if (e.key !== 'Tab') return;
    const items = [...drawer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not(.hp), textarea:not([disabled])')].filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // buttons that lead to a page or a section on this site: same page scrolls, another page lets the site's own navigation take over
  function onLink(e) {
    const a = e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (norm(url.pathname) === norm(location.pathname)) {
      e.preventDefault();
      const target = url.hash && document.querySelector(url.hash);
      close(false, true, () => { if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); });
    } else {
      close(true, true);
    }
  }

  // ---------- the conversation ----------
  function scrollLog() { requestAnimationFrame(() => { log.scrollTo({ top: log.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }); }
  function clearChips() { log.querySelectorAll('.pa-chips').forEach((n) => n.remove()); }
  // STATE "busy": the chat is locked while ANY job is running. Each job (a question being answered, the form being sent) holds the lock under its own name,
  // so one finishing cannot unlock the chat while the other is still going.
  const busyBy = new Set();
  function setBusy(on, who = 'turn') {
    if (on) busyBy.add(who); else busyBy.delete(who);
    drawer.dataset.busy = busyBy.size ? '1' : '0'; sendBtn.disabled = busyBy.size > 0;
  }
  const fill = (s, vars = {}) => String(s).replace(/\{\{(\w+)\}\}/g, (m, k) => (vars[k] != null ? vars[k] : m));

  function addUser(text) {
    const n = el('div', 'pa-msg pa-user');
    n.textContent = text;
    log.appendChild(n);
    S.msgs.push({ role: 'user', content: text });
    scrollLog();
  }

  // an answer: plain paragraphs and bullet lists, then its buttons
  function addAI(text, opts = {}) {
    const wrap = el('div', 'pa-msg pa-ai');
    const lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean);
    let list = null;
    lines.forEach((line) => {
      if (/^[-•]\s+/.test(line)) { list = list || wrap.appendChild(el('ul')); list.appendChild(el('li')).textContent = line.replace(/^[-•]\s+/, ''); }
      else { list = null; wrap.appendChild(el('p')).textContent = line; }
    });
    if (opts.icon) wrap.insertBefore(el('div', 'pa-done', icon('checkmark')), wrap.firstChild);
    log.appendChild(wrap);
    S.msgs.push({ role: 'assistant', content: text });
    if (opts.actions && opts.actions.length) wrap.appendChild(actionRow(opts.actions));
    if (opts.choices && opts.choices.length) wrap.appendChild(choiceRow(opts.choices));
    if (opts.chips && opts.chips.length) wrap.appendChild(choiceRow(opts.chips));
    scrollLog();
    return wrap;
  }

  function showTyping() {
    const n = el('div', 'pa-msg pa-typing', '<i></i><i></i><i></i>');
    n.setAttribute('role', 'status'); n.setAttribute('aria-label', 'Phase AI is typing');
    log.appendChild(n); setBusy(true, 'turn'); scrollLog();
    return () => { n.remove(); setBusy(false, 'turn'); };
  }

  const whatsappMsg = () => (S.lastQuestion ? `Hi Phaseline, I was chatting with Phase AI. My question: ${S.lastQuestion}` : "Hi, I'd like to discuss a project.");
  function actionNode(id, isFirstForm) {
    const a = S.data.actions[id];
    if (!a) return null;
    const label = a.label;
    if (a.type === 'form') { const b = el('button', 'pa-chip is-primary'); b.textContent = label; b.type = 'button'; b.addEventListener('click', () => showForm()); return b; }
    const n = el('a', 'pa-chip'); n.textContent = label;
    if (a.type === 'whatsapp') { n.href = `${S.data.contact.whatsappLink}?text=${encodeURIComponent(whatsappMsg())}`; n.target = '_blank'; n.rel = 'noopener noreferrer'; }
    else if (a.type === 'email') n.href = `mailto:${S.data.contact.email}?subject=${encodeURIComponent('Enquiry from Phase AI chat')}&body=${encodeURIComponent(whatsappMsg())}`;
    else n.href = a.href;
    return n;
  }
  function actionRow(ids) {
    const row = el('div', 'pa-chips');
    ids.forEach((id) => { const n = actionNode(id); if (n) row.appendChild(n); });
    return row;
  }
  function choiceRow(items) {
    const row = el('div', 'pa-chips');
    items.forEach((c) => { const b = el('button', 'pa-chip'); b.textContent = c.label; b.type = 'button'; b.addEventListener('click', () => ask(c)); row.appendChild(b); });
    return row;
  }

  // a starter or choice button behaves like a typed question that always has a stored answer
  async function ask(c) {
    clearChips();
    addUser(c.label);
    S.lastQuestion = c.label;
    const entry = S.data.entries.find((e) => e.id === c.entry);
    if (entry) await replyLocal(entry, false);
  }

  async function replyLocal(entry, hinglish) {
    const stop = showTyping();
    await wait(500);   // a short beat, so the answer does not appear before the visitor has seen their own message
    stop();
    const text = hinglish && entry.hi ? entry.hi : entry.answer;
    const choices = entry.choices ? S.data.choices[entry.choices] : null;
    addAI(text, { actions: entry.actions, choices });
    if (entry.openForm) setTimeout(() => showForm(true), reduced ? 0 : 300);
  }

  function limitReply(kind, hinglish) {
    const m = S.data[kind];
    addAI(hinglish && m.hi ? m.hi : m.answer, { actions: m.actions });
  }

  async function submit(raw) {
    const text = String(raw).replace(/\s+/g, ' ').trim().slice(0, MAX_TYPED);
    if (!text || drawer.dataset.busy === '1') return;
    try { await loadData(); } catch (_) { addUser(text); addAI("I can't load my answers right now. The team can help directly.", { actions: [] }); return; }
    clearChips();
    addUser(text);
    S.lastQuestion = text;
    const hinglish = Match ? Match.isHinglish(text) : false;
    const entry = Match ? Match.find(text, S.data.entries) : null;
    if (entry) return replyLocal(entry, hinglish);
    return askAI(text, hinglish);
  }

  async function askAI(text, hinglish) {
    const now = Date.now();
    S.aiUsed = S.aiUsed.filter((t) => now - t < 3600e3);
    if (S.aiUsed.length >= HOURLY_LIMIT) { updateLeft(0); return limitReply('limit', hinglish); }
    const stop = showTyping();
    let body = null, status = 0;
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: S.msgs.slice(-6), session: S.session, page: pageKey() }),
        signal: AbortSignal.timeout(25000),
      });
      status = r.status;
      body = await r.json().catch(() => null);
    } catch (_) { status = 0; }
    stop();
    if (status === 200 && body && body.reply) {
      S.aiUsed.push(now);
      if (body.brief) S.brief = body.brief;
      updateLeft(typeof body.left === 'number' ? body.left : HOURLY_LIMIT - S.aiUsed.length);
      const actions = (body.actions || []).filter((id) => S.data.actions[id]);
      addAI(body.reply, { actions });
      return;
    }
    if (status === 429 && body && body.error === 'limit') { updateLeft(0); return limitReply('limit', hinglish); }
    if (status === 429) return limitReply('busy', hinglish);
    limitReply('fallback', hinglish);
  }

  function updateLeft(n) {
    S.left = n;
    leftEl.textContent = n <= 0 ? 'Question limit reached' : n <= 3 ? `${n} question${n === 1 ? '' : 's'} left this hour` : '';
  }

  function start() {
    if (S.started) return;
    S.started = true;
    loadData().then((d) => {
      const greeting = d.entries.find((e) => e.id === 'greeting');
      const starters = (d.starters[pageKey()] || d.starters.default).concat([{ label: 'Start a project', form: true }]);
      const first = addAI(greeting.answer, {});
      const row = el('div', 'pa-chips');
      starters.forEach((s) => {
        const b = el('button', 'pa-chip' + (s.form ? ' is-primary' : '')); b.textContent = s.label;
        b.type = 'button';
        b.addEventListener('click', () => (s.form ? (clearChips(), addUser(s.label), showForm()) : ask(s)));
        row.appendChild(b);
      });
      first.appendChild(row);
    }).catch(() => {
      S.started = false;
      addAI("I can't load right now. The team can help directly, and replies come within 1 hour.", {});
    });
  }

  // ---------- the in-chat form ----------
  function showForm(afterAnswer) {
    if (S.formOpen) { const f = log.querySelector('.pa-form'); if (f) { f.scrollIntoView({ block: 'nearest' }); f.querySelector('input').focus(); } return; }
    S.formOpen = true;
    clearChips();
    const userBits = S.msgs.filter((m) => m.role === 'user').map((m) => m.content).filter((t) => t.split(/\s+/).length > 2).slice(-2).join('. ');
    const details = S.brief || userBits || '';
    const hinglish = Match && Match.isHinglish(S.lastQuestion || '');
    const intro = S.data.entries.find((e) => e.id === 'start_project');
    // from the "I want a website" answer the form joins that message; from a button it comes with its own short invitation
    const holder = afterAnswer ? [...log.querySelectorAll('.pa-ai')].pop() || log.lastElementChild : addAI(hinglish && intro.hi ? intro.hi : intro.answer, {});
    const f = el('form', 'pa-form');
    f.noValidate = true;
    f.innerHTML =
      '<div class="row"><div><label for="pa-name">Your name</label><input id="pa-name" type="text" autocomplete="name" required></div>' +
      '<div><label for="pa-co">Business name</label><input id="pa-co" type="text" autocomplete="organization" required></div></div>' +
      '<div class="row"><div><label for="pa-em">Email</label><input id="pa-em" type="email" autocomplete="email" inputmode="email" required></div>' +
      '<div><label for="pa-ph">Phone or WhatsApp</label><input id="pa-ph" type="tel" autocomplete="tel" inputmode="tel" required></div></div>' +
      '<div><label for="pa-de">What do you need?</label><textarea id="pa-de" rows="3" maxlength="900" required></textarea></div>' +
      '<input class="hp" type="text" name="url2" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<label class="consent" for="pa-ok"><input id="pa-ok" type="checkbox" required><span>I agree to Phaseline using these details to reply to my enquiry, as described in the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span></label>' +
      '<p class="err" role="alert" hidden></p>' +
      '<button type="submit">Send to the team</button>';
    f.querySelector('#pa-de').value = details;
    holder.appendChild(f);
    f.addEventListener('submit', (e) => sendForm(e, f, holder));
    scrollLog();
    setTimeout(() => f.querySelector('#pa-name').focus({ preventScroll: true }), 150);
  }

  async function sendForm(e, f, holder) {
    e.preventDefault();
    if (f.dataset.sending) return;
    const v = (id) => f.querySelector(id).value.trim();
    const name = v('#pa-name'), company = v('#pa-co'), email = v('#pa-em'), phone = v('#pa-ph'), details = v('#pa-de');
    const err = f.querySelector('.err');
    const checks = [['#pa-name', name], ['#pa-co', company], ['#pa-em', /^\S+@\S+\.\S+$/.test(email)], ['#pa-ph', phone.replace(/\D/g, '').length >= 7], ['#pa-de', details]];
    let bad = null;
    checks.forEach(([id, ok]) => { const n = f.querySelector(id); const good = typeof ok === 'string' ? ok.length > 0 : ok; n.setAttribute('aria-invalid', good ? 'false' : 'true'); if (!good && !bad) bad = n; });
    const consent = f.querySelector('#pa-ok');
    if (!bad && !consent.checked) bad = consent;
    if (bad) { err.hidden = false; err.textContent = bad === consent ? 'Please tick the box to agree before sending.' : 'Please check the highlighted fields.'; bad.focus(); return; }
    err.hidden = true;
    f.dataset.sending = '1';
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Sending...';
    setBusy(true, 'form');
    try {
      await window.sendLead({ name, company, email, phone, details: '[Via Phase AI chat] ' + details, elapsed: Date.now() - Number(f.dataset.t0 || Date.now()), trap: f.querySelector('.hp').value });
    } catch (_) {
      setBusy(false, 'form');
      delete f.dataset.sending; btn.disabled = false; btn.textContent = 'Send to the team';
      err.hidden = false; err.textContent = 'That did not go through. Please try again, or message the team directly.';
      holder.appendChild(actionRow(['whatsapp', 'email']));
      scrollLog();
      return;
    }
    setBusy(false, 'form');
    S.formOpen = false;
    f.remove();
    const m = S.data.formDone;
    const hinglish = Match && Match.isHinglish(S.lastQuestion || '');
    addAI(fill(hinglish && m.hi ? m.hi : m.answer, { name }), { actions: m.actions, icon: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
