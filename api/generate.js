const applyCors = require("./_cors");
const OpenAI = require("openai");

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

module.exports = async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  try {
    const { docId, text, subject = "General", difficulty = "Medium" } = await readJson(req);
    if (!docId || !text) return res.status(400).json({ error: "docId and text are required" });

    // Trim text to keep token costs sane in v1
    const MAX = 12000; // characters
    const input = text.length > MAX ? text.slice(0, MAX) : text;

    const prompt = `You are an expert study designer.
Source subject: ${subject}. Difficulty: ${difficulty}.
Create JSON ONLY with:
{
  "topics": [{"name": string, "overview": string}],
  "flashcards": [{"q": string, "a": string, "topic": string}],
  "mcqs": [{"q": string, "choices": [string], "correctIndex": number, "rationale": string, "topic": string}],
  "cram": [{"topic": string, "summary": string}],
  "explanations": [{"topic": string, "oneMinute": string}]
}
Rules:
- Use ONLY info supported by the source.
- Prefer active recall flashcards (include compare/contrast & process cards).
- MCQs: 1 easy, 2 medium, 1 hard per major topic (v1 can be fewer).
- Keep answers short and precise.
- If unsure, say "Not enough info in source".
SOURCE START
${input}
SOURCE END`;

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini", // cost-effective, adjust if you prefer
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Return valid JSON only." },
        { role: "user", content: prompt }
      ],
      temperature: 0.2
    });

    const raw = completion.choices[0].message.content || "{}";
    const kit = JSON.parse(raw);

    return res.status(200).json({
      docId,
      kit
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Generate failed", details: String(e) });
  }
};

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}
