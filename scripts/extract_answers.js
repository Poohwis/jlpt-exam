import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";

const API_KEY = process.env.GEMINI_API_KEY;
const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite-preview";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      if (!args.exam) args.exam = arg;
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i++;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function buildAnswerPrompt(level, dateLabel) {
  return `You are an expert JLPT ${level} exam answer-key assistant. Extract the written-section answers from this answer-key page image into strict JSON.

Return ONLY a valid JSON array (no markdown, no code blocks).
Format:
[
  {
    "id": <question number>,
    "answer": <1, 2, 3, or 4>,
    "page": <source page of the question in the original exam JSON>
  }
]

1. Only extract written-section answers (Vocabulary, Grammar, Reading). Skip listening answers.
2. The "page" value must be the source page number of the question in the original question booklet. You must infer the correct page mapping by looking at the answer table headers.
3. Be extremely accurate with the mapping.
4. Total expected answers for N2 is typically 75.

Context:
This is a JLPT ${level} exam from ${dateLabel}.`;
}

function parseJsonArray(responseText) {
  const cleaned = responseText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const match = cleaned.match(/\[[\s\S]*\]/);
  if (!match) return null;
  return JSON.parse(match[0]);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const exam = args.exam;
  if (!exam) {
    console.error("Usage: node scripts/extract_answers.js <exam-id> --page <answer-page-number>");
    process.exit(1);
  }

  const answerPage = args.page;
  if (!answerPage) {
    console.error("Missing answer page number: use --page <number>");
    process.exit(1);
  }

  const level = (args.level || "N2").toUpperCase();
  const imgPath = path.join("public", "assets", "exams", exam, `page_${answerPage}.png`);
  
  if (!fs.existsSync(imgPath)) {
    console.error(`Answer page image not found: ${imgPath}`);
    process.exit(1);
  }

  const genAI = new GoogleGenerativeAI(API_KEY);
  const model = genAI.getGenerativeModel({ model: args.model || DEFAULT_MODEL });
  const prompt = buildAnswerPrompt(level, exam);

  console.log(`Processing answer page ${answerPage} for ${exam}...`);
  
  const imagePart = {
    inlineData: {
      data: fs.readFileSync(imgPath).toString("base64"),
      mimeType: "image/png"
    }
  };

  const result = await model.generateContent([prompt, imagePart]);
  const answers = parseJsonArray(result.response.text());

  if (!Array.isArray(answers)) {
    console.error("Failed to parse answers as JSON array.");
    process.exit(1);
  }

  const outputPath = path.join("src", "data", "answers", `${exam}.json`);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify({ sections: [{ name: "Vocabulary & Grammar", questions: answers }] }, null, 2));

  console.log(`Successfully saved ${answers.length} answers to ${outputPath}`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
