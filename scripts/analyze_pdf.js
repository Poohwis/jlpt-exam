import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdf = require('pdf-parse');

async function analyzePDF(filePath) {
    const dataBuffer = fs.readFileSync(filePath);
    try {
        const parser = new pdf.PDFParse({ data: dataBuffer });
        const result = await parser.getText();
        console.log("PDF Text Preview (First 2000 chars):");
        console.log(result.text.substring(0, 10000));
        
        fs.writeFileSync('pdf_dump.txt', result.text);
        console.log("\nFull text dumped to pdf_dump.txt");
        await parser.destroy();
    } catch (error) {
        console.error("Error parsing PDF:", error);
    }
}

const pdfFile = "18_N2 2019年12月Past exam questions + answers + detailed explanations + listening transcript.pdf";
analyzePDF(pdfFile);
