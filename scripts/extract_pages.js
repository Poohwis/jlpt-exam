import fs from 'fs';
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
        const result = await parser.getScreenshot({ scale: 2 });
        
        result.pages.forEach((page, index) => {
            const fileName = `page_${index + 1}.png`;
            fs.writeFileSync(`${outDir}/${fileName}`, page.data);
            console.log(`Saved ${fileName}`);
        });
        
        console.log(`Successfully extracted ${result.pages.length} pages.`);
    } catch (error) {
        console.error("Error during extraction:", error);
    } finally {
        await parser.destroy();
    }
}

const pdfFile = process.argv[2] || "raw_exams/2019_12_N2/exam.pdf";
const outputFolder = process.argv[3] || "public/assets/exams/2019_12_N2";

extractPages(pdfFile, outputFolder).catch(console.error);
