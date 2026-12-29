# How the traits are computed

Each trait starts as a raw measurement of one year of plays (`site/src/traits/metrics.ts`) and is then placed on
a 0 to 100 scale (`site/src/traits/traits.ts`). They are proxies for listening behaviour, not psychology.

## Conventions

- **Which plays.** The latest 365 days, counted back from the last play. Older 365-day blocks are measured
  separately, and only if they hold at least 100 plays spread over at least 270 days.
- **When a play happened.** Both export formats give the UTC time at which the play *ended*. The start is that time
  minus the time played, converted to the time zone chosen on the upload page.
- **New artists.** The first 90 days (or half of a history shorter than 180 days) only establish which artists are
  already familiar. That window, call it W, is excluded from the Explorer numbers. An artist counts as new for W
  after the first play. Each year is measured in isolation, so two years can be compared fairly.
- **Which export.** Extended history is used where both formats cover the same time. Exact repeats are dropped.

## Raw measurements

| # | Trait | Measurement |
|---|---|---|
| 0 | Explorer | (a) share of plays, after the first W, by artists first heard less than W earlier; (b) new artists per month (30.4375 days) after the first W |
| 1 | Loyalist | listening time of the ten biggest artists ÷ total listening time |
| 2 | Night Owl | listening time of plays started from 00:00 to 04:59 local time ÷ total listening time |
| 3 | Restless | share of plays flagged as skipped; if fewer than half of the plays carry a flag, the share of plays under 30 s |
| 4 | Ritualist | 1 − H(hour of day) ÷ ln 24, over the number of plays started in each local hour |
| 5 | Comfort Looper | share of plays whose track was already played within the previous 24 h |
| 6 | Shapeshifter | H(artists) ÷ ln(number of artists), over the number of plays per artist; 0 for a single artist |
| 7 | Always On | listening hours per day + screen hours per day if entered, capped at 16 |

H is Shannon entropy with natural logarithms.

## From measurement to percentile

A measurement is looked up on a reference curve of 21 quantiles (0 %, 5 %, … 100 %) with linear interpolation.
Below the curve gives 0, above it gives 100. Explorer is the mean of its two percentiles. Restless has one curve
for flagged skips and one for short plays. Always On has one curve for listening alone and one for listening plus
screen time.

**The reference crowd is invented.** The curves come from 1,000 simulated listeners
(`site/src/synth/`), because there is no public dataset of private listening histories to calibrate against.
"80" therefore means "more than 80 % of the simulated crowd". The spread of habits in that crowd is an assumption.

`npm run calibrate` (in `site/`) rebuilds the curves and writes `results/validation.json`, which reports:

- `recovery`: rank correlation between each trait and the hidden habit it should reflect.
- `halfYearAgreement`: rank correlation between the first and second half of the same year (Always On without screen time,
  which is a single number per listener).
- `correlations`: rank correlation between every pair of traits.

## Buckets

Shared links, rarity and contributions use only ten buckets per trait: ⌊value ÷ 10⌋, with 100 in the top bucket.
