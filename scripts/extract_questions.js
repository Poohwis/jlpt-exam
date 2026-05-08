import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";

const API_KEY = process.env.GEMINI_API_KEY;
const DEFAULT_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.1-flash-lite-preview";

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
  "問題14 (2 questions): reading-notice",
];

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

function buildPrompt(level, dateLabel, answerPage) {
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
13. If a question or its options are split across pages (e.g., question text on page x, options on page x+1), you MUST use the next page image to identify and extract the complete question, including all options. DO NOT split a single question into multiple objects; provide the full question object (including all 4 options) on the page where it logically finishes or is most completely represented.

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

async function extractPage({
  model,
  prompt,
  imagePath,
  previousImagePath,
  nextImagePath,
  pageNum,
}) {
  try {
    console.log(`  Processing page ${pageNum}: ${path.basename(imagePath)}...`);
    const content = [
      `${prompt}\n\nThe CURRENT PAGE is PDF page ${pageNum}. Return questions visible on the CURRENT PAGE only.`,
    ];

    if (previousImagePath)
      content.push("Previous page context only. Do not extract questions.", {
        inlineData: {
          data: fs.readFileSync(previousImagePath).toString("base64"),
          mimeType: "image/png",
        },
      });
    content.push("CURRENT PAGE. Extract questions from this image.", {
      inlineData: {
        data: fs.readFileSync(imagePath).toString("base64"),
        mimeType: "image/png",
      },
    });
    if (nextImagePath)
      content.push("Next page context only. Do not extract questions.", {
        inlineData: {
          data: fs.readFileSync(nextImagePath).toString("base64"),
          mimeType: "image/png",
        },
      });

    const result = await model.generateContent(content);
    const parsed = parseJsonArray(result.response.text());
    if (!Array.isArray(parsed)) return null;
    return parsed;
  } catch (error) {
    console.error(`Error on page ${pageNum}: ${error.message}`);
    return null;
  }
}

function detectAnswerPage(examDir) {
  const files = fs.readdirSync(examDir);
  const pdf = files.find(file => /^\d{2}.*\.pdf$/i.test(file));
  return pdf ? Number(pdf.slice(0, 2)) : null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const exam = args.exam;
  if (!exam) {
    console.error("Usage: node scripts/extract_questions.js <exam-id>");
    process.exit(1);
  }

  const level = (args.level || "N2").toUpperCase();
  const imgDir = path.join("public", "assets", "exams", exam);
  
  // Detect answer page automatically based on the rule
  const answerPage = detectAnswerPage(path.join("raw_exams", exam));
  console.log(`Detected answer key starts on page: ${answerPage}`);
  
  const outputPath = path.join(
    "src",
    "data",
    "exams",
    `${level.toLowerCase()}_${exam.split('.').join('_')}.json`,
  );

  const files = fs
    .readdirSync(imgDir)
    .filter((file) => file.toLowerCase().endsWith(".png"))
    .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));

  const genAI = new GoogleGenerativeAI(API_KEY);
  const model = genAI.getGenerativeModel({
    model: args.model || DEFAULT_MODEL,
  });
  const prompt = buildPrompt(level, exam, answerPage);

  let allQuestions = [];
  for (let i = 0; i < files.length; i++) {
    const pageNum = Number(files[i].match(/\d+/)?.[0]);
    
    // Stop processing if we reach the answer page
    if (answerPage && pageNum >= answerPage) {
      console.log(`  Reached answer page ${pageNum}. Stopping extraction.`);
      break;
    }

    const imagePath = path.join(imgDir, files[i]);
    const previous = i > 0 ? path.join(imgDir, files[i - 1]) : null;
    const next = i < files.length - 1 ? path.join(imgDir, files[i + 1]) : null;

    const pageQuestions = await extractPage({
      model,
      prompt,
      imagePath,
      previousImagePath: previous,
      nextImagePath: next,
      pageNum,
    });
    if (pageQuestions) {
      allQuestions = allQuestions.concat(
        pageQuestions.map((q) => ({ ...q, page: pageNum })),
      );
    }
  }

  allQuestions = allQuestions.map((q, i) => ({ ...q, id: i + 1 }));
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(allQuestions, null, 2));
  console.log(`Done. Saved to: ${outputPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
