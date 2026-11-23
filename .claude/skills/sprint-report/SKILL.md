---
name: sprint-report
description: Use when the team needs the slide deck that reports a sprint of the LMS project (báo cáo sprint, slide thuyết trình tiến độ, sprint review presentation, burndown chart slides), or when such a deck has to be updated, shortened, rebuilt or exported to PowerPoint.
---

# Sprint report deck

## What you deliver

One folder per sprint, `presentations/sprint-<N>-report/`, holding:

| File | What it is |
|---|---|
| `main.tex`, `data/burndown.csv`, `figures/` | The source: LaTeX Beamer, HUST theme, blue |
| `main.pdf` | The deck |
| `slides/slide-NN.png` | One image per slide |
| `Sprint<N>_Nhom9_LMS.pptx` | One full-slide image per page (the LaTeX layout is kept exactly) and the presenter's text in the speaker notes |

`presentations/` is in `.gitignore`: decks stay on the machine that built them. Only this skill is in the repository.

Three fixed decisions of the team:

- **English.** Slides and speaker notes are in English. Names of people keep their Vietnamese spelling.
- **20 to 25 pages in total**, cover, contents and thank-you slide included. The Sprint 1 deck has 21; later decks have 20 to 23.
- **One Demo slide** in the Results section. The team shows the product live or puts a video on that slide, so the deck around it stays short.

**The listener** is the lecturer and classmates who have not followed the project. They hear it once, for about 15 minutes with the demo. Everything below serves one test: could that listener retell each slide in one sentence?

## Steps

1. **Ask the user once**, only what no source can tell: the day of the talk, and whether the lecturer asked for anything particular this time. Do not wait for more: everything else you decide from the sources.
2. **Collect the facts** and **write the sprint brief** (next two sections). The sources, the cut-off date and the brief go in the header comment of `main.tex`.
3. **Scaffold**, from anywhere in the repository:
   ```
   python .claude/skills/sprint-report/scripts/get_theme.py
   python .claude/skills/sprint-report/scripts/new_deck.py <N>
   ```
   The first downloads the HUST Beamer theme (GitHub `k1m1nonawa4869/HUST-Beamer-Theme`, branch `vanetta-fork`, pinned commit) to `presentations/_theme/`. The second copies `template/` and refuses to overwrite an existing deck.
4. **Rewrite every frame** of `main.tex` for sprint N, from the brief. The template is the finished Sprint 1 report: keep the preamble, the five sections and the kinds of slides; replace all text, numbers, tables, the CSV and the figures, and delete the template figures you do not use. Then delete the `%% TEMPLATE-CONTENT` line.
5. **Build**: `python .claude/skills/sprint-report/scripts/build.py presentations/sprint-<N>-report`. It stops on a slide whose content does not fit and names the slide by its page number, which is also the number printed on the slide. A `WARNING` about the word count is a prompt to look at that slide; a slide that is one table, with or without a line of text under it, may stay above the limit.
6. **Look at every image in `preview/`** (use the Read tool on each sheet). Fix what you see, build again. Repeat until a full pass finds nothing.
7. **Tell the user**: where the PPTX and PDF are, the page count, the topics you chose for this sprint and why, which numbers came from where, and what you could not confirm or had to derive yourself.

Edit `.tex` files with the file tools (Write, Edit). Shell heredocs and `sed` drop backslashes and corrupt LaTeX.

## Where the facts come from

