/**
 * Phaseline - site behaviour: menu, work filter, comparison tabs, contact form, toast, and page swaps that keep the header and chat alive.
 */
(function () {
  'use strict';

  // Web3Forms access key (public by design; it can only send to the email it was created for). Set it in site.config.json, then run npm run config.
  const WEB3FORMS_KEY = '9e12a97a-d2f2-420a-820b-17f3acac00eb';
  const ICONS = '#i-';   // the icon set is inlined in every page (scripts/inline-icons.js)
  const icon = (name, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="${ICONS}${name}"/></svg>`;

  // STATE "scroll lock": the page scrolls only while nothing holds the lock. Every overlay (thank-you dialog, chat panel on phones) holds it under its own name,
  // so closing one cannot unlock the page while another is still open.
  const scrollHolders = new Set();
  window.lockScroll = function (who, on) {
    if (on) scrollHolders.add(who); else scrollHolders.delete(who);
    // the page itself (<html>) is the scroller, so that is what is locked. The body is left alone: giving it overflow:hidden turns it into its own
    // scroll box, and the sticky header then scrolls away with the page instead of staying put.
    document.documentElement.style.overflow = scrollHolders.size ? 'hidden' : '';
  };

  // ---------- toast ----------
  window.showToast = function (message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast' + (type === 'error' ? ' error' : '');
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.innerHTML = icon(type === 'error' ? 'warning-alt' : type === 'copy' ? 'copy' : 'checkmark-filled');
    const text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  };

  // ---------- header: current page, phone menu ----------
  const menu = () => document.getElementById('menu');
  const menuBtn = () => document.querySelector('.menu-btn');
  // The menu slides down to open and up to close: on close it keeps the "closing" class for the length of the slide, then hides.
  const menuOpen = () => { const m = menu(); return !!m && !m.hidden && !m.classList.contains('closing'); };
  let menuTimer = 0;
  function setMenu(open) {
    const m = menu(), b = menuBtn();
    if (!m || !b) return;
    clearTimeout(menuTimer);
    if (open) { m.hidden = false; m.classList.remove('closing'); }
    else if (!m.hidden) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) m.hidden = true;
      else { m.classList.add('closing'); menuTimer = setTimeout(() => { m.hidden = true; m.classList.remove('closing'); }, 220); }
    }
    b.setAttribute('aria-expanded', String(open));
    b.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    b.querySelector('use')?.setAttribute('href', ICONS + (open ? 'close' : 'menu'));
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('.menu-btn')) { setMenu(!menuOpen()); return; }
    if (menuOpen() && (e.target.closest('#menu a') || !e.target.closest('header'))) setMenu(false);
  });
  addEventListener('resize', () => { if (innerWidth >= 900) setMenu(false); });

  // ---------- per-page UI (re-run after every page swap) ----------
  function initPageUI() {
    // work page filter
    document.querySelectorAll('#work-filters [data-filter]').forEach((btn) => btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      document.querySelectorAll('#work-filters [data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      document.querySelectorAll('main article[data-category]').forEach((a) => {
        a.hidden = !(cat === 'all' || a.dataset.category.includes(cat));
      });
      const more = document.getElementById('more-situations');
      if (more) more.hidden = cat !== 'all';   // the extra situations belong to no single industry
    }));

    // flow diagrams are readable as they are; each one that starts below the fold draws its boxes in order, once, as it scrolls into view
    const fcs = document.querySelectorAll('.fc');
    if (fcs.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
      fcs.forEach((f) => {
        if (f.getBoundingClientRect().top < innerHeight * 0.85) return;
        let i = 0;
        f.querySelectorAll('.fc-chain > li, .fc-bridge').forEach((n) => n.style.setProperty('--i', i++));
        f.classList.add('fc-armed');
        io.observe(f);
      });
    }

    // home: "problem to launch" shows one step at a time with its picture; it moves on every 6 seconds on its own; a pick pauses it for 10 seconds
    clearInterval(window.__storyTimer);
    const story = document.getElementById('story');
    if (story) {
      const items = [...story.querySelectorAll('.flow > li')], panels = [...story.querySelectorAll('.sv')];
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let cur = 0, auto = false, lastPick = -1e9;   // a click or arrow key pauses the auto-advance for 10 s, then it carries on
      const show = (i, focus) => {
        cur = i;
        items.forEach((li, k) => {
          const on = k === i;
          li.classList.toggle('active', on);
          li.querySelector('[role=tab]').setAttribute('aria-selected', String(on));
          li.querySelector('[role=tab]').tabIndex = on ? 0 : -1;
          panels[k].classList.toggle('on', on);
        });
        if (focus) items[i].querySelector('[role=tab]').focus();
        if (auto) { clearTimeout(window.__storyTimer); window.__storyTimer = setTimeout(tick, 6000); }   // every step gets its own 6 s, so the fill line and the change stay in step
      };
      items.forEach((li, k) => {
        const h = li.querySelector('h3');
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'st-' + k; b.setAttribute('aria-controls', 'sv-' + k);
        b.textContent = h.textContent; h.textContent = ''; h.appendChild(b);
        li.setAttribute('role', 'presentation');
        panels[k].setAttribute('role', 'tabpanel'); panels[k].setAttribute('aria-labelledby', 'st-' + k);
        li.addEventListener('click', () => { lastPick = Date.now(); story.classList.remove('auto'); show(k); });
        b.addEventListener('keydown', (e) => {
          const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
          if (d) { e.preventDefault(); lastPick = Date.now(); story.classList.remove('auto'); show((cur + d + items.length) % items.length, true); }
        });
      });
      // tapping the picture moves on to the next step (the steps themselves stay the keyboard route)
      story.querySelector('.story-vis')?.addEventListener('click', () => { lastPick = Date.now(); story.classList.remove('auto'); show((cur + 1) % items.length); });
      story.querySelector('.flow').setAttribute('role', 'tablist');
      story.classList.add('on');
      show(0);
      let seen = false;
      const tick = () => {
        if (!seen || story.classList.contains('hold') || document.hidden || Date.now() - lastPick < 10000) { window.__storyTimer = setTimeout(tick, 1000); return; }   // not now: look again in a second
        story.classList.add('auto'); show((cur + 1) % items.length);
      };
      if (!reduced && 'IntersectionObserver' in window) {
        const io = new IntersectionObserver((es) => es.forEach((e) => {
          seen = e.isIntersecting;
          if (seen && Date.now() - lastPick >= 10000) { story.classList.add('auto'); show(cur); }
        }), { threshold: 0.4 });
        io.observe(story);
        story.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) story.classList.add('hold'); });   // only keyboard focus holds it; a mouse click leaves focus on the button
        story.addEventListener('focusout', () => story.classList.remove('hold'));
        auto = true;
        window.__storyTimer = setTimeout(tick, 6000);
      }
    }

    // services comparison: one service column at a time on phones
    const matrix = document.getElementById('matrix');
    const tabs = document.querySelectorAll('#matrix-tabs [data-tier]');
    const pick = (t) => {
      matrix.dataset.tier = t;
      tabs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tier === t)));
    };
    if (matrix) {
      tabs.forEach((b) => b.addEventListener('click', () => pick(b.dataset.tier)));
      pick('2');
    }
  }

  window.copyDeskEmail = function () {
    navigator.clipboard.writeText('connect@phaseline.in').then(() => {
      const use = document.querySelector('#copy-icon use');
      if (use) {
        use.setAttribute('href', ICONS + 'checkmark');
        setTimeout(() => use.setAttribute('href', ICONS + 'copy'), 2000);
      }
      showToast('Email address copied', 'copy');
    }).catch(() => showToast('Could not copy. The address is connect@phaseline.in', 'error'));
  };

  // ---------- contact form ----------
  // note when someone first touches the contact form; the server uses it to tell people from bots that post instantly
  ['focusin', 'input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => {
    const f = e.target.closest && e.target.closest('#project-intake-form, .pa-form');
    if (f && !f.dataset.t0) f.dataset.t0 = Date.now();
  }, true));

  // consent box: required before anything is sent
  window.showConsentError = function (e) {
    if (e) e.preventDefault(); // use our message instead of the browser bubble
    const box = document.getElementById('consent'), msg = document.getElementById('consent-error');
    if (msg) msg.hidden = false;
    if (box) { box.setAttribute('aria-invalid', 'true'); box.focus(); }
  };
  window.hideConsentError = function () {
    const msg = document.getElementById('consent-error');
    if (msg) msg.hidden = true;
    document.getElementById('consent')?.removeAttribute('aria-invalid');
  };

  // Sends an enquiry by two routes at once: our own database (api/contact.js) and an email to the team through Web3Forms.
  // It resolves as soon as either one works (the other keeps going in the background) and rejects only if both fail.
  // Used by the contact form and by the Phase AI chat.
  window.sendLead = function ({ name, company, email, phone, details, elapsed, trap }) {
    const saved = fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, company, email, phone, details, consent: true, elapsed, website: trap }),
      signal: AbortSignal.timeout(15000),
    }).then((r) => { if (!r.ok) throw new Error(r.status); });
    const emailed = (WEB3FORMS_KEY.startsWith('YOUR_') || trap || elapsed < 2000)
      ? Promise.reject(new Error('email route off'))
      : fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          keepalive: true, // the email still goes if the visitor closes the page right away
          body: JSON.stringify({
            access_key: WEB3FORMS_KEY,
            subject: `New enquiry from ${company} (${name})`,
            from_name: 'Phaseline website',
            name, email, phone, company,
            message: details,
            consent: `Agreed to the Privacy Policy on ${new Date().toISOString()}`,
            botcheck: '',
          }),
          signal: AbortSignal.timeout(45000), // generous: a slow reply must not be reported as a failure while the email is still on its way
        }).then(async (r) => { if (!r.ok || !(await r.json()).success) throw new Error(r.status); });
    return Promise.any([saved, emailed]).then(() => undefined);
  };

  window.submitProjectBrief = async function (e) {
    if (e) e.preventDefault();

    const val = (id) => document.getElementById(id)?.value.trim();
    const name = val('full-name'), company = val('company-name'), email = val('email'), phone = val('phone'), details = val('project-details');

    if (!name || !company || !email || !phone || !details) {
      window.showToast('Please complete all required fields (*)', 'error');
      return;
    }
    if (!document.getElementById('consent')?.checked) { window.showConsentError(); return; }

    // one send at a time: extra clicks while it is going are ignored
    const sendForm = e?.target;
    if (sendForm?.dataset?.sending) return;
    if (sendForm?.dataset) sendForm.dataset.sending = '1';
    const btn = e?.submitter;
    const labelText = btn?.textContent;
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Sending...'; }
    const done = () => {
      if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = labelText; }
      if (sendForm?.dataset) delete sendForm.dataset.sending;
    };

    try {
      await window.sendLead({ name, company, email, phone, details, elapsed: Date.now() - Number(sendForm?.dataset?.t0 || Date.now()), trap: document.getElementById('website')?.value });
    } catch (_) {
      done();
      window.showToast('Could not send. Please WhatsApp or email us directly.', 'error');
      return;
    }
    done();
    showConfirmation({ name, company, email, phone, details });
    document.getElementById('project-intake-form')?.reset();
  };

  // ---------- thank-you dialog ----------
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let confFrom = null;

  function showConfirmation({ name, company, email, phone, details }) {
    let m = document.getElementById('confirmation-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'confirmation-modal';
      m.className = 'overlay';
      m.hidden = true;
      m.setAttribute('role', 'dialog');
      m.setAttribute('aria-modal', 'true');
      m.setAttribute('aria-labelledby', 'conf-title');
      document.body.appendChild(m);
      m.addEventListener('click', (ev) => {
        if (ev.target === m || ev.target.closest('[data-close]')) closeConfirmationModal();
        else if (ev.target.closest('[data-copy]')) copyDossier();
      });
      m.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Tab') return;
        const f = [...m.querySelectorAll('a[href], button')];
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
        else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
      });
    }
    const wa = 'https://wa.me/918595475007?text=' + encodeURIComponent(`Hi, I'd like to discuss a project.\nName: ${name}\nCompany: ${company}\nPhone: ${phone}\nDetails: ${details}`);
    m.innerHTML = `
      <div class="dialog">
        <header>${icon('checkmark-filled', 'ic ic-lg')}<h2 class="h4" id="conf-title">Message Received</h2></header>
        <div class="in">
          <p>Thank you, ${esc(name)}. Your project details for <strong>${esc(company)}</strong> have been received.</p>
          <div class="kv">
            <div><span>Direct channel</span><span>${esc(phone)} / ${esc(email)}</span></div>
            <div><span>Response</span><span>Within 1 hour</span></div>
          </div>
          <a class="btn btn-primary" href="${wa}" target="_blank" rel="noopener noreferrer">Send via WhatsApp</a>
          <button class="btn btn-secondary" type="button" data-copy>Copy Summary</button>
        </div>
        <footer><button class="btn btn-secondary btn-sm" type="button" data-close>Close</button></footer>
      </div>`;
    confFrom = document.activeElement;
    m.hidden = false;
    window.lockScroll('thanks', true);
    m.querySelector('[data-close]').focus();
  }

  window.closeConfirmationModal = function () {
    const m = document.getElementById('confirmation-modal');
    if (!m || m.hidden) return;
    m.hidden = true;
    window.lockScroll('thanks', false);
    if (confFrom && document.contains(confFrom)) confFrom.focus();
    confFrom = null;
  };

  window.copyDossier = function () {
    const text = 'Phaseline project brief\nResponse within 1 hour\nEmail: connect@phaseline.in\nWhatsApp: +91 85954 75007';
    navigator.clipboard.writeText(text).then(() => window.showToast('Summary copied to clipboard', 'copy'));
  };

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeConfirmationModal();
    if (menuOpen()) { setMenu(false); menuBtn()?.focus(); }
  });

  // ---------- prefill the form from the link (e.g. ?tier=presence) ----------
  function handleUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const tier = params.get('tier');
    const project = params.get('project');
    const detailsField = document.getElementById('project-details');
    const interest = {
      presence: "I'm interested in the Web Presence service.",
      operations: "I'm interested in the Business Systems service.",
      commerce: "I'm interested in the Custom Software & AI service.",
      audit: "I'd like to book a feasibility audit.",
      care: "I'd like to add Phaseline Care.",
    };
    if (tier && interest[tier] && detailsField && !detailsField.value) detailsField.value = interest[tier] + ' ';
    if (project && detailsField) detailsField.value = `Interested in a project similar to the "${project}" build.`;
  }

  // ---------- client-side navigation: swap <main> and <footer>, keep the header and the chat alive ----------
  const pages = new Map();
  const load = (url) => {
    const key = new URL(url, location.href).pathname;
    if (!pages.has(key)) {
      pages.set(key, fetch(key).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch((e) => { pages.delete(key); throw e; }));
    }
    return pages.get(key);
  };
  const internal = (a) => a && a.origin === location.origin && !a.target && !a.hasAttribute('download') && !/\.(xml|txt|json|pdf|webmanifest)$/i.test(a.pathname);
  let lastPath = location.pathname;

  ['pointerenter', 'touchstart'].forEach((ev) =>
    document.addEventListener(ev, (e) => {
      const a = e.target.closest?.('a[href]');
      if (internal(a) && a.pathname !== location.pathname) load(a.href).catch(() => {});
    }, { capture: true, passive: true })
  );

  // the header stays; only the highlighted page changes
  function syncChrome(doc) {
    const now = new Set([...doc.querySelectorAll('header a[aria-current]')].map((a) => a.getAttribute('href')));
    document.querySelectorAll('header a[href]').forEach((a) => {
      if (now.has(a.getAttribute('href')) && a.closest('nav')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    setMenu(false);
  }

  // Back / Forward: every history entry remembers where the page was scrolled
  let navigating = false, saveTimer = 0, overlayBack = null, resolveBack = null;
  const jump = (y) => scrollTo({ top: y, behavior: 'instant' });   // a new page starts at once, never gliding up from the old position
  const saveY = () => {
    if (navigating) return; // while a page is being swapped the old position must not be written onto the entry we are going to
    try { history.replaceState({ ...(history.state || {}), y: Math.round(window.scrollY) }, ''); } catch (_) { /* ignore */ }
  };
  addEventListener('scroll', () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveY, 120); }, { passive: true });
  addEventListener('pagehide', saveY);

  // a reload (or coming back from another website) returns to the same place, not the top
  const navType = (performance.getEntriesByType('navigation')[0] || {}).type;
  if (history.state && history.state.overlay) history.replaceState({ ...history.state, overlay: false }, '');
  if (history.state && history.state.y > 0 && !location.hash && (navType === 'reload' || navType === 'back_forward')) {
    addEventListener('load', () => setTimeout(() => jump(history.state.y), 300), { once: true });
  }

  // an open thank-you dialog or the chat panel gets its own history entry, so Back closes it first and leaves the page where it is
  const overlayOpen = () => {
    const c = document.getElementById('confirmation-modal'), m = menu();
    return !!(c && !c.hidden) || !!(m && !m.hidden) || document.getElementById('phase-ai')?.dataset.state === 'open';   // the phone menu counts too, so Back closes it instead of leaving the site
  };
  let overlayWasOpen = false;
  new MutationObserver((recs) => {
    if (!recs.some((r) => ['confirmation-modal', 'phase-ai', 'menu'].includes(r.target.id))) return;
    const open = overlayOpen();
    if (open && !overlayWasOpen) {
      saveY();
      if (!(history.state && history.state.overlay)) history.pushState({ ...(history.state || {}), overlay: true }, '');
    } else if (!open && overlayWasOpen && history.state && history.state.overlay) {
      overlayBack = new Promise((r) => { resolveBack = r; setTimeout(r, 400); });
      history.back(); // closed with the X, Esc or a tap outside: remove the entry we added
    }
    overlayWasOpen = open;
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'data-state'] });

  // STATE MACHINE "page swap": idle -> fetching -> swapped -> idle. Only the LATEST request may finish: each go() takes a number,
  // and a swap whose number is no longer current stops quietly, so a slow earlier page can never replace the page asked for last.
  let navSeq = 0;
  async function go(url, push = true, restoreY = 0) {
    const mine = ++navSeq;
    if (push) saveY();
    navigating = true;
    try { await swap(url, push, restoreY, () => mine === navSeq); } finally { if (mine === navSeq) navigating = false; }
  }

  async function swap(url, push, restoreY, current) {
    const u = new URL(url, location.href);
    let html;
    try { html = await load(u.href); } catch (_) { if (current()) location.href = u.href; return; }
    if (overlayBack) await overlayBack;
    if (!current()) return;   // a newer click or Back took over while this page was loading
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const main = doc.querySelector('main'), foot = doc.querySelector('footer');
    if (!main) { location.href = u.href; return; }

    closeConfirmationModal();
    if (push) {
      // from inside an open dialog or the chat panel the new page takes over that entry, so no leftover entry is left behind
      if (history.state && history.state.overlay) history.replaceState({ y: 0 }, '', u.href); else history.pushState({ y: 0 }, '', u.href);
    }
    lastPath = u.pathname;
    document.title = doc.title;
    document.querySelector('meta[name=description]')?.setAttribute('content', doc.querySelector('meta[name=description]')?.content || '');

    // the new page is swapped in behind the phone menu while it is still solid, so the menu lifts away to reveal it and the new page eases in
    main.classList.add('page-in');
    document.querySelector('main').replaceWith(main);
    if (foot) { foot.classList.add('page-in'); document.querySelector('footer')?.replaceWith(foot); }
    syncChrome(doc);
    jump(0);
    initPageUI();
    handleUrlParams();
    // a link to /work#tanish jumps straight to that card
    const target = u.hash && document.querySelector(u.hash);
    if (target) target.scrollIntoView();
    else if (restoreY > 0) jump(restoreY); // Back / Forward: return to exactly where the visitor was on that page
    document.getElementById('main')?.focus({ preventScroll: true });
  }

  history.scrollRestoration = 'manual';
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!internal(a) || a.pathname === location.pathname) return;
    e.preventDefault();
    go(a.href);
  });
  addEventListener('popstate', (e) => {
    if (resolveBack) { resolveBack(); resolveBack = null; overlayBack = null; }
    // Back on an open dialog closes it (the chat panel closes itself); the page stays where it was
    if (location.pathname === lastPath) { closeConfirmationModal(); setMenu(false); return; }
    go(location.href, false, (e.state && e.state.y) || 0);
  });

  document.addEventListener('DOMContentLoaded', () => {
    initPageUI();
    handleUrlParams();
    (window.requestIdleCallback || setTimeout)(() => document.querySelectorAll('header nav a').forEach((a) => internal(a) && load(a.href).catch(() => {})));
  });
})();
