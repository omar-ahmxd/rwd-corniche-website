/* RWD — enquiry forms.

   What this replaces: every form on the old contact page called
   fakeSubmit(), which cleared the fields and showed "Thanks — the sales team
   will call you back" without sending anything anywhere. The inputs did not
   even carry name attributes. That is live on production today, which means
   the site has been quietly losing every enquiry typed into it.

   So this posts. Until api/lead.ts exists — it needs the CRM decision first —
   the POST will 404, and the visitor is told plainly and given the phone
   number and WhatsApp, rather than being shown a confirmation that is not
   true. A lost lead the visitor knows about is recoverable; one they don't
   is not. */

(function () {
  'use strict';

  var ENDPOINT = '/api/lead';
  var PHONE = '044 4009 4009';
  var WHATSAPP = 'https://api.whatsapp.com/send?phone=919500018201';

  function fallback(form) {
    var box = form.querySelector('.form-fail');
    if (!box) {
      box = document.createElement('div');
      box.className = 'form-fail';
      form.appendChild(box);
    }
    box.innerHTML =
      '<b>We could not send that.</b> Nothing was lost on your side — please call ' +
      '<a href="tel:+914440094009">' + PHONE + '</a> or message us on ' +
      '<a href="' + WHATSAPP + '" target="_blank" rel="noopener">WhatsApp</a>, ' +
      'and the team will pick it up straight away.';
    box.classList.add('show');
  }

  function wire(form) {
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
          if (!r.ok) throw new Error('HTTP ' + r.status);
          if (ok) ok.classList.add('show');
          form.querySelectorAll('input:not([type=hidden]), textarea').forEach(function (i) {
            if (i.type !== 'number') i.value = '';
          });
        })
        .catch(function (err) {
          if (window.console) console.warn('[RWD] lead not delivered:', err.message);
          fallback(form);
        })
        .finally(function () {
          if (btn) { btn.disabled = false; btn.textContent = btn.dataset.was || 'Send'; }
        });
    });
  }

  document.querySelectorAll('form.f[data-route], form.eq-form').forEach(wire);
}());