| Fact | Source |
|---|---|
| Tasks of the sprint: owner, points, due date (`FINISH`), status, date done (`DONE DATE`, not `ACTUAL FINISH`) | Google Sheet "Group 9 - LMS_Plan_Agile", tab `Agile Project Plan` (find the file by title with the Drive connector, read it with the Sheets connector) |
| Sprint goal, and goal and main risk of the next sprint | The `COMMENTS` cell of the sprint's own row in that tab; the release plan at the end of `docs/requirements/product-backlog.md` for the wording. The main risk of a sprint is its task marked `AT RISK` with the most points |
| Roles of the members | Same Sheet, tab `Team Roles`. Its point totals are for the whole project, not per sprint |
| Points left per day | Same Sheet, tab `Burndown`. If it shows another sprint, compute the three lines over the working days (Monday to Friday): `actual` = total minus the points of tasks whose `DONE DATE` is on or before that day; `planned` = the same with `FINISH`; `ideal` = an even decrease from the total to 0 |
| Blockers and how they were closed | Same Sheet, tab `Blockers` |
| What was merged and by whom | `gh pr list --state all --limit 100 --json number,title,state,author,createdAt,mergedAt` |
| Test results | `docs/testing/test-report-sprint-<N>.md` on `origin/main`, or the open pull request that carries it |
| User stories and their points | `docs/requirements/product-backlog.md` |
| Screens of the product | Screenshots of the running application, about 1600 × 1000. Ask the user where recent ones are before you start the stack yourself |
| Design figures | `docs/design/images/` (SVG). LaTeX needs PNG or PDF: convert with `inkscape` or `rsvg-convert` if one is installed; otherwise reuse a figure of the template that is still correct, or ask the user for a PNG |

Rules for the facts:

- The Sheet is read-only for this task: never change it.
- The Sheet is the plan the team works from. Where it and a document in the repository disagree (a role, which stories are in the sprint, a number of points), use the Sheet and tell the user about the difference.
- The cut-off date is the day you build the deck. Work that finished between the last day of the sprint and the cut-off is reported, as late. For a document that changed after the cut-off, read the version of that day: `git log -1 --before=<date> --format=%H -- <file>`, then `git show <commit>:<file>`.
- Called while the sprint is still running, the deck is a progress report: say so in the subtitle on the cover ("progress on <date>"), report what is done so far, and tell the user which slides (test results, burndown after today) are waiting for the end of the sprint.
- A source that should exist but cannot be read (connector missing, file moved, no test report for a sprint that had code) is a question for the user. A number without a source does not go on a slide.
- A source that is empty for a good reason (Sprint 0 has no code, so no screenshots, test report or pull requests) shrinks its slides: show what the sprint did produce (its documents), say in one line what does not exist yet, and drop the column or slide that would be empty. The five sections and the Demo slide stay; with nothing to run, the Demo slide walks through the main document or prototype.
- What you conclude yourself (a lesson, a cause, points per member) is allowed. List it in the header comment of `main.tex` and tell the user, so the team can confirm it is what they think.
- The date on the cover is the day of the talk.

## The sprint brief: what this sprint has to report

Each sprint has its own story. The structure of the deck stays; the brief decides what fills it. Write these six lines before any slide, each from the source named. A line with nothing to report says "none".

| Line of the brief | Source | Where it shows in the deck |
|---|---|---|
| **Promised deliverables** of the sprint. Each is on time, late (done after the `FINISH` of its task), open, or moved to another sprint | `DELIVERABLES` cell of the sprint's own row in the plan, split at the semicolons; each item belongs to the task that produces it (match by name) | Summary slide: every deliverable is named there or on a later slide |
| **Features built** this sprint | The development tasks of the sprint and their user stories | Red rows of the feature table; "What we built"; the Demo flow; the rows of the test table (one row per feature group) |
| **Promises of the last report**. Each is kept, partly kept or not kept, with the evidence | `presentations/sprint-<N-1>-report/main.tex`: every row of the "Change for Sprint N" column, the main risk on its next-sprint slide, and anything its Summary left open. If that deck is not on this machine, say so to the user and write "unknown" | "Since the last report" slide (below) |
| **Changes to the plan**: scope moved between sprints, decisions of the Product Owner | `COMMENTS` cells of the tasks of this sprint and of the next one that record a decision (a date with "decided", "moved", "carried over", or a condition with a deadline) | "Since the last report" slide; a topic slide if the change is large |
| **Risks that were flagged**, and what happened to each | Tasks of the sprint with `AT RISK` = Yes, their comments, the `Blockers` tab. A task flagged without a stated risk is reported as flagged; do not invent its risk | Burndown "why" slide or the lessons table |
| **Topics of this sprint**: at most three things that only this sprint has | Chosen by the rule below | One slide each |

