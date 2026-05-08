import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdf = require('pdf-parse');

async function extractPages(pdfPath, outDir) {
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    
    console.log(`Loading PDF: ${pdfPath}`);
    const dataBuffer = fs.readFileSync(pdfPath);
    const parser = new pdf.PDFParse({ data: dataBuffer });
    
    try {
        console.log("Rendering pages (this may take a while)...");
        // Re-implementing the screenshot rendering call from the original file
        const result = await parser.getScreenshot({ scale: 2 });
        
        result.pages.forEach((page, index) => {
            const fileName = `page_${index + 1}.png`;
            fs.writeFileSync(path.join(outDir, fileName), page.data);
            console.log(`Saved ${fileName}`);
        });
        
        console.log(`Successfully extracted ${result.pages.length} pages.`);
    } catch (error) {
        console.error("Error during extraction:", error);
    } finally {
        await parser.destroy();
    }
}

const pdfPath = process.argv[2];
if (!pdfPath) {
    console.error("Usage: node scripts/extract_pages.js <path-to-pdf>");
    process.exit(1);
}

const parts = pdfPath.replace(/\\/g, '/').split('/');
const level = parts[parts.length - 3]; // raw_exams / <level> / <exam-id> / ...
const examId = parts[parts.length - 2];
const outputFolder = path.join("public", "assets", "exams", level, examId);

extractPages(pdfPath, outputFolder).catch(console.error);
