# Which NHS trusts are falling behind on A&E waits?

**Only 3 of 120 trusts with a major A&E met the 82% four-hour target in November 2026, and 23 trusts fell by 3 percentage points or more in a single month.**

![Trusts against the 82% target](trusts-against-target.png)

**Tools:** Google Sheets, Google Apps Script
**Skills shown:** automation, data checks, `QUERY`, `XLOOKUP` and `FILTER` formulas, conditional formatting, email alerts

## Findings

- **England is moving away from the target.** The share of patients seen within four hours fell from 76.9% in April to 73.0% in November 2026. Trusts have been asked to reach 82% by March 2027.
- **Three trusts met it in November:** Northumbria Healthcare (89.1%), Sheffield Children's (87.4%) and West Hertfordshire Teaching Hospitals (84.8%).
- **The sharpest falls since October:** Birmingham Women's and Children's (down 11.2 points), Ashford and St Peter's (down 9.9) and Alder Hey Children's (down 7.6).
- **The lowest percentage isn't the biggest gap.** Airedale was lowest at 50.0%, and needed 2,041 more patients seen within four hours to reach 82%. University Hospitals Sussex was at 59.5%, but needed 7,646 more because it sees over five times as many people.

## Recommendation

Use two lists, not one. Prioritise long-term support by the number of extra patients needed: the 20 trusts with the largest gaps account for 37% of the total. Use the monthly alert to ask early questions of trusts that are falling fast.

## How it works

1. Each month's NHS file is saved in a Google Drive folder.
2. [Code.gs](Code.gs) loads the files, tidies the names and replaces any month the NHS has revised.
3. The Checks tab compares every month with the NHS's own total. All eight months match exactly.
4. The Tracker tab ranks trusts, shows the change since last month and works out the extra patients needed.
5. When a file for a new month is added, a daily check emails a summary.

## Problems I had to solve

- **The NHS site doesn't serve its page to scripts.** The first version tried to download the files automatically and got no data back. Saving one file a month in a folder is the only manual step left.
- **Booked appointments sit in separate columns.** Leaving them out gives totals that don't match the published figures.
- **The total row isn't always labelled the same way.** In the February 2026 file the word TOTAL is missing from its usual column, which made an early test count it as a hospital. The script now checks three columns.

## Limits

- Percentages cover all department types. Trusts that run walk-in or urgent treatment centres can score higher than trusts that only run a major A&E.
- One month's fall can be noise, especially at smaller trusts. Children's hospitals also see different patients and pressures from general hospitals.
- The data shows where waits are getting worse, not why.

## Data credit

NHS England, [A&E Attendances and Emergency Admissions 2026-27](https://www.england.nhs.uk/statistics/statistical-work-areas/ae-waiting-times-and-activity/ae-attendances-and-emergency-admissions-2026-27/), April to November 2026. Contains public sector information licensed under the Open Government Licence v3.0.