Evidence for a promise comes from what can be counted: the points of the sprint's tasks (were they smaller?), the dates of the pull requests (were they opened early?), the `Blockers` tab, the done dates. A verdict you cannot support this way is your own conclusion: mark it as derived.

**Choosing the topics.** Go down this list and take the first three that exist this sprint. A candidate that fits in one row of a fixed slide stays there and is not a topic.

1. What the lecturer asked for this talk.
2. A change to the plan that moved a whole feature or more than 5 points.
3. A flagged risk that came true and cost the sprint days.
4. A measured result that only this sprint has (for example the test with 30 users at once).
5. A design that changed (for example a new version of the database).

A topic about design or a decision goes right after "What we built"; a measured result goes right after "Testing"; a change to the plan goes first in section 5.

How the brief changes the deck from Sprint 2 on:

- **Section 1 has 3 pages.** First the feature table with a status column: done (in which sprint), this sprint (the row in red; a group that spans two sprints is red in both), or planned. Then the roadmap with the sprint just finished marked. Then **"Since the last report"**: one table, a row per promise of the last report with its verdict and evidence, then a row per change to the plan. Merge related rows to stay within 8. The problem and the architecture are not repeated; the architecture figure returns only on a topic slide, when it changed.
- **The Demo continues the story**: the main path through this sprint's features, starting from what the last demo ended with (Sprint 1 ended with a student opening a material; Sprint 2 starts from a lecturer of that class).
- **Topic slides use the free pages.** The fixed slides take 20 pages from Sprint 2 on, so up to three topic slides fit and the deck stays well within 25. A topic slide is not filler: no topic, no slide.
- **Names stay the same from deck to deck.** Read the last deck and keep its names for features and roles.

This skill is for the sprint reports. The final presentation of the project (acceptance, week 16) reports the whole product and needs its own outline.

## The deck, slide by slide

Five sections, always in this order, so that the audience meets the same structure every sprint. The template (Sprint 1) has 21 pages:

