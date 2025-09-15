const applyCors = require("./_cors");
const pdfParse = require("pdf-parse");

function b64ToBuffer(base64) {
  // remove data URL prefix if present
  const clean = base64.replace(/^data:.*;base64,/, "");
  return Buffer.from(clean, "base64");
}

module.exports = async (req, res) => {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  try {
    const { text, fileBase64, filename } = await readJson(req);

    let extractedText = text?.trim() || "";
    if (!extractedText && fileBase64) {
      const pdfBuffer = b64ToBuffer(fileBase64);
      const data = await pdfParse(pdfBuffer);
      extractedText = (data.text || "").trim();
    }

    if (!extractedText) {
      return res.status(400).json({ error: "No text found. Provide 'text' or 'fileBase64'." });
    }

    // Keep it simple: cap to first ~50k chars for speed (good enough for v1)
    const MAX = 50000;
    if (extractedText.length > MAX) extractedText = extractedText.slice(0, MAX);

    const docId = "doc_" + Math.random().toString(36).slice(2);

    // Return a tiny preview (first 400 chars) so you can show “instant value”
    const preview = extractedText.slice(0, 400);

    return res.status(200).json({
      docId,
      text: extractedText,
      preview
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Extract failed", details: String(e) });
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
