# Contributing

1. Install Node 22 or newer, npm, git, curl and bash.
2. Run `bash scripts/setup.sh`. It installs the site dependencies and Chromium for the end-to-end tests.
3. Enable the repository hooks: `git config core.hooksPath scripts/hooks`.
4. Before every commit, run `bash scripts/check.sh`. It is the single quality gate: script syntax, lint,
   types, unit tests, production build, end-to-end tests and a deploy dry run.

Commits follow Conventional Commits (`feat:`, `fix:`, `test:`, `docs:` ...), imperative mood, subject of
72 characters or fewer. Never bypass the hooks and never weaken a test to make it pass.

Files under `results/` and `site/src/data/` are written by scripts. Rerun the script instead of editing them.
