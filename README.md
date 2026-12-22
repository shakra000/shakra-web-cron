# cron — read a cron expression in plain English

Turn a cron expression into plain words and see the next five run times in your own timezone.

Live page: **https://shakra000.github.io/shakra-web-cron/**

> **بالعربية:** اقرأ تعبير cron بالكلمات، حقلاً بحقل، وشاهد أوقات التشغيل الخمسة القادمة بتوقيت جهازك، وكل شيء يعمل داخل المتصفح.

Paste a cron expression, read what it does field by field, and see the next five times it will run on your own clock. One page, no dependencies, no network calls.

**Live demo:** https://shakra000.github.io/shakra-web-cron/

## Why

A cron line is five fields of punctuation. You copy one from a blog post, paste it into `crontab -e`, and hope it means what you think it means. `0 9 * * 1-5` looks reasonable until the job also runs at the weekend, or the server is on UTC and your "9 AM" is somebody else's midnight.

This page reads the expression back to you: what each field means, one sentence for the whole schedule, and the next five times it will actually run.

## What you get

For `*/15 9-17 * * 1-5`:

```
Every 15 minutes during hours 09 through 17, on Monday through Friday.

FIELD         VALUE   MEANS
minute        */15    0, 15, 30 and 45 (every 15 minutes)
hour          9-17    09 through 17
day of month  *       Every day of the month (1 through 31)
month         *       Every month (January through December)
day of week   1-5     Monday through Friday

NEXT RUNS
1  Mon 14 Dec 2026  09:00  in 1 day 22h
2  Mon 14 Dec 2026  09:15  in 1 day 22h
3  Mon 14 Dec 2026  09:30  in 1 day 22h
4  Mon 14 Dec 2026  09:45  in 1 day 22h
5  Mon 14 Dec 2026  10:00  in 1 day 23h
```

There are preset buttons for the schedules people actually use: every 5 minutes, every hour at :00, weekdays at 08:30, business hours every 15 minutes, first of the month at midnight.

## Use it

Open the demo, paste your expression, read the answer.

Or run it locally, with nothing to install:

```bash
git clone https://github.com/shakra000/shakra-web-cron.git
cd shakra-web-cron
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight from the file manager works too.

## What it understands

- `*` any value, `*/5` every 5th value, `9-17` a range, `1-5/2` a range with a step, `0,15,30` a list
- `5/15` a start value with a step (5, 20, 35, 50)
- Month and weekday names: `jan` to `dec`, `sun` to `sat`
- `0` and `7` both mean Sunday
- Macros: `@hourly`, `@daily`, `@midnight`, `@weekly`, `@monthly`, `@yearly` (and `@annually`)
- The standard cron rule that trips people up: when both day of month and day of week are set, a day matches if **either** one matches. The page says so when it applies.

Errors are spelled out too, for example `60 * * * *` (minute 60 does not exist), `*/0 * * * *` (a step of zero), or an expression with the wrong number of fields.

## Files

```
index.html   the page
styles.css   the dark circuit look
cron.js      the parser and the next-run calculator, no DOM, no dependencies
app.js       wiring the page to cron.js
tests/       node tests for cron.js
```

## Tests

```bash
node tests/cron.test.cjs
```

Thirteen checks covering steps, ranges, names, the Sunday rule, the either-day rule, leap years, impossible dates and the error messages.

## One honest limit

The page uses the clock and timezone of the device it runs on. A cron job runs on the server, so check the server's timezone (`date`) before you trust a schedule in production. The page reminds you of this under the run list.

## Ideas or something missing?

Email majidayehyashakra@gmail.com, or open an issue here.

## License

MIT. See [LICENSE](LICENSE).
