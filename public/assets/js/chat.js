/* RWD — the website chat assistant.

   A button in the corner opens a chat panel. Messages go to /api/chat/, which
   answers from the site's own project content (see src/lib/chat-core.ts).
   When the visitor has given a name and a phone number, the server says so,
   and this file posts that lead to /api/lead/: the same endpoint, Sheet and
   rules as every form on the site.

   Same rule as lead-forms.js: never tell the visitor their details were sent
   unless /api/lead/ confirmed it. If the assistant is unavailable, the panel
   turns into a call-back form, with the phone and WhatsApp links, so a
   visitor who wanted to talk is never left with nothing.

   The conversation lives in sessionStorage, so it follows the visitor from
   page to page and is gone when the tab closes. Every message is inserted as
   text, never as HTML. */

(function () {
  'use strict';

  var CHAT = '/api/chat/';
  var LEAD = '/api/lead/';
  var KEY = 'rwd-chat-v1';
  var MAX_CHARS = 1500;
  var MAX_MESSAGES = 40;
  var PHONE = '044 4009 4009';
  var TEL = 'tel:+914440094009';
  var WHATSAPP = 'https://api.whatsapp.com/send?phone=919500018201';
  var GREETING = 'Hello! I’m RWD’s assistant. Ask me about our projects, plots and homes in Chennai, or how to book a site visit.';
  var CHIPS = ['Which projects are selling now?', 'Plots near Sriperumbudur', 'Book a site visit', 'Request a call back'];

  var state = load();
  var busy = false;
  var root, log, form, input, send, chips, cbForm;

  function load() {
    try {
      var s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (s && Array.isArray(s.messages)) return s;
    } catch (e) { /* private mode or bad JSON: start fresh */ }
    return { messages: [], leadSent: false, open: false };
  }
  function save() {
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---- analytics (no-op without the Google tag) ---------------------- */
  function track(name, params) {
    if (typeof window.gtag !== 'function') return;
    try { window.gtag('event', name, params || {}); } catch (e) { /* never break chat */ }
  }
  function trackLead(project) {
    track('generate_lead', { form_route: 'chat', project: project || undefined, page_path: location.pathname });
    var tag = document.getElementById('rwd-gtag');
    var sendTo = tag && tag.dataset.adsSendTo;
    if (sendTo) track('conversion', { send_to: sendTo });
  }

  /* ---- rendering ----------------------------------------------------- */
  function bubble(role, text) {
    var b = el('div', 'rc-msg rc-' + role);
    b.appendChild(el('p', null, text));
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
    return b;
  }

  /* A note from the site itself, not the assistant: errors and fallbacks,
     with the phone and WhatsApp links as real links. */
  function note(text, withContacts) {
    var b = el('div', 'rc-msg rc-note');
    b.appendChild(el('p', null, text));
    if (withContacts) {
      var p = el('p', 'rc-links');
      var call = el('a', null, 'Call ' + PHONE); call.href = TEL;
      var wa = el('a', null, 'WhatsApp us'); wa.href = WHATSAPP; wa.target = '_blank'; wa.rel = 'noopener';
      p.appendChild(call); p.appendChild(wa);
      b.appendChild(p);
    }
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
  }

  function renderAll() {
    log.textContent = '';
    bubble('assistant', GREETING);
    state.messages.forEach(function (m) { bubble(m.role, m.content); });
    chips.hidden = state.messages.length > 0;
  }

  function setBusy(on) {
    busy = on;
    send.disabled = on;
    var t = log.querySelector('.rc-typing');
    if (on && !t) {
      t = el('div', 'rc-msg rc-assistant rc-typing');
      t.setAttribute('aria-label', 'Assistant is typing');
      t.appendChild(el('span')); t.appendChild(el('span')); t.appendChild(el('span'));
      log.appendChild(t);
      log.scrollTop = log.scrollHeight;
    } else if (!on && t) {
      t.remove();
    }
  }

  /* ---- the call-back form (fallback, and the "Request a call back" chip) */
  function showCallback(why) {
    if (state.leadSent) { note('We already have your details. The RWD team will call you soon.', true); return; }
    if (why) note(why, true);
    if (cbForm && cbForm.isConnected) { cbForm.querySelector('input').focus(); return; }
    cbForm = el('form', 'rc-cb');
    cbForm.innerHTML =
      '<p class="rc-cb-h">Leave your number and our sales team will call you.</p>' +
      '<label><span>Name</span><input name="name" autocomplete="name" required maxlength="120"></label>' +
      '<label><span>Mobile</span><input name="phone" type="tel" autocomplete="tel" required maxlength="20" inputmode="tel"></label>' +
      '<button type="submit">Request a call back</button>';
    cbForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = cbForm.querySelector('button');
      btn.disabled = true; btn.textContent = 'Sending…';
      sendLead({
        name: cbForm.elements.name.value.trim(),
        phone: cbForm.elements.phone.value.trim(),
        summary: 'Asked for a call back from the website chat.'
      }).then(function (ok) {
        if (ok) cbForm.remove();
        else { btn.disabled = false; btn.textContent = 'Request a call back'; }
      });
    });
    log.appendChild(cbForm);
    log.scrollTop = log.scrollHeight;
    cbForm.querySelector('input').focus();
  }

  /* ---- talking to the server ----------------------------------------- */
  function transcript() {
    var t = state.messages.map(function (m) {
      return (m.role === 'user' ? 'Visitor: ' : 'Assistant: ') + m.content;
    }).join('\n');
    // The lead endpoint keeps 2000 characters a field: keep the latest part.
    return t.length > 1900 ? '…' + t.slice(-1900) : t;
  }

  function sendLead(lead) {
    var body = {
      route: 'chat',
      name: lead.name,
      phone: lead.phone,
      email: lead.email || undefined,
      project: lead.project || undefined,
      message: lead.summary || undefined,
      transcript: transcript() || undefined,
      page: location.pathname
    };
    return fetch(LEAD, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'not delivered');
        state.leadSent = true; save();
        trackLead(lead.project);
        note('Your details have been sent to the RWD sales team.');
        return true;
      })
      .catch(function (err) {
        if (window.console) console.warn('[RWD chat] lead not delivered:', err.message);
        note('Sorry, we could not save your details just now. Please call us directly so nothing is missed.', true);
        return false;
      });
  }

  function ask(text) {
    text = text.trim();
    if (!text || busy) return;
    if (text === 'Request a call back') { showCallback(); return; }
    if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS);
    if (state.messages.length >= MAX_MESSAGES - 1) {
      showCallback('This chat has got long. The quickest way forward is a call with our sales team.');
      return;
    }
    if (!state.messages.length) track('chat_start', { page_path: location.pathname });
    chips.hidden = true;
    state.messages.push({ role: 'user', content: text });
    save();
    bubble('user', text);
    setBusy(true);

    fetch(CHAT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: state.messages, page: location.pathname, leadSent: state.leadSent })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        setBusy(false);
        if (!res.ok || !res.d.reply) {
          /* The visitor's message was not answered: take it back out of the
             history, so the conversation stays user/assistant in turn. */
          state.messages.pop(); save();
          showCallback(res.d.error || 'The assistant is not available right now.');
          return;
        }
        state.messages.push({ role: 'assistant', content: res.d.reply });
        save();
        bubble('assistant', res.d.reply);
        if (res.d.lead && !state.leadSent) sendLead(res.d.lead);
      })
      .catch(function () {
        setBusy(false);
        state.messages.pop(); save();
        showCallback('We could not reach the assistant. Please check your connection, or leave your number below.');
      });
  }

  /* ---- moving the window -------------------------------------------- */
  /* On desktop the panel can be dragged by its header, and stays where it
     was put for the rest of the visit. Double-clicking the header puts it
     back in the corner. On phones the panel is the whole screen, so there is
     nothing to move. */
  var desk = window.matchMedia('(min-width:901px)');
  function place() {
    var panel = root.querySelector('.rc-panel');
    if (!state.pos || !desk.matches) {
      panel.classList.remove('rc-moved');
      panel.style.left = panel.style.top = '';
      return;
    }
    var w = panel.offsetWidth || 380, h = panel.offsetHeight || 600, pad = 8;
    var x = Math.min(Math.max(pad, state.pos.x), window.innerWidth - w - pad);
    var y = Math.min(Math.max(pad, state.pos.y), window.innerHeight - h - pad);
    panel.classList.add('rc-moved');
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
  }
  function draggable(head) {
    var start = null;
    head.addEventListener('pointerdown', function (e) {
      if (!desk.matches || e.button !== 0 || e.target.closest('button')) return;
      var r = root.querySelector('.rc-panel').getBoundingClientRect();
      start = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      head.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
      e.preventDefault();
    });
    head.addEventListener('pointermove', function (e) {
      if (!start) return;
      state.pos = { x: e.clientX - start.dx, y: e.clientY - start.dy };
      place();
    });
    function end() {
      if (!start) return;
      start = null; root.classList.remove('is-dragging'); save();
    }
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
    head.addEventListener('dblclick', function (e) {
      if (e.target.closest('button')) return;
      state.pos = null; save(); place();
    });
    window.addEventListener('resize', place);
  }

  /* ---- the nudge ----------------------------------------------------- */
  /* A small "live chat" bubble beside the icon, a few seconds in, once per
     visit. Not if the visitor has already opened or used the chat, and it
     goes away for good as soon as they open the chat or dismiss it. */
  var NUDGE_AFTER = 6000;

  /* The homepage intro: html.booting while the preloader is up, then
     html.key-intro until the header drops in. The chat waits for both,
     like the header and the Enquire tab (chat.css hides it meanwhile). */
  function afterIntro(fn) {
    var html = document.documentElement;
    var busy = function () { return html.classList.contains('booting') || html.classList.contains('key-intro'); };
    if (!busy()) return fn();
    var mo = new MutationObserver(function () {
      if (busy()) return;
      mo.disconnect(); fn();
    });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
  }

  function nudge() {
    if (state.nudged || state.open || state.messages.length) return;
    afterIntro(function () { setTimeout(function () {
      if (state.nudged || state.open) return;
      var n = el('div', 'rc-nudge');
      n.innerHTML =
        '<button type="button" class="rc-nudge-msg"><span class="rc-live"><i></i>Live chat</span>' +
          '<b>Hi! Have a question about our projects?</b><small>Chat with us now</small></button>' +
        '<button type="button" class="rc-nudge-x" aria-label="Dismiss">\u00d7</button>';
      n.querySelector('.rc-nudge-msg').addEventListener('click', function () { open(true); });
      n.querySelector('.rc-nudge-x').addEventListener('click', function () { hideNudge(); });
      root.insertBefore(n, root.firstChild);
      root.classList.add('has-nudge');
      requestAnimationFrame(function () { n.classList.add('show'); });
    }, NUDGE_AFTER); });
  }
  function hideNudge() {
    state.nudged = true; save();
    root.classList.remove('has-nudge');
    var n = root.querySelector('.rc-nudge');
    if (n) n.remove();
  }

  /* ---- the widget ---------------------------------------------------- */
  function open(on) {
    if (on) hideNudge();
    state.open = on; save();
    root.classList.toggle('is-open', on);
    root.querySelector('.rc-launch').setAttribute('aria-expanded', String(on));
    if (on) { place(); log.scrollTop = log.scrollHeight; input.focus(); }
  }

  function build() {
    root = el('div', 'rc');
    root.innerHTML =
      '<button type="button" class="rc-launch" aria-controls="rc-panel" aria-expanded="false" aria-label="Chat with us" title="Chat with us">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2m3 6.5a1.5 1.5 0 1 0 0 .01zm5 0a1.5 1.5 0 1 0 0 .01zm5 0a1.5 1.5 0 1 0 0 .01z"/></svg>' +
      '</button>' +
      '<section class="rc-panel" id="rc-panel" role="dialog" aria-label="Chat with RWD">' +
        '<header class="rc-head" title="Drag to move"><div><b>RWD Assistant</b><small>Usually replies in seconds</small></div>' +
          '<button type="button" class="rc-close" aria-label="Close chat">×</button></header>' +
        '<div class="rc-log" role="log" aria-live="polite"></div>' +
        '<div class="rc-chips"></div>' +
        '<form class="rc-form"><label class="rc-sr" for="rc-input">Your message</label>' +
          '<textarea id="rc-input" rows="1" maxlength="' + MAX_CHARS + '" placeholder="Type your question…"></textarea>' +
          '<button type="submit" aria-label="Send">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5 3 10l12 2-12 2z"/></svg></button></form>' +
        '<p class="rc-foot">AI assistant: our sales team confirms all details. <a href="/legal/privacy/">Privacy</a></p>' +
      '</section>';
    document.body.appendChild(root);

    log = root.querySelector('.rc-log');
    form = root.querySelector('.rc-form');
    input = root.querySelector('textarea');
    send = form.querySelector('button');
    chips = root.querySelector('.rc-chips');
    CHIPS.forEach(function (c) {
      var b = el('button', null, c); b.type = 'button';
      b.addEventListener('click', function () { ask(c); });
      chips.appendChild(b);
    });

    root.querySelector('.rc-launch').addEventListener('click', function () { open(!state.open); });
    root.querySelector('.rc-close').addEventListener('click', function () { open(false); });
    draggable(root.querySelector('.rc-head'));
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open) open(false); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = input.value; input.value = ''; input.style.height = '';
      ask(t);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
    });
    input.addEventListener('input', function () {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });

    renderAll();
    if (state.open) open(true);
    else nudge();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
}());
