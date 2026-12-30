---
name: logo-design
description: Develop, compare or refine logos, icon identities and wordmarks from a brief or supplied directions. Use for visual identity decisions and production proofs. Skip for mechanical export or format conversion alone.
---

# Logo design

Keep a decision record beside the proofs. Separate supplied constraints,
assumptions and approved decisions. Record who decides. The ranking is
repeatable for recorded judgments. Visual judgment can change.

## Start with the hardest use

Write the exact name and casing, offer, audience, association,
differentiator, competitors, three ranked priorities and exclusions.
List placements, minimum sizes, backgrounds, production constraints,
existing assets and what carries recognition. Ask only about missing facts
that could reverse the decision. Label other assumptions. Test the hardest
use before polishing. For a redesign, compare the original at matched size.

## Choose the amount of exploration

- For supplied directions, inventory every direction first. Compare faithful
  versions before inventing alternatives. Record skipped steps and why.
- For a new brief, gather 15 to 25 drawable nouns from the name, product,
  user, place, history and values. Invite available approvers to add ideas.
  Group synonyms, remove conflicts and order about 15 by priorities, then
  alphabetically. Record the association of each.
- Study category silhouettes and lettering, then construction from other
  periods and fields. Record sources, transferable ideas and search gaps.
  Draw original contours and compositions for new identities.
- For a full search, aim for 50 monochrome constructions, ten per group in
  the order below. For quick exploration, use three per group. Honor a
  requested count. Stop a group when it repeats and explain the shortfall.
  Give each sketch a stable ID, noun and sentence on the visual device.
  Rotations, palettes and spacing edits keep the same parent ID.

| IDs   | Exercise                                               |
| ----- | ------------------------------------------------------ |
| 01–10 | Single silhouette                                      |
| 11–20 | Two subjects sharing an axis or edge                   |
| 21–30 | A second figure in a counter or open gap               |
| 31–40 | Five rhythms and five paths of movement                |
| 41–50 | Unexpected transformation, letter or word construction |

For type-led work, run these exercises on counters, joins, letter pairs and
word silhouettes. Start with a plain well-spaced baseline.

## Compare and revise

Read [the rubric](references/design.md) and the [bird trial](references/trial.md). Rank sketches with
`python3 scripts/rank_logos.py --sketch scores.json` from this directory.
Advance up to 15 distinct constructions, or five for quick work. Normalize
optical size. Use shared curves, weights and angles, then correct optically.
Delete one part at a time and retest the idea. Revisit the weakest five
once in a full search. Keep revisions that improve evidence or ranking.

Show an equal-size grid first, then each direction with its rationale.
Judge both polarities at actual size. For digital icons include 16, 24 and
32 px. In risinghq/icons run `bun src/polarity.ts eider swan gull goose`
with the relevant drawing names. Check that each drawing honors the ink
override. Record the smallest tested pass and each observed failure. Use
magnification to diagnose. Label mockups and untested physical uses.

Run `python3 scripts/rank_logos.py scores.json`. Keep observations and
evidence paths beside the scores. Report blockers separately. Shortlist
up to three distinct constructions. Never fill a vacancy with a failed
proof. Seek independent first reads before explaining. Small samples give
qualitative evidence. Let the named approver decide or recommend the
highest eligible construction when working autonomously. Keep provisional
choices explicit. Convert feedback to a test, change one variable and
repeat affected gates.

## Deliver

After monochrome, compare restrained palettes on real backgrounds. Set
word spacing, clear space, the compact mark and each required lockup.
Add a badge only for a named use. Render and inspect each export. Verify
spelling, framing, colors, fonts and linked assets. Retain editable masters
and type sources. Supply self-contained SVGs with outlined lettering when
needed. Include a usage sheet with variant rules, measured limits,
backgrounds, spacing unit, unresolved checks and decision rationale.
