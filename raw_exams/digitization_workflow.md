# JLPT N2 Digitization Workflow

Use this workflow for every exam in `raw_exams/`.

## 1. Identify the Exam
- Folder name is the exam id, for example `2011.12`.
- Find the main PDF in that folder.
- The first two digits of the PDF filename are the answer key start page.
- Example: `19_N2 2011年12月Past exam questions...pdf` means answer key starts on PDF page 19.

## 2. Render Pages
- Render the PDF into `public/assets/exams/<exam-id>/page_<n>.png`.
- Keep all pages, including answer and listening pages, so the app can show source images.

## 3. Extract Written Questions
- Extract only pages before the answer key page.
- Do not include answer pages, explanation pages, or listening pages in the written-section JSON.
- Save questions to `src/data/exams/n2_<year>_<month>.json`.

## 4. Clean And Verify JSON
- Expected written exam count is usually 75 questions.
- Every question must have 4 options.
- Reading questions must include the full shared passage.
- Split-page passages should be checked against adjacent page images.
- IDs must be sequential from 1.

## 5. Add Answers
- Read the answer table from the answer key start page.
- Add the exam id to `src/data/answers.json`.
- Use each question's source page from the question JSON, not the answer-key page, so the app image viewer opens the question page.

## 6. Register In App
- Import the new JSON in `src/App.jsx`.
- Add the exam id to `examDataMap`, `examLabelMap`, and `examOptions`.
- Run `npm run build`.

## 7. Update Status
- Mark the row completed in `raw_exams/processing_status.md`.
