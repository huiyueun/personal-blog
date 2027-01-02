(function () {
  'use strict';
  if (!window.fetch) return;
  var endpoint = 'https://huiyu.goatcounter.com/counter/TOTAL.json';
  function fill(id, url) {
    var node = document.getElementById(id);
    if (!node) return;
    fetch(url, {credentials: 'omit'}).then(function (response) {
      if (!response.ok) throw new Error('Counter unavailable');
      return response.json();
    }).then(function (data) {
      if (typeof data.count === 'string' && /^\d[\d,.\s]*$/.test(data.count)) node.textContent = data.count;
    }).catch(function () { /* Keep unknown counts as a dash; never block navigation. */ });
  }
  fill('site-visits', endpoint);
  try {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    var date = {};
    parts.forEach(function (p) { date[p.type] = p.value; });
    var today = date.year + '-' + date.month + '-' + date.day;
    if (/^\d{4}-\d{2}-\d{2}$/.test(today)) {
      // GoatCounter end-date is exclusive; omit end for the present day.
      fill('site-visits-today', endpoint + '?start=' + encodeURIComponent(today));
    }
  } catch (e) { /* Unsupported time-zone formatting leaves Today unknown. */ }
}());
