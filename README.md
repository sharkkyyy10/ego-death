# Ego-Death

**Who you say you are vs who your data says you are.**

[**Try it live**](https://ego-death.shantpaulchanditala.workers.dev) · [How the traits are computed](docs/TRAITS.md) · English and French

You rate yourself on eight traits. Your Spotify history then rates you on the same eight. Ego-Death shows the gap as
a satirical lab report and a holographic trading card. Ask three friends, and it finds the trait on which you, they
and your data disagree the most.

<p>
  <img src="docs/media/report.png" width="560" alt="Lab report: You rated yourself 85 on Explorer. Your data says 8.">
  <img src="docs/media/card.png" width="240" alt="Holographic trading card: The Nocturnal Loyalist">
</p>

No export at hand? The site has an invented demo listener.

## How it works

1. **You answer first.** Eight sliders, before any data is shown.
2. **Your data answers.** Drop in the Spotify "Account data" or "Extended streaming history" zip. A worker in your
   browser reads it. Nothing is uploaded.
3. **Your friends answer (optional).** They open a link, without an account. You see averages once three have
   replied. Each trait becomes a triangle labelled consensus, blind spot, mask or shared myth.
4. **You get a card.** Its shape is your eight scores, coloured by a simplified thin-film model that shifts as the
   card tilts. Save it as an image or a six-second loop, or challenge someone to a battle.
5. **You meet your double.** It plays the same artists as you, just as often, with one habit swapped between two of
   them. Can you tell which one is you? Send the same questions to a friend and see who knows you better.
6. **It dissolves.** Take your artists away one by one, starting with the one that changes you most, and see how many
   it takes until the card shows someone else.
7. **It ages.** With more than one year of history, the card morphs from each year to the next.

## Does the arithmetic hold up?

The traits were tested on 1,000 simulated listeners with known hidden habits. *Recovered* is the rank correlation
between a score and the habit behind it. *Half-years agree* compares the two halves of the same year.
1.00 is a perfect match.

<!-- validation -->
| Trait | Recovered | Half-years agree |
|---|---|---|
| Explorer | 0.93 | 0.97 |
| Loyalist | 0.77 | 0.97 |
| Night Owl | 0.72 | 1.00 |
| Restless | 1.00 | 1.00 |
| Ritualist | 0.94 | 1.00 |
| Comfort Looper | 0.93 | 0.99 |
| Shapeshifter | 0.97 | 0.97 |
| Always On | 0.90 | 1.00 |
<!-- /validation -->

This shows that the formulas measure what they describe, on listeners we made up. It says nothing about real people.
Source: [results/validation.json](results/validation.json).

**Speed.** <!-- bench -->A 10-year history of 309,075 plays (142 MB of JSON) is parsed in 572 ms and measured in 51 ms. Building your double takes 35 ms and dissolving you 653 ms. Medians of 7 runs in Node on an Intel Core i7-11850H @ 2.50GHz. The first page needs 34.4 kB of gzipped JavaScript.<!-- /bench -->
Source: [results/bench.json](results/bench.json).

## Honest limits

- It's satire. The traits are proxies for listening behaviour, not psychology.
- Scores are percentiles in an **invented** crowd, because there is no public set of private listening histories to
  compare with. Your own answers are guesses about real people. Part of every gap comes from that mismatch.
- The basic export has no skip information, so plays under 30 seconds stand in for skips.
- **Rarity compares cards; it doesn't count people.** It multiplies the frequency of eight traits as if they were
  unrelated. The server's fixed tiers turned out to be useless: <!-- rarity -->with 1,000 simulated contributors, 1,000 of 1,000 cards came out "mythic".<!-- /rarity -->
  The card therefore rates its odds against a perfectly even crowd, and stays unrated below 100 contributors
  ([results/rarity.json](results/rarity.json)).
- Screen time is typed in by hand. Phones offer no public export of it.

## Privacy

Your history stays in the browser. The server is contacted only when you press a button:

| Action | Sent | Stored |
|---|---|---|
| Check rarity | 8 digits (0–9) | nothing |
| Contribute, after ticking a box | the same 8 digits | eight counters and a total go up by one; a hash of the IP address with a random key that lasts one day |
| Ask friends | a request for a card | hashes of the card number and of the owner key, sums of ratings; expires after 30 days or when you delete it |
| Rate a friend | 8 scores, each blurred by up to 15 points | added to the sums; a hash of the IP address keyed with the card number, so nobody answers twice |
| Share your double | nothing, the questions stay in the link's `#` fragment | nothing |
| Battle | nothing, the digits stay in the link's `#` fragment | nothing |

The script that reads your history is served with a policy that blocks every network connection, and a test tries to
break out. Averages move only after every third answer, so an owner can't work out what one friend said. Even
one who fakes the other answers only finds scores that were blurred in the friend's browser. [SECURITY.md](SECURITY.md) lists the protections and their limits.

## Builds on

The parts are not new; the combination is. [Spotify Wrapped](https://www.spotify.com/wrapped/) and its clones show
you your data. [Portrait by Happily](https://portrait.happily.ai/), [Kevan Davis's Johari
Window](https://kevan.org/johari) and [Johari apps on Product Hunt](https://www.producthunt.com/products/johari-window)
compare how you and others see you. Ego-Death puts yourself, your friends and your behaviour on the same eight traits.

## Development

```bash
bash scripts/setup.sh          # dependencies and Chromium
cd site && npm run dev         # site and API on a local in-memory database
bash scripts/check.sh          # the quality gate, from the repository root
```

| Path | What |
|---|---|
| `site/src/parse` | export readers, zip handling, time zones |
| `site/src/traits` | measurements, percentiles, gaps, yearly drift |
| `site/src/card` | shader, printed face, morph, exports |
| `site/src/double` | the test against your double |
| `site/src/mirror` | the three-way comparison |
| `site/src/synth` | the simulated listeners |
| `worker` | edge API and database schema |

Results can be rebuilt from `site/` with `npm run calibrate`, `npm run rarity` and `npm run bench`; `npm run readme`
copies them into this file. See [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licensed. Not affiliated with Spotify.
