# cron, in plain words

> **بالعربية:** اقرأ تعبير cron بالكلمات، حقلاً بحقل، وشاهد أوقات التشغيل الخمسة القادمة بتوقيت جهازك، وكل شيء يعمل داخل المتصفح.

![The page explaining a cron expression](preview.png)

**Live demo:** https://shakra000.github.io/shakra-web-cron/

## Why

A cron line is five fields of punctuation. You copy one from a blog post, paste it into `crontab -e`, and hope it means what you think it means. `0 9 * * 1-5` looks reasonable until you find out the job also ran at the weekend, or that the server is on UTC and your "9 AM" is somebody else's midnight.

This page reads the expression back to you: what each field means, one sentence for the whole schedule, and the next five times it will actually run on your own clock. No install, no account, no network calls.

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

## What it tells you

For `*/15 9-17 * * 1-5`:

| Field | Value | Means |
| --- | --- | --- |
| minute | `*/15` | 0, 15, 30 and 45 (every 15 minutes) |
| hour | `9-17` | 09 through 17 |
| day of month | `*` | Every day of the month (1 through 31) |
| month | `*` | Every month (January through December) |
| day of week | `1-5` | Monday through Friday |

> Every 15 minutes during hours 09 through 17, on Monday through Friday.

Then the next five runs, in your timezone, with how far away each one is.

## What it understands

- `*` any value, `*/5` every 5th value, `9-17` a range, `1-5/2` a range with a step, `0,15,30` a list
- `5/15` a start value with a step (5, 20, 35, 50)
- Month and weekday names: `jan`–`dec`, `sun`–`sat`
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
