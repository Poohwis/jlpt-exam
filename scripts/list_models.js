const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
    console.error("Missing Gemini API key. Set GEMINI_API_KEY in your shell before running this script.");
    process.exit(1);
}

async function listModels() {
    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`);
        const data = await response.json();
        
        console.log("Available Models for your API Key:");
        data.models.forEach(m => {
            if (m.supportedGenerationMethods.includes("generateContent")) {
                console.log(`- ${m.name.replace('models/', '')} (${m.displayName})`);
            }
        });
    } catch (e) {
        console.error("Error listing models:", e.message);
    }
}

listModels();
