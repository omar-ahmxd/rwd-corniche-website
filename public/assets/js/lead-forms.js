/* RWD — enquiry forms.

   What this replaces: every form on the old contact page called
   fakeSubmit(), which cleared the fields and showed "Thanks — the sales team
   will call you back" without sending anything anywhere. The inputs did not
   even carry name attributes. That is live on production today, which means
   the site has been quietly losing every enquiry typed into it.

   So this posts, to api/lead.ts. The endpoint answers with a real status and
   a message meant to be read, and that message is what appears here — a rate
   limit, a validation problem and a delivery failure are three different
   things and the visitor should be told which one happened.

   The rule throughout: never show a confirmation for a lead that did not
   land. A lost lead the visitor knows about is recoverable; one they don't
   is not. */

(function () {
  'use strict';

  /* Trailing slash: astro.config sets trailingSlash:'always' so page URLs
     stay canonical for search. That applies to API routes too — /api/lead
     404s and only /api/lead/ resolves. */
  var ENDPOINT = '/api/lead/';
  var PHONE = '044 4009 4009';
  var WHATSAPP = 'https://api.whatsapp.com/send?phone=919500018201';

  function fallback(form, message, withPhone) {
    var box = form.querySelector('.form-fail');
    if (!box) {
      box = document.createElement('div');
      box.className = 'form-fail';
      form.appendChild(box);
    }
    var head = message || 'We could not send that.';
    box.innerHTML = '<b>' + head + '</b>' + (withPhone === false ? '' :
      ' Nothing was lost on your side — please call ' +
      '<a href="tel:+914440094009">' + PHONE + '</a> or message us on ' +
      '<a href="' + WHATSAPP + '" target="_blank" rel="noopener">WhatsApp</a>, ' +
      'and the team will pick it up straight away.');
    box.classList.add('show');
  }

  /* One line under the send button on every form: what sending means, and
     where the policy is. Added here rather than typed into ten forms. */
  function note(form) {
    var btn = form.querySelector('button[type="submit"]');
    if (!btn || form.querySelector('.f-privacy')) return;
    var p = document.createElement('p');
    p.className = 'f-privacy';
    p.innerHTML = 'By sending this you agree to RWD contacting you about it. ' +
      '<a href="/legal/privacy/">Privacy policy</a>';
    // After the whole button row, not between the buttons in it.
    var at = btn.closest('.f-act, .ed-act') || btn;
    at.parentNode.insertBefore(p, at.nextSibling);
  }

  /* A delivered enquiry, reported to GA4 (and Google Ads, when its conversion
     is configured). Only after the endpoint has confirmed delivery: by the
     same rule as the confirmation message, a lead that did not land is not a
     conversion. Only the form's kind and page are sent, never what the
     visitor typed. No-op when the layout printed no Google tag. */
  function track(body) {
    if (typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', 'generate_lead', {
        form_route: body.route,
        project: body.project || undefined,
        page_path: body.page
      });
      var tag = document.getElementById('rwd-gtag');
      var sendTo = tag && tag.dataset.adsSendTo;
      if (sendTo) window.gtag('event', 'conversion', { send_to: sendTo });
    } catch (e) { /* analytics must never break a form */ }
  }

  function wire(form) {
    note(form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var btn = form.querySelector('button[type="submit"]');
      var ok = form.querySelector('.form-ok');
      var fail = form.querySelector('.form-fail');
      if (fail) fail.classList.remove('show');
      if (ok) ok.classList.remove('show');
      if (btn) { btn.disabled = true; btn.dataset.was = btn.textContent; btn.textContent = 'Sending…'; }

      var body = Object.fromEntries(new FormData(form).entries());
      body.route = form.dataset.route || 'sales';
      body.page = location.pathname;

      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (data) {
            return { status: r.status, ok: r.ok, data: data };
          });
        })
        .then(function (res) {
          if (!res.ok) {
            var err = new Error(res.data.error || 'HTTP ' + res.status);
            /* 422 is the visitor's own input and 429 is their pace — both are
               things they can act on, so neither should push them to the
               phone as if the site were broken. */
            err.soft = res.status === 422 || res.status === 429;
            throw err;
          }
          if (ok) ok.classList.add('show');
          track(body);
          /* For whatever is waiting on this form — the project page's floor
             plans unlock on it. Before the fields are cleared, so a listener
             can still read them. */
          form.dispatchEvent(new CustomEvent('rwd:lead-sent', { bubbles: true }));
          form.querySelectorAll('input:not([type=hidden]), textarea').forEach(function (i) {
            if (i.type !== 'number') i.value = '';
          });
        })
        .catch(function (err) {
          if (window.console) console.warn('[RWD] lead not delivered:', err.message);
          fallback(form, err.message, !err.soft);
        })
        .finally(function () {
          if (btn) { btn.disabled = false; btn.textContent = btn.dataset.was || 'Send'; }
        });
    });
  }

  document.querySelectorAll('form.f[data-route], form.eq-form').forEach(wire);
}());
