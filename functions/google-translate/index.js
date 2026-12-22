const functions = require("@google-cloud/functions-framework");
const { TranslationServiceClient } = require("@google-cloud/translate").v3;

const client = new TranslationServiceClient();
const projectId = "cloud-translate-518110";
const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://elderlyc.github.io",
];

functions.http("translate", async (req, res) => {
  const origin = req.get("origin");

  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ error: "Origin not allowed." });
  }

  res.set("Access-Control-Allow-Origin", origin || "*");
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST." });
  }

  const { source, target, text } = req.body || {};

  if (
    typeof source !== "string" ||
    typeof target !== "string" ||
    typeof text !== "string" ||
    !text.trim()
  ) {
    return res.status(400).json({
      error: "source, target, and non-empty text are required.",
    });
  }

  if (text.length > 5000) {
    return res
      .status(400)
      .json({ error: "Text must be 5,000 characters or fewer." });
  }

  try {
    const [result] = await client.translateText({
      parent: `projects/${projectId}/locations/global`,
      contents: [text],
      mimeType: "text/plain",
      sourceLanguageCode: source,
      targetLanguageCode: target,
    });

    const translation = result.translations?.[0]?.translatedText;
    if (!translation) {
      return res.status(502).json({ error: "Google returned no translation." });
    }

    return res.json({ translation });
  } catch (error) {
    console.error("Translation failed:", error);
    return res.status(502).json({ error: "Translation request failed." });
  }
});
