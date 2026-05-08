---
name: jlpt-digitizer
description: Process JLPT N2 exam PDFs in this app into rendered page images, structured question JSON, answer keys, app registry entries, and status updates. Use when the user asks to process the next exam, proceed next exam, digitize a JLPT exam, add an exam to the app, extract answers from an answer-key page, or fix/verify JLPT exam JSON under raw_exams, public/assets/exams, src/data/exams, src/data/answers.json, or src/App.jsx.
---

# JLPT Digitizer

## Purpose

Use this project-local skill to load the exam-processing rules before acting. The fragile project-specific rules are filename-derived answer pages, written-only extraction, cleanup of listening spillover, answer-key scoring, and app registration.

## Workflow

1. Read project context:
   - `raw_exams/N2/processing_status.md`
   - `src/App.jsx`
   - `src/data/answers/`

2. Pick the exam:
   - Use the first pending row in `raw_exams/<Level>/processing_status.md` unless the user names an exam.
   - Use folder IDs like `2011.12`.

3. Detect the answer key start:
   - Find the main PDF in `raw_exams/<Level>/<exam-id>/`.
   - The first two digits of the PDF filename are the answer key start page.

4. Render page images:
   - Run `node scripts/extract_pages.js "raw_exams/<Level>/<exam-id>/<pdf>" public/assets/exams/<exam-id>`.

5. Extract written questions:
   - Run `node scripts/gemini_extract.js --exam <exam-id>`.
   - Extract only pages before the answer key page.

6. Clean and verify:
   - **Crucial:** Do not scan or process any pages after the answer key page, as these contain explanation sheets and are irrelevant to this project for now.

7. Add answers:
   - Use `skills/jlpt-answer-key-extractor`.
   - Add entry to `src/data/answers/<exam-id>.json`.

8. Register in the app:
   - Update `src/App.jsx` if necessary (though dynamic loading should handle new JSON files automatically).

9. Finish:
   - Run `npm run build`.

## Common Commands

```powershell
node scripts/extract_pages.js "raw_exams/<exam-id>/<pdf-name>.pdf" public/assets/exams/<exam-id>
node scripts/gemini_extract.js --exam <exam-id>
npm run build
```

## Verification Snippet

```powershell
node -e 'const fs=require("fs"); const q=JSON.parse(fs.readFileSync("src/data/exams/n2_<year>_<month>.json","utf8")); console.log(q.length); console.log(q.filter(x=>!Array.isArray(x.options)||x.options.length!==4).length); console.log(q.filter(x=>x.type?.startsWith("reading")&&!x.passage).length); console.log(q.every((x,i)=>x.id===i+1));'
```

## Extra Reference

Read `references/project-rules.md` when you need a compact reminder of app paths, cleanup pitfalls, and status conventions.
