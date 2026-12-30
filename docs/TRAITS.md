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

## The double

`site/src/double/double.ts` draws questions about pairs of artists. Each has a true description and one with the two
names swapped, so both contain the same words and a stranger can only guess.

- **Candidates.** The 40 most played artists with at least 30 plays, over the whole history.
- **Habits.** Part of the day, weekend, skips, repeats within 24 hours, first play, number of plays.
- **Evidence.** For the first four, the two shares must differ by 15 points and by six standard errors. The error is a
  jackknife over weeks, because plays come in bursts, and never smaller than independent plays would give. Each
  artist needs at least eight effective weeks, (Σn)² ÷ Σn² over the plays n of each week.
- **Facts.** "First play" needs 60 days between the two artists, and between the start of the history and the later one.
  "Number of plays" needs a ratio between 1.5 and 4.
- **Check.** Simulated listeners treat all artists alike in timing and skipping, so any such question about them would be
  a false alarm. A test on 100 of them allows none.

The result is compared with coin flips: the chance of at least k right out of n is Σ C(n, i) ÷ 2ⁿ for i ≥ k.

## Dissolution

`site/src/traits/dissolve.ts` removes up to eight artists from the latest year. Each step tries the 24 most played
artists that are left and removes the one whose absence moves the traits furthest from the original, as the mean
absolute change over the first seven. Always On is left out because it falls whenever anything is removed. The search
is greedy, so another set of the same size could go further. The control removes the same number of plays at random.

## Buckets

Shared links, rarity and contributions use only ten buckets per trait: ⌊value ÷ 10⌋, with 100 in the top bucket.
