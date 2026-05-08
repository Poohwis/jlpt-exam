import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
    console.error("Missing Gemini API key. Set GEMINI_API_KEY in your shell before running this script.");
    process.exit(1);
}

const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

const SYSTEM_PROMPT = `You are an expert JLPT N2 exam digitization assistant. Your task is to extract ALL questions from this exam page image into a strict JSON format.

## Output Format
Return ONLY a valid JSON array (no markdown, no code blocks). Each question object MUST have these fields:
{
  "id": <sequential number starting from 1>,
  "type": <see types below>,
  "text": <question sentence with proper HTML formatting>,
  "options": ["choice 1", "choice 2", "choice 3", "choice 4"],
  "section": <full Japanese section instruction text>,
  "page": <PDF page number you are reading>
}
For reading/grammar-in-context questions, also include:
  "passage": <full passage text with <br/> for line breaks>

## Question Types
- "kanji-reading"   → 問題1: Use <u></u> tags around the underlined Kanji word
- "kanji-writing"   → 問題2: Use <u></u> tags around the underlined hiragana word
- "fill-in-blank"   → 問題3 & 問題4: Use （　） for the blank in text
- "synonym"         → 問題5: Use <u></u> tags around the underlined target word
- "usage"           → 問題6: Use <b></b> tags around the bold target word; options are full sentences
- "grammar-fill"    → 問題7: Use （　） for the blank in text
- "scrambled"       → 問題8: Use "____ ____ ____★____" pattern in text
- "reading-fill"    → 問題9: Use 【番号】 markers in both passage and text; repeat FULL passage for EVERY question in the set
- "reading-comprehension" → 問題10, 11, 12, 13: Include FULL passage; repeat for EVERY question sharing it
- "reading-notice"  → 問題14: Use <table> or <div> for structured notice content

## Critical Formatting Rules
1. **Underlines**: <u>word</u> for kanji/synonym underlined words
2. **Bold**: <b>word</b> for usage (問題6) target words  
3. **Line breaks in passages**: Use <br/> (NOT \\n)
4. **Passage repetition**: For questions sharing one passage, include the FULL passage in EVERY question
5. **Circled numbers**: Use ① ② ③ ④ ⑤ for footnotes (注) references
6. **Alignment**: Use <div style='text-align: right'> or center for titles/dates in notices
7. **Footnotes**: Append footnotes like "(注1)word：meaning" at the end of the passage text
8. **Section field**: Always use the COMPLETE Japanese instruction sentence from the exam header
9. **Options order**: Always 1→2→3→4 as they appear on the page
10. If a page has NO exam questions (cover page, instructions page, answer sheet, listening section), return an empty array: []

## Page Context
This is a JLPT N2 exam from December 2010 (2010年12月). The exam has these sections in order:
- 問題1 (5 questions): kanji-reading
- 問題2 (5 questions): kanji-writing  
- 問題3 (5 questions): fill-in-blank (vocabulary)
- 問題4 (7 questions): fill-in-blank (vocabulary in context)
- 問題5 (5 questions): synonym
- 問題6 (5 questions): usage
- 問題7 (12 questions): grammar-fill
- 問題8 (5 questions): scrambled
- 問題9 (5 questions): reading-fill (grammar in text)
- 問題10 (5 questions): reading-comprehension (short passages)
- 問題11 (9 questions): reading-comprehension (medium passages)
- 問題12 (2 questions): reading-comparison
- 問題13 (3 questions): reading-comprehension (long passage)
- 問題14 (2 questions): reading-notice

Extract ALL visible questions on this page. Be extremely accurate with Japanese text.`;

