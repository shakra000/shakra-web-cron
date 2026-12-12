/*!
 * Shakra cron core
 * Reads a standard five-field cron expression and works out when it runs next.
 * No dependencies. Works in the browser and in Node.
 */
(function (root) {
  'use strict';

  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  var MONTH_MAP = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var DAY_MAP = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

  var FIELDS = [
    { key: 'minute', label: 'minute', min: 0, max: 59 },
    { key: 'hour', label: 'hour', min: 0, max: 23 },
    { key: 'dom', label: 'day of month', min: 1, max: 31 },
    { key: 'month', label: 'month', min: 1, max: 12, names: MONTH_MAP },
    { key: 'dow', label: 'day of week', min: 0, max: 7, names: DAY_MAP }
  ];

  var MACROS = {
    '@yearly': '0 0 1 1 *',
    '@annually': '0 0 1 1 *',
    '@monthly': '0 0 1 * *',
    '@weekly': '0 0 * * 0',
    '@daily': '0 0 * * *',
    '@midnight': '0 0 * * *',
    '@hourly': '0 * * * *'
  };

  function CronError(message) {
    this.name = 'CronError';
    this.message = message;
  }
  CronError.prototype = Object.create(Error.prototype);

  function fail(message) { throw new CronError(message); }

  function toValue(token, field) {
    var t = String(token).trim().toLowerCase();
    if (/^\d+$/.test(t)) return Number(t);
    if (field.names && Object.prototype.hasOwnProperty.call(field.names, t)) return field.names[t];
    return null;
  }

  /* One field, for example: all values, a step, a range, a range with a step, a list, or a name. */
  function parseField(text, field) {
    var raw = String(text).trim();
    if (!raw) fail('The ' + field.label + ' field is empty.');

    var normalized = raw.replace(/\?/g, '*'); // "?" (Quartz style) means "no specific value"
    var values = {};
    var wildcard = normalized === '*';
    var step = null;
    var stepCoversAll = false;

    var parts = normalized.split(',');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].trim();
      if (!part) fail('There is an empty item in the ' + field.label + ' list ("' + raw + '").');

      var slash = part.split('/');
      if (slash.length > 2) fail('"' + part + '" has more than one "/" in the ' + field.label + ' field.');
      var body = slash[0];
      var partStep = null;
      if (slash.length === 2) {
        partStep = Number(slash[1]);
        if (!/^\d+$/.test(slash[1]) || partStep < 1) {
          fail('"' + part + '" has a step that is not a whole number above zero, in the ' + field.label + ' field.');
        }
      }

      var start, end;
      if (body === '*') {
        start = field.min;
        end = field.max;
      } else if (body.indexOf('-') !== -1) {
        var bounds = body.split('-');
        if (bounds.length !== 2 || bounds[0] === '' || bounds[1] === '') {
          fail('"' + part + '" is not a valid range in the ' + field.label + ' field.');
        }
        start = toValue(bounds[0], field);
        end = toValue(bounds[1], field);
        if (start === null || end === null) {
          fail('"' + part + '" is not a valid range in the ' + field.label + ' field.');
        }
      } else {
        start = toValue(body, field);
        if (start === null) fail('"' + body + '" is not a valid ' + field.label + ' value.');
        end = partStep ? field.max : start;
      }

      if (start < field.min || end > field.max) {
        fail('"' + part + '" is outside the ' + field.label + ' range (' + field.min + ' to ' + field.max + ').');
      }
      if (start > end) fail('The range "' + body + '" in the ' + field.label + ' field runs backwards.');

      var increment = partStep || 1;
      for (var v = start; v <= end; v += increment) {
        var stored = (field.key === 'dow' && v === 7) ? 0 : v;
        values[stored] = true;
      }

      if (partStep && body === '*') {
        step = partStep;
        stepCoversAll = true;
      } else if (partStep && !step) {
        step = partStep;
      }
    }

    var list = Object.keys(values).map(Number).sort(function (a, b) { return a - b; });
    if (!list.length) fail('The ' + field.label + ' field matches no values.');

    return {
      key: field.key,
      label: field.label,
      text: raw,
      wildcard: wildcard,
      values: list,
      step: step,
      stepCoversAll: stepCoversAll
    };
  }

  function parse(expression) {
    var text = String(expression == null ? '' : expression).trim().replace(/\s+/g, ' ');
    if (!text) fail('Type a cron expression, for example "*/15 9-17 * * 1-5".');

    var lower = text.toLowerCase();
    var usedMacro = null;
    if (MACROS[lower]) {
      usedMacro = lower;
      text = MACROS[lower];
    }

    var parts = text.split(' ');
    if (parts.length !== 5) {
      fail('A cron expression has five fields: minute, hour, day of month, month, day of week. This one has ' + parts.length + '.');
    }

    var parsed = { expression: text, macro: usedMacro, fields: {}, tokens: parts };
    for (var i = 0; i < FIELDS.length; i++) {
      parsed.fields[FIELDS[i].key] = parseField(parts[i], FIELDS[i]);
    }
    return parsed;
  }

  function ordinal(n) {
    var rest = n % 100;
    if (rest >= 11 && rest <= 13) return n + 'th';
    switch (n % 10) {
      case 1: return n + 'st';
      case 2: return n + 'nd';
      case 3: return n + 'rd';
      default: return n + 'th';
    }
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* "0, 15, 30 and 45", and "1 through 5" when the values are consecutive. */
  function phraseList(values, format) {
    var fmt = format || function (v) { return String(v); };
    if (values.length === 1) return fmt(values[0]);

    var runs = [];
    var start = values[0];
    var prev = values[0];
    for (var i = 1; i < values.length; i++) {
      if (values[i] === prev + 1) { prev = values[i]; continue; }
      runs.push([start, prev]);
      start = prev = values[i];
    }
    runs.push([start, prev]);

    var pieces = runs.map(function (run) {
      if (run[0] === run[1]) return fmt(run[0]);
      if (run[1] === run[0] + 1) return fmt(run[0]) + ' and ' + fmt(run[1]);
      return fmt(run[0]) + ' through ' + fmt(run[1]);
    });

    if (pieces.length === 1) return pieces[0];
    return pieces.slice(0, -1).join(', ') + ' and ' + pieces[pieces.length - 1];
  }

  function hourList(values) { return phraseList(values, pad2); }

  function clockTimes(hours, minutes, limit) {
    var times = [];
    for (var h = 0; h < hours.length; h++) {
      for (var m = 0; m < minutes.length; m++) {
        times.push(pad2(hours[h]) + ':' + pad2(minutes[m]));
      }
    }
    var cap = limit || 8;
    if (times.length <= cap) return times.join(', ');
    return times.slice(0, cap).join(', ') + ' and ' + (times.length - cap) + ' more';
  }

  function timePart(p) {
    var minute = p.fields.minute;
    var hour = p.fields.hour;

    if (minute.wildcard && hour.wildcard) return 'Every minute';
    if (minute.wildcard) return 'Every minute of hours ' + hourList(hour.values);

    if (minute.stepCoversAll && hour.wildcard) return 'Every ' + minute.step + ' minutes';
    if (minute.stepCoversAll) {
      return 'Every ' + minute.step + ' minutes during hours ' + hourList(hour.values);
    }
    if (minute.step && hour.wildcard) {
      return 'Every ' + minute.step + ' minutes from minute ' + minute.values[0] + ' to minute ' + minute.values[minute.values.length - 1];
    }
    if (minute.step && !hour.wildcard) {
      return 'Every ' + minute.step + ' minutes from minute ' + minute.values[0] + ' to minute ' +
        minute.values[minute.values.length - 1] + ' during hours ' + hourList(hour.values);
    }

    if (hour.wildcard) {
      if (minute.values.length === 1) return 'Once an hour, at minute ' + minute.values[0];
      return 'Every hour at minutes ' + phraseList(minute.values);
    }
    if (hour.stepCoversAll) {
      return 'At minute ' + phraseList(minute.values) + ' of every ' + hour.step + ' hours (hours ' + hourList(hour.values) + ')';
    }
    return 'At ' + clockTimes(hour.values, minute.values);
  }

  function dayPart(p) {
    var dom = p.fields.dom;
    var dow = p.fields.dow;
    var month = p.fields.month;

    var monthText = month.wildcard ? '' : ' in ' + phraseList(month.values, function (v) { return MONTH_NAMES[v - 1]; });

    if (dom.wildcard && dow.wildcard) {
      return monthText ? ', every day' + monthText : ', every day';
    }
    if (!dom.wildcard && !dow.wildcard) {
      return ', on the ' + phraseList(dom.values, ordinal) + ' of the month or on ' +
        phraseList(dow.values, function (v) { return DAY_NAMES[v]; }) +
        ' (cron runs when either one matches)' + monthText;
    }
    if (!dom.wildcard) {
      return ', on the ' + phraseList(dom.values, ordinal) + ' of the month' + monthText;
    }
    return ', on ' + phraseList(dow.values, function (v) { return DAY_NAMES[v]; }) + monthText;
  }

  function fieldMeaning(field, kind) {
    if (field.wildcard) {
      var all = {
        minute: 'Every minute (0 through 59)',
        hour: 'Every hour (0 through 23)',
        dom: 'Every day of the month (1 through 31)',
        month: 'Every month (January through December)',
        dow: 'Every day of the week (Sunday through Saturday)'
      };
      return all[kind];
    }
    var format = function (v) {
      if (kind === 'month') return MONTH_NAMES[v - 1];
      if (kind === 'dow') return DAY_NAMES[v];
      if (kind === 'hour') return pad2(v);
      return String(v);
    };
    var text = phraseList(field.values, format);
    if (field.step) {
      text += ' (every ' + field.step + (kind === 'minute' ? ' minutes)' : ' steps)');
    } else if (field.values.length === 1) {
      var noun = { minute: 'Minute ', hour: 'Hour ', dom: 'Day ', month: '', dow: '' }[kind];
      text = noun + text;
    }
    return text;
  }

  function describe(p) {
    var summary = timePart(p) + dayPart(p) + '.';
    var rows = [
      { label: 'minute', token: p.tokens[0], meaning: fieldMeaning(p.fields.minute, 'minute') },
      { label: 'hour', token: p.tokens[1], meaning: fieldMeaning(p.fields.hour, 'hour') },
      { label: 'day of month', token: p.tokens[2], meaning: fieldMeaning(p.fields.dom, 'dom') },
      { label: 'month', token: p.tokens[3], meaning: fieldMeaning(p.fields.month, 'month') },
      { label: 'day of week', token: p.tokens[4], meaning: fieldMeaning(p.fields.dow, 'dow') }
    ];
    var notes = [];
    if (!p.fields.dom.wildcard && !p.fields.dow.wildcard) {
      notes.push('Both the day of month and the day of week are set, so a day matches when either one matches. That is the standard cron rule, and it surprises people.');
    }
    if (p.macro) notes.push('"' + p.macro + '" is shorthand for "' + p.expression + '".');
    return { summary: summary, rows: rows, notes: notes };
  }

  function dayMatches(p, date) {
    if (!p.fields.month.values.includes(date.getMonth() + 1)) return false;
    var domOk = p.fields.dom.values.includes(date.getDate());
    var dowOk = p.fields.dow.values.includes(date.getDay());
    if (p.fields.dom.wildcard && p.fields.dow.wildcard) return true;
    if (p.fields.dom.wildcard) return dowOk;
    if (p.fields.dow.wildcard) return domOk;
    return domOk || dowOk;
  }

  /* The next `count` run times after `from`, as local Date objects. */
  function nextRuns(p, from, count, searchYears) {
    var wanted = count || 5;
    var years = searchYears || 8;
    var now = from ? new Date(from.getTime()) : new Date();
    now.setSeconds(0, 0);
    var first = new Date(now.getTime() + 60000);

    var day = new Date(first.getFullYear(), first.getMonth(), first.getDate());
    var lastYear = day.getFullYear() + years;
    var hours = p.fields.hour.values;
    var minutes = p.fields.minute.values;
    var runs = [];
    var seen = {};

    while (day.getFullYear() <= lastYear && runs.length < wanted) {
      if (dayMatches(p, day)) {
        for (var h = 0; h < hours.length && runs.length < wanted; h++) {
          for (var m = 0; m < minutes.length && runs.length < wanted; m++) {
            var at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours[h], minutes[m], 0, 0);
            if (at.getTime() < first.getTime()) continue;
            if (seen[at.getTime()]) continue;
            seen[at.getTime()] = true;
            runs.push(at);
          }
        }
      }
      day.setDate(day.getDate() + 1);
    }
    return runs;
  }

  var api = {
    parse: parse,
    describe: describe,
    nextRuns: nextRuns,
    CronError: CronError,
    MONTH_NAMES: MONTH_NAMES,
    DAY_NAMES: DAY_NAMES
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ShakraCron = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
