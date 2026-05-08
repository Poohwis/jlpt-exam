import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";

const API_KEY = process.env.GEMINI_API_KEY;
const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite-preview";

const N2_SECTION_GUIDE = [
  "問題1 (5 questions): kanji-reading",
  "問題2 (5 questions): kanji-writing",
  "問題3 (5 questions): fill-in-blank (vocabulary)",
  "問題4 (7 questions): fill-in-blank (vocabulary in context)",
  "問題5 (5 questions): synonym",
  "問題6 (5 questions): usage",
  "問題7 (12 questions): grammar-fill",
  "問題8 (5 questions): scrambled",
  "問題9 (5 questions): reading-fill (grammar in text)",
  "問題10 (5 questions): reading-comprehension (short passages)",
  "問題11 (9 questions): reading-comprehension (medium passages)",
  "問題12 (2 questions): reading-comparison",
  "問題13 (3 questions): reading-comprehension (long passage)",
  "問題14 (2 questions): reading-notice"
];

function parseArgs(argv) {
  const args = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      if (!args.exam) args.exam = arg;
      else if (!args.input) args.input = arg;
      else if (!args.output) args.output = arg;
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

function parseExamParts(exam) {
  const match = String(exam).match(/(?<year>\d{4})[._-](?<month>\d{1,2})/);
  if (!match?.groups) {
    return { year: null, month: null };
  }

  return {
    year: match.groups.year,
    month: String(Number(match.groups.month))
  };
}

function outputSlug(level, year, month) {
  return `${level.toLowerCase()}_${year}_${String(month).padStart(2, "0")}`;
}

function detectAnswerPage(exam) {
  const rawDir = path.join("raw_exams", exam);
  if (!fs.existsSync(rawDir)) return null;

  const pdf = fs.readdirSync(rawDir)
    .find(file => /^\d{2}.*\.pdf$/i.test(file));

  return pdf ? Number(pdf.slice(0, 2)) : null;
}

function buildPrompt({ level, year, month, answerPage }) {
  const dateLabel = year && month ? `${year}年${month}月` : "the target exam";
  const answerNote = answerPage
    ? `The answer key starts on PDF page ${answerPage}. Do not extract answer-key pages, explanation pages, or listening transcript pages as written-section questions.`
    : "Do not extract answer-key pages, explanation pages, or listening transcript pages as written-section questions.";

  return `You are an expert JLPT ${level} exam digitization assistant. Extract ALL visible written exam questions from this page image into strict JSON.

Return ONLY a valid JSON array (no markdown, no code blocks). Each question object MUST have these fields:
{
  "id": <question number if visible, otherwise local sequence>,
  "type": <see types below>,
  "text": <question sentence with proper HTML formatting>,
  "options": ["choice 1", "choice 2", "choice 3", "choice 4"],
  "section": <full Japanese section instruction text>,
  "page": <PDF page number you are reading>
}

For reading/grammar-in-context questions, also include:
  "passage": <full passage text with <br/> for line breaks>

Question types:
- "kanji-reading": 問題1. Use <u></u> tags around the underlined kanji word.
- "kanji-writing": 問題2. Use <u></u> tags around the underlined hiragana word.
- "fill-in-blank": vocabulary gap fill. Use （　） for the blank.
- "synonym": closest meaning. Use <u></u> tags around the underlined target word.
- "usage": proper context. Use <b></b> tags around the target word; options are full sentences.
- "grammar-fill": grammar gap fill. Use （　） for the blank.
- "scrambled": sentence construction. Use "____ ____ ____★____" in text.
- "reading-fill": text grammar/context. Use 【番号】 markers in passage and text.
- "reading-comprehension": short, medium, and long passages. Include the full passage.
- "reading-comparison": comparing A and B. Include both A and B in passage.
- "reading-notice": information retrieval. Use <table> or <div> for structured notices.

Formatting rules:
1. Use <u>word</u> for underlined words.
2. Use <b>word</b> for usage target words.
3. Use <br/> for passage line breaks, not \\n.
4. For questions sharing one passage, repeat the FULL passage in EVERY question object.
5. Use ① ② ③ ④ ⑤ for footnotes and references.
6. Use <div style='text-align: right'> or center alignment when preserving titles, dates, and notice layout.
7. Append footnotes like "(注1)word：meaning" at the end of passage text.
8. Always preserve the complete Japanese section instruction sentence.
9. Keep options in exact 1, 2, 3, 4 order.
10. If this page has no written exam questions, return [].
11. If surrounding page context is provided, extract questions only from the CURRENT PAGE image. Use surrounding images only to complete passages that cross a page boundary, including "right page" notices.
12. If a current-page question belongs to a passage that began on the previous page or continues on the next page, include the combined full passage from all relevant page images in that question's "passage" field.

Context:
This is a JLPT ${level} exam from ${dateLabel}.
${answerNote}
Typical ${level} written-section order:
${N2_SECTION_GUIDE.join("\n")}

Be extremely accurate with Japanese text and do not invent questions that are not visible on this page.`;
}

function parseJsonArray(responseText) {
  const cleaned = responseText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const match = cleaned.match(/\[[\s\S]*\]/);
  if (!match) return null;
  return JSON.parse(match[0]);
}

async function imagePart(imagePath) {
  return {
    inlineData: {
      data: fs.readFileSync(imagePath).toString("base64"),
      mimeType: "image/png"
    }
  };
}

async function extractPage({ model, prompt, imagePath, previousImagePath, nextImagePath, pageNum, retries = 3 }) {
  try {
    console.log(`  Processing page ${pageNum}: ${path.basename(imagePath)}...`);
    const content = [
      `${prompt}\n\nThe CURRENT PAGE is PDF page ${pageNum}. Return questions visible on the CURRENT PAGE only.`
    ];

    if (previousImagePath) {
      content.push("Previous page context only. Use this to complete passages that began before the current page; do not extract its questions.");
      content.push(await imagePart(previousImagePath));
    }

    content.push("CURRENT PAGE. Extract questions from this image.");
    content.push(await imagePart(imagePath));

    if (nextImagePath) {
      content.push("Next page context only. Use this to complete passages/notices that continue after the current page; do not extract its questions.");
      content.push(await imagePart(nextImagePath));
    }

    const result = await model.generateContent(content);

    const parsed = parseJsonArray(result.response.text());
    if (!Array.isArray(parsed)) {
      console.warn(`    No JSON array found on page ${pageNum}; leaving page unprocessed.`);
      return null;
    }

    console.log(`    Extracted ${parsed.length} questions from page ${pageNum}`);
    return parsed;
  } catch (error) {
    const retryable = ["429", "500", "503"].some(code => error.message.includes(code));
    if (retries > 0 && retryable) {
      const waitMs = error.message.includes("429") ? 15000 : 10000;
      console.log(`    Retrying page ${pageNum} in ${waitMs / 1000}s... (${retries} left)`);
      await new Promise(resolve => setTimeout(resolve, waitMs));
      return extractPage({ model, prompt, imagePath, pageNum, retries: retries - 1 });
    }

    console.error(`    Error on page ${pageNum}: ${error.message}`);
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const exam = args.exam || "2010.12";
  const level = (args.level || "N2").toUpperCase();
  const { year, month } = parseExamParts(exam);

  if (!year || !month) {
    console.error("Could not infer year/month. Use an exam id like 2010.12.");
    process.exit(1);
  }

  const slug = outputSlug(level, year, month);
  const imgDir = args.input || path.join("public", "assets", "exams", exam);
  const outputPath = args.output || path.join("src", "data", "exams", `${slug}.json`);
  const tempPath = args.temp || outputPath.replace(/\.json$/i, "_temp.json");
  const answerPage = args["answer-page"] ? Number(args["answer-page"]) : detectAnswerPage(exam);
  const startPage = args.start ? Number(args.start) : 1;
  const endPage = args.end ? Number(args.end) : Infinity;
  const delayMs = args.delay ? Number(args.delay) : 5000;

  if (!API_KEY) {
    console.error("Missing Gemini API key. Set GEMINI_API_KEY in your shell before running this script.");
    process.exit(1);
  }

  if (!fs.existsSync(imgDir)) {
    console.error(`Image directory not found: ${imgDir}`);
    console.error("Run scripts/extract_pages.js first if page PNGs are missing.");
    process.exit(1);
  }

  const files = fs.readdirSync(imgDir)
    .filter(file => file.toLowerCase().endsWith(".png"))
    .sort((a, b) => {
      const numA = Number(a.match(/\d+/)?.[0] || 0);
      const numB = Number(b.match(/\d+/)?.[0] || 0);
      return numA - numB;
    });

  const genAI = new GoogleGenerativeAI(API_KEY);
  const model = genAI.getGenerativeModel({ model: args.model || DEFAULT_MODEL });
  const prompt = buildPrompt({ level, year, month, answerPage });

  console.log(`\nFound ${files.length} pages in ${imgDir}`);
  console.log(`Exam: ${level} ${year}.${month}`);
  console.log(`Answer page: ${answerPage || "unknown"}`);
  console.log(`Output: ${outputPath}\n`);

  let allQuestions = [];
  let processedPages = new Set();

  if (fs.existsSync(tempPath)) {
    try {
      const temp = JSON.parse(fs.readFileSync(tempPath, "utf8"));
      allQuestions = temp.questions || [];
      processedPages = new Set(temp.processedPages || []);
      console.log(`Resuming: ${allQuestions.length} questions from ${processedPages.size} pages already done.\n`);
    } catch {
      console.log("Temp file could not be read. Starting fresh.\n");
    }
  }

  for (let i = 0; i < files.length; i++) {
    const pageNum = Number(files[i].match(/\d+/)?.[0] || i + 1);
    if (pageNum < startPage || pageNum > endPage) continue;
    if (answerPage && pageNum >= answerPage && !args["include-after-answer"]) {
      console.log(`  Skipping page ${pageNum} (answer key or post-answer material)`);
      continue;
    }

    if (processedPages.has(pageNum)) {
      console.log(`  Skipping page ${pageNum} (already processed)`);
      continue;
    }

    const imagePath = path.join(imgDir, files[i]);
    const useContext = Boolean(args["with-context"]);
    const previousImagePath = useContext && i > 0 ? path.join(imgDir, files[i - 1]) : null;
    const nextImagePath = useContext && i < files.length - 1 ? path.join(imgDir, files[i + 1]) : null;
    const pageQuestions = await extractPage({ model, prompt, imagePath, previousImagePath, nextImagePath, pageNum });
    if (!Array.isArray(pageQuestions)) {
      console.log(`  Page ${pageNum} was not saved. It will be retried on the next run.`);
      continue;
    }

    for (const question of pageQuestions) {
      if (!question.page) question.page = pageNum;
    }

    allQuestions = allQuestions.concat(pageQuestions);
    processedPages.add(pageNum);

    fs.mkdirSync(path.dirname(tempPath), { recursive: true });
    fs.writeFileSync(tempPath, JSON.stringify({
      processedPages: [...processedPages].sort((a, b) => a - b),
      questions: allQuestions
    }, null, 2));

    console.log(`  Total so far: ${allQuestions.length} questions (${processedPages.size} pages done)`);

    if (i < files.length - 1 && delayMs > 0) {
      console.log(`  Waiting ${delayMs / 1000}s...\n`);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  allQuestions = allQuestions.map((question, index) => ({
    ...question,
    id: index + 1
  }));

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(allQuestions, null, 2));
  console.log(`\nDone. ${allQuestions.length} questions saved to: ${outputPath}`);

  if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