| Section | Pages | What each slide answers |
|---|---|---|
| Cover | 1 | Project, sprint number and dates, the seven names |
| Contents | 1 | `\deckcontents`, once. The section is in every slide title, so it is not repeated |
| 1. Project overview | 4 (Sprint 1), then 3 | Sprint 1: what problem, what the product does (the seven feature groups, this sprint's in red), how it is built (architecture figure), the roadmap. From Sprint 2 on: the feature table, the roadmap and "Since the last report" |
| 2. Sprint N plan and roles | 3 | The sprint goal, as what a user of the product will be able to do. The backlog with owner, points, due date. Each member's role and main work in every sprint |
| 3. Sprint N results | 7, plus topic slides | Summary in four lines, the weak point included. Documents and design delivered. Two slides of screenshots of what was built. **Demo**: the flow to be shown, as numbered steps. Test results. What each member did, with pull request numbers |
| 4. Burndown chart | 2 | The chart. Then why the actual line differs from the plan |
| 5. Lessons and next sprint | 2 | Blockers, how they were closed and what changes. Goal, size and main risk of the next sprint |
| Thank you | 1 | `\deckthanks` |

The only slides that come and go are the topic slides of the brief. Above 25 pages a slide has to go. Merge before you add: two thin slides usually make one good slide.

The Demo slide lists the steps of one flow from start to end, so the audience knows what they are watching: 4 or 5 numbered steps beside a figure. The flow is the main path only. Whatever it needs but does not show (an account, a class, data an Admin sets up) is prepared before the talk and named in `\speak`. The figure is the last screen the product has in the flow, in case the live demo fails; if the last step has no screen yet (a result that is only in the database), say in `\speak` how the team checks it.

## How a slide looks

The look is the reference deck the team chose: white background, navy title bar, a few red words, large figures.

- **One idea per slide.** The title names it: `\T{Testing}` prints "3. Results: Testing".
- A slide is one of four kinds: **bullets** (at most 4, each at most 2 lines), **one figure** with its caption, **bullets beside a figure**, or **one table** (at most 8 rows of content, or 12 one-line rows). Two screenshots side by side count as one figure slide.
- **Red is for the few words to remember**: `\hl{64 / 64 pass}`. At most one or two per line; a line that is all red has no highlight.
- Every figure and table has a numbered caption that says what to see in it (`\fig`, `\figcaption`, `\tabcaption`).
- Text is never smaller than `\scriptsize`, and `\scriptsize` only inside a table, a chart or a diagram.
- Every slide with content has `\speak{...}`: what the presenter says, in full spoken sentences, including what the slide leaves out. It becomes the speaker notes of the PPTX.
- Theme options stay as in the template: `color=blue`, `titlefont=same`, `progressbar=off`, `sectionpage=none`, `framebg=off`, `footermeta=off`.

The first deck of this project was rejected as "looking machine-made" and too long. What it had, and what to do instead:

| It had | Do this |
|---|---|
| Rows of coloured cards, a big-number tile for every figure | Plain bullets with `\hl` on the number, or a `booktabs` table |
| Three or four boxes, blocks and tables on one slide | One kind of content per slide |
| A navigation strip, section panels and a footer line on every slide | The options of the template: title bar, logo, page number |
| `\tiny` text to make things fit | Cut words or merge the content into a table |
| A contents slide before every section, one slide per small point | One contents slide; 20 to 25 pages |
| Codes in the text: BP7, task 1.10, US-7.3 | Say what the user can do: "Sign-in and access control" |
| Prototype sketches where the product exists | Screenshots of the running product |

## How it reads

Plain English, the way a student explains to the class. Short full sentences; "we" for the team. Most listeners are not native speakers, so pick the common word.

- Explain a term the first time it appears, in a few words: "story point (a measure of effort: harder, longer work gets more points)". After that use the short word ("points").
- Scrum and Git words the class knows stay as they are: sprint, backlog, review, burndown chart, pull request, merge, backend, frontend. Anything else gets the everyday word: "blocker" becomes "difficulty" on a slide, "Definition of Done" becomes "what done means for us".
- One name per thing through the whole deck: if the feature is "Learning materials" on slide 4, it is not "content module" on slide 12.
- Numbers carry their unit and their base: "54 / 55 points", "64 / 64 test cases pass", "due 16 Nov, done 20 Nov". Dates as "20 Nov".
- **Report what went wrong as plainly as what went well.** Work finished after the sprint ended is shown as late, with the dates. The burndown chart keeps the days after the last day when work was still open.
- No e-mail addresses.

## Building blocks (`sprintdeck.sty`)

| Macro | Use |
|---|---|
| `\decksection{Short name}{Full name}` | New section; the full name goes to the contents slide |
| `\T{Topic}` | Frame title "N. Short name: Topic" |
| `\hl{...}` | Red bold keyword |
| `\fig[width=..]{file}{caption}` | Centred figure with caption |
| `\shot{file}` + `\figcaption{...}` | Screenshot with a thin frame, inside a column |
| `\tabcaption{...}` | Caption above a table; columns `L{width}` and `Y` wrap text, `\thead{...}` for headers |
| `\burndownchart{data/burndown.csv}` | The chart. Its caption must fit on one line |
| `\burndownchart{data/burndown.csv}[{\burndownend{10}{sprint ends (20 Nov)}}]` | The chart with a marker on the last day, for a sprint whose work ran past it. The number is the row of the last day, counting the start row as 0 |
| `\speak{...}` | Speaker notes of the slide |
| `\deckthanks[what to say]{Thank you!}{Questions}` | Last slide |

`data/burndown.csv` has the columns `label,ideal,planned,actual`: a first row for the start of the sprint with the total, then one row per working day. Write `nan` where a line has no value (`actual` on days that have not come; `ideal` and `planned` on days after the sprint).

## Before you say it is done

- `build.py` ended without `OVERFLOW` and wrote the PPTX.
- The deck has 20 to 25 pages and one Demo slide.
- Every promised deliverable of the sprint is on a slide as delivered, late or moved, and every promise of the last report is answered.
- You looked at every preview sheet after the last build: nothing overlaps, no figure is unreadable, no slide is a wall of text.
- No text of another sprint is left: search `main.tex` for the dates and totals of Sprint 1 (the template) and of the previous sprint.
- Each number on a slide appears in a source you read in this session.
- Totals agree with each other across slides (points, tasks, test cases).
