# Project Todo / Feature List

Use this as a living roadmap. Add notes, reorder items, or mark status manually as the project evolves.

Status legend: `[ ]` todo, `[~]` in progress, `[x]` done.

## UI / UX

- [ ] Sidebar answered-state indicator: change question button color/style after a question has been answered.
- [ ] Correct/incorrect sound feedback after selecting an answer.
- [ ] Improve sidebar section labels so long Japanese instructions do not dominate navigation.
- [ ] Add a filter or toggle for unanswered / incorrect / all questions.
- [ ] Add a clearer exam completion summary with answered count, score, and skipped questions.
- [ ] Improve image viewer controls: zoom, fit-to-width, and page navigation.
- [ ] Add a compact mobile layout for exam selection and question practice.

## Technical / Architecture

- [ ] Replace hardcoded exam imports/maps in `src/App.jsx` with a generated or centralized exam registry.
- [ ] Create a small data-loading layer that maps exam ids, labels, question JSON, answer keys, and asset paths consistently.
- [ ] Add validation scripts for exam JSON and `answers.json`.
- [ ] Split large app bundle by lazy-loading exam data only when an exam is selected.
- [ ] Normalize exam ids and folder naming conventions across raw files, app ids, and JSON filenames.
- [ ] Add tests for scoring, progress tracking, answer lookup, and page image path generation.
- [ ] Store user progress in local storage so refreshes do not reset practice progress.

## Digitization Workflow

- [ ] Add a command/script for “process next pending exam” that wraps render, extract, verify, answer-key add, app registration, and build.
- [ ] Add a deterministic answer-key extraction helper for the common table format.
- [ ] Improve safeguards against listening-section spillover during extraction.
- [ ] Add a report after extraction showing question counts by type and suspicious items.
- [ ] Add an issue checklist for split-page passages and options continuing on the next page.
- [ ] Keep `skills/jlpt-digitizer` and `raw_exams/digitization_workflow.md` aligned when workflow changes.

## Data Quality

- [ ] Review OCR/AI text accuracy for completed exams against rendered page images.
- [ ] Verify every reading passage is complete and assigned to every related question.
- [ ] Verify all answer keys against answer page images.
- [ ] Flag questions where text/options contain likely OCR artifacts.
- [ ] Add source page review notes for manually corrected items.

## Content / Exam Coverage

- [ ] Finish pending exams in chronological order from `raw_exams/processing_status.md`.
- [ ] Add 2012.07.
- [ ] Add 2012.12.
- [ ] Continue through remaining 2013-2019 exams.
- [ ] Decide whether listening questions should become a separate practice mode later.

## Developer Experience

- [ ] Add a short root README section explaining how to run the app and process exams.
- [ ] Document required environment variables for Gemini extraction.
- [ ] Add npm scripts for common validation tasks.
- [ ] Add a pre-build check that verifies registered exams have matching JSON/assets/answers.
- [ ] Consider moving project-local skills under a documented convention if Codex discovery changes.
