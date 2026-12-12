/* Wires the page to the cron core in cron.js. */
(function () {
  'use strict';

  var cron = window.ShakraCron;

  var exprInput = document.getElementById('expr');
  var tokensBox = document.getElementById('tokens');
  var statusEl = document.getElementById('status');
  var summaryEl = document.getElementById('summary');
  var rowsEl = document.getElementById('field-rows');
  var notesEl = document.getElementById('notes');
  var runsEl = document.getElementById('runs');
  var clockEl = document.getElementById('clock');
  var presetsEl = document.getElementById('presets');
  var tableEl = document.querySelector('table.fields');

  var FIELD_LABELS = ['minute', 'hour', 'day of month', 'month', 'day of week'];

  var PRESETS = [
    { label: 'Every 5 minutes', expr: '*/5 * * * *' },
    { label: 'Every hour at :00', expr: '0 * * * *' },
    { label: 'Every day at 09:00', expr: '0 9 * * *' },
    { label: 'Weekdays at 08:30', expr: '30 8 * * 1-5' },
    { label: 'Business hours, every 15 min', expr: '*/15 9-17 * * 1-5' },
    { label: 'Every Sunday at 18:00', expr: '0 18 * * 0' },
    { label: 'First of the month, midnight', expr: '0 0 1 * *' },
    { label: 'Daily (macro)', expr: '@daily' }
  ];

  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function timezone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time';
    } catch (err) {
      return 'local time';
    }
  }

  function formatDay(date) {
    return WEEKDAYS[date.getDay()] + ' ' + date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear();
  }

  function formatTime(date) {
    return pad2(date.getHours()) + ':' + pad2(date.getMinutes());
  }

  function relative(target, now) {
    var minutes = Math.round((target.getTime() - now.getTime()) / 60000);
    if (minutes < 1) return 'in less than a minute';
    if (minutes < 60) return 'in ' + minutes + (minutes === 1 ? ' minute' : ' minutes');
    var hours = Math.floor(minutes / 60);
    var restMinutes = minutes % 60;
    if (hours < 24) return 'in ' + hours + 'h' + (restMinutes ? ' ' + restMinutes + 'm' : '');
    var days = Math.floor(hours / 24);
    if (days < 7) return 'in ' + days + (days === 1 ? ' day' : ' days') + (hours % 24 ? ' ' + (hours % 24) + 'h' : '');
    if (days < 60) return 'in ' + days + ' days';
    return 'in about ' + Math.round(days / 30) + ' months';
  }

  function renderTokens(tokens, parsed) {
    var html = '';
    for (var i = 0; i < 5; i++) {
      var token = tokens[i] || '?';
      var wildcard = token === '*';
      html += '<div class="token' + (wildcard ? ' wild' : '') + '"><b>' +
        escapeHtml(token) + '</b><span>' + FIELD_LABELS[i] + '</span></div>';
    }
    tokensBox.innerHTML = html;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function render() {
    var raw = exprInput.value;
    var tokens = raw.trim().split(/\s+/);
    var now = new Date();

    clockEl.textContent = 'now ' + formatTime(now) + ' · ' + timezone();

    var parsed;
    try {
      parsed = cron.parse(raw);
    } catch (err) {
      renderTokens(tokens, null);
      exprInput.classList.add('invalid');
      statusEl.className = 'status error';
      statusEl.textContent = err.message || 'That expression could not be read.';
      summaryEl.textContent = 'Nothing to explain yet.';
      rowsEl.innerHTML = '';
      tableEl.hidden = true;
      notesEl.textContent = '';
      runsEl.innerHTML = '<li class="empty">No runs to show until the expression is valid.</li>';
      return;
    }

    exprInput.classList.remove('invalid');
    statusEl.className = 'status';
    statusEl.textContent = parsed.macro
      ? 'Valid. ' + parsed.macro + ' is shorthand for ' + parsed.expression + '.'
      : 'Valid expression.';

    renderTokens(parsed.tokens, parsed);

    var described = cron.describe(parsed);
    summaryEl.textContent = described.summary;

    tableEl.hidden = false;
    rowsEl.innerHTML = described.rows.map(function (row) {
      return '<tr><td>' + row.label + '</td><td>' + escapeHtml(row.token) + '</td><td>' +
        escapeHtml(row.meaning) + '</td></tr>';
    }).join('');

    notesEl.textContent = described.notes.join(' ');

    var runs = cron.nextRuns(parsed, now, 5);
    if (!runs.length) {
      runsEl.innerHTML = '<li class="empty">This expression never runs in the next five years. Check the day of month and the month: 31 February, for example, never happens.</li>';
      return;
    }
    runsEl.innerHTML = runs.map(function (date) {
      return '<li><span class="run-when">' + formatDay(date) + '</span>' +
        '<span class="run-time">' + formatTime(date) + '</span>' +
        '<span class="run-rel">' + relative(date, now) + '</span></li>';
    }).join('');
  }

  presetsEl.innerHTML = PRESETS.map(function (preset) {
    return '<button type="button" class="preset" data-expr="' + escapeHtml(preset.expr) + '">' +
      escapeHtml(preset.label) + '</button>';
  }).join('');

  presetsEl.addEventListener('click', function (event) {
    var button = event.target.closest('.preset');
    if (!button) return;
    exprInput.value = button.getAttribute('data-expr');
    exprInput.focus();
    render();
  });

  exprInput.addEventListener('input', render);

  render();
  window.setInterval(render, 30000);
})();
