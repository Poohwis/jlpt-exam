# JLPT Practice Hub

A React/Vite app for practicing digitized JLPT N2 exams.

## Setup

```powershell
npm install
npm run dev
```

## Build

```powershell
npm run build
```

## Gemini Extraction Scripts

Some scripts in `scripts/` call the Gemini API to extract JLPT questions from rendered page images.

Do not commit API keys. Create your own local environment setup from `.env.example` or set variables in your shell:

```powershell
$env:GEMINI_API_KEY="your_key_here"
$env:GEMINI_MODEL="gemini-3.1-flash-lite-preview"
```

Then run, for example:

```powershell
node scripts/gemini_extract.js --exam 2012.7
```

Important: Gemini extraction uploads exam page images to the external Gemini API.

## Project Workflow

- Exam processing docs live in `raw_exams/`.
- Project-local Codex skills live in `skills/`.
- Current project roadmap lives in `PROJECT_TODO.md`.
