# Recurrence Release Diff

Review which concrete dates change before deploying a recurring schedule. Useful for holiday service adjustments, staffing calendars, and CI review of recurrence changes. Runs locally with Node.js 20+ and no dependencies.

```sh
node calendar.mjs examples/before.json examples/after.json 2026-12-21 2026-12-24
node --test
```

The demo catches two relocated occurrences: stock audit moves from Dec 21 to 22, and the volunteer desk moves from Dec 24 to 23. These are shown as one removal and one addition each; the tool does not guess move intent. Output is JSON ordered by ISO date, then stable series ID. Each row explains whether the occurrence came from a weekly rule or an explicit addition. A date retained with different provenance is a `source-changed` finding.

## Input

Each JSON file is an array of unique series (up to 500). An example row:

```json
{"id":"volunteer-desk","start":"2026-12-01","until":"2026-12-31","everyWeeks":1,"weekdays":[2,4],"skip":["2026-12-24"],"add":["2026-12-23"]}
```

- `id`, `start`, and `weekdays` are required. `weekdays` uses ISO 1 (Monday) through 7 (Sunday).
- `everyWeeks` defaults to one. Week zero is the Monday-through-Sunday week containing `start`; the first week cannot emit earlier dates than `start`.
- `until` is optional and inclusive for regular occurrences. `skip` must remove a regular occurrence; `add` supplies a date not already emitted by the rule and may be outside the regular period. Conflicting, redundant, or duplicate exceptions are rejected.
- The review window is inclusive and limited to 366 dates. Inputs are date-only: no times, time zone transitions, monthly rules, or full iCalendar parsing.

Optional `--check` exits 1 when any change is found. Without it, a valid comparison exits 0; invalid inputs exit 2 and emit a diagnostic on stderr.
