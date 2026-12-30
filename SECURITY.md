# Security policy

Listening histories are read in the browser and never uploaded. The edge API stores anonymous counters and,
for people who ask their friends, running sums of ratings that expire after 30 days.

## What protects whom

- **The history.** The script that reads it is served with its own policy, `default-src 'none'`, so the browser refuses
  any connection it might attempt. A test tries.
- **The page.** Only scripts from the site itself run. Trusted Types forbid turning text into markup or code. Shared
  links are checked field by field.
- **Friends.** Every score is shifted by a random number of up to 15 before it leaves the friend's browser. The owner sees averages that change only after every third answer. The database stores a hash of the card
  number, and the number itself keys the hashes of the friends' addresses.
- **The counters.** Daily limits are counted atomically, per IPv4 address or IPv6 /64, and writes from other websites
  are refused.

Known limits: an owner who fakes the other answers can isolate a blurred one, which narrows each score down to a range.
Daily address hashes can be
searched by someone who holds the database on the same day. Anyone with a "double" link can read its answers.

To report a vulnerability, open a private security advisory on the GitHub repository
(Security → Report a vulnerability). Please do not open a public issue for security problems.
You can expect a first answer within seven days.