async function extractPage(imagePath, pageNum, retries = 3) {
    try {
        console.log(`  Processing page ${pageNum}: ${path.basename(imagePath)}...`);
        const imageData = fs.readFileSync(imagePath).toString("base64");

        const result = await model.generateContent([
            SYSTEM_PROMPT + `\n\nThis is page ${pageNum} of the exam.`,
            { inlineData: { data: imageData, mimeType: "image/png" } }
        ]);

        const responseText = result.response.text().trim();

        // Strip markdown code fences if present
        const cleaned = responseText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

        // Extract JSON array
        const match = cleaned.match(/\[[\s\S]*\]/);
        if (match) {
            const parsed = JSON.parse(match[0]);
            console.log(`    ✓ Extracted ${parsed.length} questions from page ${pageNum}`);
            return parsed;
        }
        
        // If response is just "[]"
        if (cleaned === "[]") return [];

        console.warn(`    ⚠ No JSON array found on page ${pageNum}, skipping.`);
        return [];

    } catch (error) {
        if (retries > 0 && (error.message.includes("503") || error.message.includes("429") || error.message.includes("500"))) {
            const wait = error.message.includes("429") ? 15000 : 10000;
            console.log(`    ⟳ Retrying page ${pageNum} in ${wait/1000}s... (${retries} left)`);
            await new Promise(r => setTimeout(r, wait));
            return extractPage(imagePath, pageNum, retries - 1);
        }
        console.error(`    ✗ Error on page ${pageNum}:`, error.message);
        return [];
    }
}

async function main() {
    const imgDir = "public/assets/exams/2010.12";
    const outputPath = "src/data/exams/n2_2010_12.json";
    const tempPath = "src/data/exams/n2_2010_12_temp.json";

    if (!fs.existsSync(imgDir)) {
        console.error(`❌ Image directory not found: ${imgDir}`);
        console.error("   Run: node scripts/extract_pages.js to extract PDF pages first.");
        process.exit(1);
    }

    // Get sorted page files
    const files = fs.readdirSync(imgDir)
        .filter(f => f.endsWith(".png"))
        .sort((a, b) => {
            const numA = parseInt(a.match(/\d+/)?.[0] || 0);
            const numB = parseInt(b.match(/\d+/)?.[0] || 0);
            return numA - numB;
        });

    console.log(`\n🔍 Found ${files.length} pages in ${imgDir}`);
    console.log(`📄 Output: ${outputPath}\n`);

    // Load existing progress if any
    let allQuestions = [];
    let processedPages = new Set();

    if (fs.existsSync(tempPath)) {
        try {
            const temp = JSON.parse(fs.readFileSync(tempPath, "utf8"));
            allQuestions = temp.questions || [];
            processedPages = new Set(temp.processedPages || []);
            console.log(`▶ Resuming: ${allQuestions.length} questions from ${processedPages.size} pages already done.\n`);
        } catch(e) {
            console.log("Starting fresh.\n");
        }
    }

    for (let i = 0; i < files.length; i++) {
        const pageNum = i + 1;
        const filePath = path.join(imgDir, files[i]);

        if (processedPages.has(pageNum)) {
            console.log(`  ⏭ Skipping page ${pageNum} (already processed)`);
            continue;
        }

        const pageQuestions = await extractPage(filePath, pageNum);

        // Add page field to each question if missing
        for (const q of pageQuestions) {
            if (!q.page) q.page = pageNum;
        }

        allQuestions = allQuestions.concat(pageQuestions);
        processedPages.add(pageNum);

        // Save progress after every page
        fs.writeFileSync(tempPath, JSON.stringify({
            processedPages: [...processedPages],
            questions: allQuestions
        }, null, 2));

        console.log(`  📊 Total so far: ${allQuestions.length} questions (${i + 1}/${files.length} pages done)`);

        // Rate limiting
        if (i < files.length - 1) {
            console.log("  ⏱ Waiting 5s...\n");
            await new Promise(r => setTimeout(r, 5000));
        }
    }

    // Re-number IDs sequentially
    allQuestions = allQuestions.map((q, idx) => ({ ...q, id: idx + 1 }));

    // Write final output
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(allQuestions, null, 2));
    console.log(`\n✅ DONE! ${allQuestions.length} questions saved to: ${outputPath}`);

    // Clean up temp
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
}

main().catch(console.error);
