# Raw Exams

This folder stores source PDFs, rendered page images, and processing notes for JLPT exam digitization.

Use these files as the source of truth:

- `digitization_workflow.md`: step-by-step workflow using standalone extraction scripts.
- `digitization_guidelines.md`: JSON schema, formatting rules, and verification checklist.
- `N2/processing_status.md`: current exam queue and completion status for N2.

Project-local Codex skills are also stored in `../skills/`:

- `../skills/jlpt-digitizer`: use for full exam processing.
- `../skills/jlpt-answer-key-extractor`: use for answer-key-only updates.

Important rule: the first two digits of the main PDF filename indicate the answer key start page. For example, `19_N2 ...pdf` means the answer key starts on PDF page 19. Folders are now organized by level (e.g., `raw_exams/N2/2013.7`).
