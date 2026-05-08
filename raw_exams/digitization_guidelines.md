# JLPT Digitization Guidelines

This document outlines the standard structure and formatting rules for converting JLPT exam PDFs into the application's JSON format. Follow these rules for every exam.

## 0. Source File Rules
- Exam folders use `Year.Month` names, for example `2011.12`.
- Store folders in a level-based hierarchy: `raw_exams/<Level>/<exam-id>/`.
- The main PDF filename begins with the answer key start page.
- Example: `19_N2 2011年12月...pdf` means the answer key begins on PDF page 19.
- Extract written exam questions only from pages before the answer key page unless a task explicitly asks for listening questions.
- Use the answer key page to create/update `src/data/answers/<level>_<year>_<month>.json`.
- Do not scan or process any pages after the answer key page, as these contain explanation sheets and are irrelevant to this project for now.

## 1. General JSON Structure
Each question must be an object inside a JSON array with these keys:
- `id`: Sequential number (1-75+).
- `type`: Category of the question (see Section 2).
- `text`: The question sentence or target word.
- `options`: Array of 4 strings (choices).
- `section`: The Japanese instruction text (e.g., "問題1：...").
- `page`: The original PDF page number.
- `passage`: (Optional) The long text for reading/grammar-in-context questions.

## 2. Question Types (`type`)
| Type | Description | Formatting Rule |
| :--- | :--- | :--- |
| `kanji-reading` | Kanji to Hiragana | Use `<u>` tags around the Kanji. |
| `kanji-writing` | Hiragana to Kanji | Use `<u>` tags around the Hiragana. |
| `fill-in-blank` | Vocabulary gap fill | Use `（　）` in the text. |
| `synonym` | Closest meaning | Use `<u>` tags around the target word. |
| `usage` | Proper context | Use `<b>` tags around the target word. |
| `grammar-fill` | Grammar gap fill | Use `（　）` in the text. |
| `scrambled` | Sentence construction | Use `____ ____ ____★____` in the text. |
| `reading-fill` | Text grammar (context) | Use `【番号】` in the passage and text. |
| `reading-comprehension` | Short/Medium/Long passages | Include the passage with `<br/>` for newlines. |
| `reading-comparison` | Comparing A & B | Include Both A and B in the `passage`. |
| `reading-notice` | Information retrieval | Use `<table>` or `<div>` for formatted notices. |

## 3. Formatting Rules
- **Underlines**: Use `<u>...</u>` for words identified by a line in the PDF.
- **Bold**: Use `<b>...</b>` for target words in usage questions.
- **New Lines**: Use `<br/>` for line breaks within passages.
- **Paragraph Indent**: For natural prose passages, start each paragraph with one full-width Japanese indent (`　`), including paragraphs after `<br/>`. Do not force this inside structured notices, tables, labels, footnotes, or HTML layout blocks.
- **Passage Alignment**: Use `<div style='text-align: right'>` or `center` for titles and dates in notices.
- **Circled Numbers**: Use unicode circled numbers (①, ②, ③, ④, ⑤) for footnotes (注) and references within passages/questions.
- **Full Passage Repetition**: For question sets that share a single passage , the **entire** passage must be included in the `passage` field of **every** question in that set. Do not split or summarize the passage.
- **Multi-Page Passages**: If a reading passage starts on one page and its questions continue on the next page, merge the text from **all relevant pages** into one complete `passage`. Apply that same complete passage to every question in the group, even when the question itself appears only on the later page. Do not let a passage begin mid-sentence (for example, with fragments such as `ようになって...`, `援する...`, or `えていない...`) unless the printed source itself begins that way.

## 4. Verification Checklist
1. [ ] Are all 75 questions present?
2. [ ] Does every Kanji/Synonym question have a `<u>` tag?
3. [ ] Are the `type` fields correct for every section?
4. [ ] For grouped questions, is the **full** passage present in every question?
5. [ ] For reading groups at page breaks, did you inspect the previous and next page and merge any split passage text?
6. [ ] Do any passages start with a suspicious continuation fragment? If yes, verify against the surrounding pages.
7. [ ] Are circled numbers (①, ②...) used for all notes and references?
8. [ ] Are the options in the correct order (1, 2, 3, 4)?
9. [ ] Is the `answers.json` updated with the correct `id` and `answer`?
