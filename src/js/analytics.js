/* POIENCE analytics. Loads Google Analytics 4 only when a measurement ID is set in config.js.
   Events carry only the button/event name. Never customer details. */
(function () {
  'use strict';
  var cfg = window.POIENCE_CONFIG || {};
  var id = cfg.GA_MEASUREMENT_ID;
  window.POIENCE_track = function () {};
  if (!id || !/^G-[A-Z0-9]{6,12}$/.test(id)) return;
  var s = document.createElement('script');
  s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', id, { anonymize_ip: true });
  window.POIENCE_track = function (name, params) { gtag('event', name, params || {}); };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href], [data-track]');
    if (!a) return;
    var t = a.getAttribute('data-track'), h = a.getAttribute('href') || '';
    if (/^tel:/i.test(h)) window.POIENCE_track('call_click');
    else if (/wa\.me|whatsapp/i.test(h)) window.POIENCE_track('whatsapp_click');
    else if (/instagram\.com/i.test(h)) window.POIENCE_track('instagram_click', { location: t || 'link' });
    else if (t) window.POIENCE_track('cta_click', { cta: t });
  });
})();
