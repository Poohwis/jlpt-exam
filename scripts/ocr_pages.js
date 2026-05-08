import { createWorker } from 'tesseract.js';
import fs from 'fs';
import path from 'path';

async function ocrPages(imgDir, outPath) {
    const worker = await createWorker('jpn'); // Use Japanese language
    
    const files = fs.readdirSync(imgDir)
        .filter(f => f.endsWith('.png'))
        .sort((a, b) => {
            const numA = parseInt(a.match(/\d+/)[0]);
            const numB = parseInt(b.match(/\d+/)[0]);
            return numA - numB;
        });

    let fullText = "";

    // Process all pages
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        console.log(`OCR processing: ${file}...`);
        const { data: { text } } = await worker.recognize(path.join(imgDir, file));
        fullText += `\n--- Page ${i + 1} ---\n${text}\n`;
    }

    await worker.terminate();
    fs.writeFileSync(outPath, fullText);
    console.log(`OCR complete. Results saved to ${outPath}`);
}

const examName = process.argv[2] || "2019_12_N2";
const imagesDir = `public/assets/exams/${examName}`;
const outputDir = `raw_exams/${examName}`;
const outputText = `${outputDir}/extracted_text.txt`;

if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

console.log(`Starting OCR for ${examName}...`);
ocrPages(imagesDir, outputText).catch(console.error);
