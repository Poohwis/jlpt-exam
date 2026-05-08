# Project Rules

## Paths

- Raw PDFs: `raw_exams/<exam-id>/`
- Rendered pages: `public/assets/exams/<exam-id>/page_<n>.png`
- Built pages: `dist/assets/exams/<exam-id>/page_<n>.png`
- Question JSON: `src/data/exams/n2_<year>_<month>.json`
- Answer keys: `src/data/answers.json`
- App registry: `src/App.jsx`
- Status: `raw_exams/processing_status.md`

## Exam Ids

- Folder ids use `Year.Month`, for example `2011.12`.
- JSON slugs use `n2_<year>_<two-digit-month>`, for example `n2_2011_12.json`.
- App ids currently use folder ids for older exams, for example `2011.12`.

## Answer Page Rule

The first two digits of the main PDF filename are the answer key start page. Do not infer this from memory when the filename is available.

## Cleanup Pitfalls

- Full `--with-context` extraction can duplicate adjacent-page questions.
- Listening prompts can appear before or near the answer key and must not be included in written-section JSON.
- Some choices can continue on the next page; inspect rendered images when an item has fewer than 4 options.
- Multi-page reading passages need targeted adjacent-page context or manual image inspection.

## App Scoring

`answers.json` pages should point to question source pages so the image button opens the question image, not the answer table.
