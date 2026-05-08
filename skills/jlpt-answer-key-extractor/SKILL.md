---
name: jlpt-answer-key-extractor
description: Extract JLPT N2 written-section answer tables from rendered answer-key pages into src/data/answers.json. Use when the user asks to add answers, score an exam, extract an answer key, verify answer mappings, or update answers.json for exams under raw_exams and src/data/exams.
---

# JLPT Answer Key Extractor

## Purpose

Use this focused skill when question JSON already exists and the task is only to add or verify scoring answers.

## Workflow

1. Identify the exam id:
   - Use folder ids like `2011.12`.
   - Confirm the question JSON exists at `src/data/exams/n2_<year>_<month>.json`.

2. Locate the answer key page:
   - Find the main PDF in `raw_exams/<exam-id>/`.
   - The first two digits of the PDF filename are the answer key start page.
   - Use the corresponding rendered image at `public/assets/exams/<exam-id>/page_<answer-page>.png`.

3. Read only written-section answers:
   - Include vocabulary, grammar, and reading tables.
   - Exclude listening answers unless the user explicitly asks for listening.
   - Confirm the written answer count matches the question JSON, usually 75.

4. Update `src/data/answers.json`:
   - Add or replace the key for the exam id.
   - Use one section object unless the existing app pattern requires otherwise.
   - For each answer object, use `{ "id": <question id>, "answer": <1-4>, "page": <question source page> }`.
   - Use the question's own `page` from the exam JSON, not the answer-key page.

5. Verify:
   - Answer count equals question count.
   - Every question id has one answer.
   - Every answer is an integer 1 through 4.
   - Run `npm run build` when app scoring behavior changed.

## Helpful Checks

```powershell
node -e 'const fs=require("fs"); const a=JSON.parse(fs.readFileSync("src/data/answers.json","utf8")); const q=JSON.parse(fs.readFileSync("src/data/exams/n2_<year>_<month>.json","utf8")); const qa=a["<exam-id>"]?.sections?.flatMap(s=>s.questions)||[]; console.log(q.length, qa.length, q.filter(x=>!qa.find(y=>y.id===x.id)).length, qa.every(x=>Number.isInteger(x.answer)&&x.answer>=1&&x.answer<=4));'
```

## Reference

Read `references/answer-table-rules.md` when the answer table spans written and listening sections or when page/source-page mapping is easy to confuse.
