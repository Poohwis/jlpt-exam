import fs from 'fs';

function parseOCR(text) {
    const lines = text.split('\n');
    const questions = [];
    let currentQuestion = null;
    let sectionName = "";

    lines.forEach(line => {
        line = line.trim();
        if (!line) return;

        if (line.includes('問題')) {
            sectionName = line;
        }

        // Look for start of question: any line beginning with [
        if (line.startsWith('[')) {
            if (currentQuestion) questions.push(currentQuestion);
            
            // Try to extract ID
            const content = line.substring(1);
            const numMatch = content.match(/\d+/);
            const qId = numMatch ? parseInt(numMatch[0]) : (questions.length + 1);
            
            // Text is everything after the first ] or after the ID part
            let qText = content;
            if (content.includes(']')) {
                qText = content.substring(content.indexOf(']') + 1).trim();
            } else {
                // If no closing bracket, just skip the first word/token
                qText = content.replace(/^[^\s]+\s*/, '').trim();
            }

            currentQuestion = {
                id: qId,
                text: qText,
                options: [],
                section: sectionName
            };
            return;
        }

        if (currentQuestion) {
            const optMatches = [...line.matchAll(/(\d)\.\s*([^\d]+)/g)];
            if (optMatches.length > 0) {
                optMatches.forEach(m => {
                    currentQuestion.options.push(m[2].trim().replace(/[\|\[\]]/g, ''));
                });
            } else if (currentQuestion.options.length === 0) {
                currentQuestion.text += " " + line;
            }
        }
    });

    if (currentQuestion) questions.push(currentQuestion);
    
    // Final cleanup: filter out noise
    return questions.filter(q => q.text.length > 5);
}

const rawText = fs.readFileSync('extracted_text.txt', 'utf8');
const questions = parseOCR(rawText);

fs.writeFileSync('src/data/questions_n2_2019.json', JSON.stringify(questions, null, 2));
console.log(`Parsed ${questions.length} questions.`);
