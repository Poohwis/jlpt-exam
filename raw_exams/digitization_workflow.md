# JLPT Digitization Workflow

Use this updated workflow for every exam across all JLPT levels.

## 1. Identify the Exam
- Determine the level (N1-N5).
- Locate the exam folder: `raw_exams/<Level>/Year.Month` (e.g., `raw_exams/N2/2013.7`).
- Find the main PDF in that folder.
- The first two digits of the PDF filename are the answer key start page.
- Example: `19_N2 ...pdf` means the answer key starts on PDF page 19.

## 2. Render Pages
- Run `node scripts/extract_pages.js "raw_exams/<Level>/<exam-id>/<pdf-name>.pdf"`.
- This renders the PDF into `public/assets/exams/<Level>/<exam-id>/page_<n>.png`.
- All pages are kept to support the app's image viewer.

## 3. Extract Written Questions
- Run `node scripts/extract_questions.js <exam-id> --level <Level>`.
- Example: `node scripts/extract_questions.js 2013.7 --level N2`.
- This saves the JSON to `src/data/exams/<level>_<year>_<month>.json`.
- The script automatically skips pages from the answer key onwards.

## 4. Extract Answers
- Run `node scripts/extract_answers.js <exam-id> --level <Level> --page <answer-page-number>`.
- Example: `node scripts/extract_answers.js 2013.7 --level N2 --page 19`.
- This saves the modular answer JSON to `src/data/answers/<level>_<year>_<month>.json`.

## 5. Clean And Verify JSON
- Verify question count (usually 75 for N2).
- Ensure all reading items have complete `passage` fields (check for split-page merges).
- Check that options are correctly renumbered and formatted.
- Verify answer mappings match the question IDs.

## 6. Register In App
- Registration is now **automatic** via `import.meta.glob` in `src/App.jsx`.
- Simply ensure the files exist in `src/data/exams/` and `src/data/answers/` with the correct naming convention.
- Run `npm run build` to verify the build process.

## 7. Update Status
- Mark the row as completed in `raw_exams/<Level>/processing_status.md`.
- Fill in the **Questions**, **Answers**, and **Status** columns.
