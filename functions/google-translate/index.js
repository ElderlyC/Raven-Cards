const functions = require("@google-cloud/functions-framework");
const { TranslationServiceClient } = require("@google-cloud/translate").v3;
const { XMLParser } = require("fast-xml-parser");

const client = new TranslationServiceClient();
const projectId = "cloud-translate-518110";
const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://elderlyc.github.io",
]);
const koreanDictionaryUrl = "https://krdict.korean.go.kr/api/search";
const japaneseDictionaryUrl = "https://jisho.org/api/v1/search/words";
const englishDictionaryUrl = "https://api.dictionaryapi.dev/api/v2/entries/en/";
const commonsApiUrl = "https://commons.wikimedia.org/w/api.php";
const xmlParser = new XMLParser({ parseTagValue: false, trimValues: true });

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asArray = (value) =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value];

const textOf = (value) => {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map(textOf).filter(Boolean).join(" ");
  }
  if (value && typeof value === "object") {
    if (value["#text"] !== undefined) return textOf(value["#text"]);
    return Object.values(value).map(textOf).filter(Boolean).join(" ");
  }
  return "";
};

const getQueryWord = (query) => {
  const value = typeof query.word === "string" ? query.word : query.text;
  return typeof value === "string" ? value.trim() : "";
};

const parseKoreanXml = (xml) => {
  const parsed = xmlParser.parse(xml);
  const apiError = parsed.error;
  if (apiError && typeof apiError === "object") {
    const errorCode = textOf(apiError.error_code);
    throw new ApiError(
      errorCode === "020" || errorCode === "021" ? 500 : 502,
      `Korean dictionary error ${errorCode}: ${textOf(apiError.message)}`,
    );
  }
  return parsed.channel || {};
};

const buildKoreanDefinition = (wordXml, examplesXml, targetLanguage) => {
  const channel = parseKoreanXml(wordXml);
  const entry = asArray(channel.item)[0];
  if (!entry) return null;

  const senses = asArray(entry.sense);
  const meanings = senses
    .map((sense) => {
      if (targetLanguage === "ko") return textOf(sense.definition);

      const targetLabel = targetLanguage === "ja" ? "일본어" : "영어";
      const translations = asArray(sense.translation);
      const translated = translations.find(
        (translation) => textOf(translation.trans_lang) === targetLabel,
      );
      return textOf(translated?.trans_dfn) || textOf(sense.definition);
    })
    .filter(Boolean);
  const meaning = meanings.join("; ");
  const examplesChannel = parseKoreanXml(examplesXml);
  const examples = asArray(examplesChannel.item)
    .map((item) => textOf(item.example))
    .filter(Boolean)
    .slice(0, 3)
    .map((text) => ({ text, translatedText: "" }));
  const entryWord = textOf(entry.word);
  const pronunciation = textOf(entry.pronunciation);

  return {
    meaning,
    examples,
    hanjaEntry: "",
    word: entryWord,
    pronunciation,
    partOfSpeech: textOf(entry.pos),
    wordGrade: textOf(entry.word_grade),
    sourceUrl: textOf(entry.link),
    object: {
      items: [
        {
          entry: entryWord,
          subEntry: pronunciation,
          pos: [{ meanings: meanings.map((value) => ({ meaning: value, examples })) }],
        },
      ],
      examples: [],
    },
    attribution: "Korean Basic Dictionary, National Institute of Korean Language",
  };
};

const buildJapaneseDefinition = (entry) => {
  const senses = asArray(entry.senses);
  const englishMeanings = senses.flatMap((sense) =>
    asArray(sense.english_definitions).map(textOf).filter(Boolean),
  );
  const japaneseEntry = asArray(entry.japanese)[0] || {};
  const headword = textOf(japaneseEntry.word) || textOf(entry.slug);
  const reading = textOf(japaneseEntry.reading);
  const examples = senses
    .flatMap((sense) => asArray(sense.sentences))
    .filter((example) => example.japanese && example.english)
    .slice(0, 3)
    .map((example) => ({
      text: textOf(example.japanese),
      translatedText: textOf(example.english),
    }));
  const meaning = englishMeanings.join("; ");

  return {
    meaning,
    examples,
    hanjaEntry: "",
    word: headword,
    reading,
    partOfSpeech: [
      ...new Set(senses.flatMap((sense) => asArray(sense.parts_of_speech))),
    ],
    jlpt: asArray(entry.jlpt),
    tags: asArray(entry.tags),
    sourceUrl: `https://jisho.org/search/${encodeURIComponent(headword)}`,
    object: {
      items: [
        {
          entry: headword,
          subEntry: reading,
          pos: [{ meanings: [{ meaning: "" }, { meaning, examples }] }],
        },
      ],
      examples,
      jlpt: asArray(entry.jlpt),
      tags: asArray(entry.tags),
      attribution: "Jisho.org; JMdict",
    },
    attribution: "Jisho.org; JMdict",
  };
};

const buildEnglishDefinition = (entry) => {
  const meanings = asArray(entry.meanings);
  const definitions = meanings.flatMap((meaning) =>
    asArray(meaning.definitions)
      .map((definition) => textOf(definition.definition))
      .filter(Boolean),
  );
  const examples = meanings
    .flatMap((meaning) => asArray(meaning.definitions))
    .map((definition) => textOf(definition.example))
    .filter(Boolean)
    .slice(0, 3)
    .map((text) => ({ text, translatedText: "" }));

  return {
    meaning: definitions.join("; "),
    examples,
    hanjaEntry: "",
    word: textOf(entry.word),
    partOfSpeech: meanings.map((meaning) => textOf(meaning.partOfSpeech)),
    sourceUrl: asArray(entry.sourceUrls)[0],
    object: { items: [], examples: [] },
    attribution: "Free Dictionary API",
  };
};

const requireEnv = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new ApiError(500, `Missing required function setting: ${name}`);
  }
  return value;
};

const readJsonResponse = async (response, serviceName) => {
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    console.error(`${serviceName} request failed with status ${response.status}`);
    throw new ApiError(502, `${serviceName} request failed.`);
  }
  return body;
};

const translateText = async (source, target, text) => {
  const [result] = await client.translateText({
    parent: `projects/${projectId}/locations/global`,
    contents: [text],
    mimeType: "text/plain",
    sourceLanguageCode: source,
    targetLanguageCode: target,
  });
  const translation = result.translations?.[0]?.translatedText;
  if (!translation) {
    throw new ApiError(502, "Google returned no translated text.");
  }
  return translation;
};

const fetchKoreanDictionaryPart = async (part, params) => {
  const startedAt = Date.now();
  try {
    const response = await fetch(`${koreanDictionaryUrl}?${params}`, {
      signal: AbortSignal.timeout(30000),
    });
    console.info(
      `Korean dictionary ${part} request completed with status ${response.status} in ${Date.now() - startedAt}ms`,
    );
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const cause = error instanceof Error ? error.cause : undefined;
    const causeCode =
      cause && typeof cause === "object" && "code" in cause
        ? ` (${String(cause.code)})`
        : "";
    const causeMessage =
      cause instanceof Error
        ? `${cause.name}${causeCode}: ${cause.message}`
        : "none";
    console.error(
      `Korean dictionary ${part} request failed after ${Date.now() - startedAt}ms: ${message}; cause: ${causeMessage}`,
    );
    throw error;
  }
};

const getKoreanDefinition = async (word, targetLanguage) => {
  const baseParams = {
    key: requireEnv("KRDICT_API_KEY"),
    q: word,
    num: "10",
    method: "exact",
  };
  if (targetLanguage === "en" || targetLanguage === "ja") {
    baseParams.translated = "y";
    baseParams.trans_lang = targetLanguage === "ja" ? "2" : "1";
  }

  const wordParams = new URLSearchParams({ ...baseParams, part: "word" });
  const examplesParams = new URLSearchParams({ ...baseParams, part: "exam" });
  const [wordResponse, examplesResponse] = await Promise.all([
    fetchKoreanDictionaryPart("word", wordParams),
    fetchKoreanDictionaryPart("exam", examplesParams),
  ]);
  if (!wordResponse.ok || !examplesResponse.ok) {
    throw new ApiError(502, "Korean dictionary request failed.");
  }
  const [wordXml, examplesXml] = await Promise.all([
    wordResponse.text(),
    examplesResponse.text(),
  ]);
  return buildKoreanDefinition(wordXml, examplesXml, targetLanguage);
};

const getJapaneseDefinition = async (word, targetLanguage) => {
  const params = new URLSearchParams({ keyword: word });
  const response = await fetch(`${japaneseDictionaryUrl}?${params}`, {
    headers: {
      "User-Agent":
        "RavenCards/1.0 (https://elderlyc.github.io/Raven-Cards/)",
    },
    signal: AbortSignal.timeout(10000),
  });
  const data = await readJsonResponse(response, "Jisho");
  const entry =
    asArray(data?.data).find((item) => item.is_common) || data?.data?.[0];
  if (!entry) return null;

  const definition = buildJapaneseDefinition(entry);
  if (!definition.meaning) return null;
  if (targetLanguage !== "en") {
    const translatedMeaning = await translateText(
      "en",
      targetLanguage,
      definition.meaning,
    );
    definition.meaning = translatedMeaning;
    definition.object.items[0].pos[0].meanings[1].meaning = translatedMeaning;
  }
  return definition;
};

const getEnglishDefinition = async (word) => {
  const response = await fetch(
    `${englishDictionaryUrl}${encodeURIComponent(word)}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (response.status === 404) {
    throw new ApiError(404, "No English dictionary entry found.");
  }
  const data = await readJsonResponse(response, "English Dictionary");
  const entry = asArray(data)[0];
  if (!entry) return null;
  const definition = buildEnglishDefinition(entry);
  return definition.meaning ? definition : null;
};

const getDefinition = async (word, targetLanguage) => {
  if (/[\uac00-\ud7af]/u.test(word)) {
    const definition = await getKoreanDefinition(word, targetLanguage);
    if (!definition) {
      throw new ApiError(404, "No Korean dictionary entry found.");
    }
    return definition;
  }

  if (/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/u.test(word)) {
    const definition = await getJapaneseDefinition(word, targetLanguage);
    if (!definition) {
      throw new ApiError(404, "No Japanese dictionary entry found.");
    }
    return definition;
  }

  const definition = await getEnglishDefinition(word);
  if (!definition) {
    throw new ApiError(404, "No English dictionary entry found.");
  }
  return definition;
};

const mapCommonsImageResults = (pages) =>
  pages
    .sort((left, right) => left.index - right.index)
    .flatMap((page) => {
      const image = page.imageinfo?.[0];
      if (!image?.url || !image?.thumburl) return [];

      const metadata = image.extmetadata || {};
      const artist = textOf(
        metadata.Artist?.value || metadata.Credit?.value || "",
      )
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const license = textOf(metadata.LicenseShortName?.value);
      return [
        {
          title: page.title.replace(/^File:/, ""),
          link: image.url,
          thumbnail: image.thumburl,
          sourceUrl: image.descriptionurl,
          attribution: [artist, license].filter(Boolean).join(" · "),
          licenseUrl: textOf(metadata.LicenseUrl?.value),
        },
      ];
    });

const searchImages = async (word) => {
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: word.replace(/\+/g, " "),
    gsrnamespace: "6",
    gsrlimit: "10",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiextmetadatafilter: "Artist|Credit|LicenseShortName|LicenseUrl",
    iiurlwidth: "300",
    format: "json",
  });
  const response = await fetch(`${commonsApiUrl}?${params}`, {
    headers: {
      "User-Agent":
        "RavenCards/1.0 (https://elderlyc.github.io/Raven-Cards/)",
    },
    signal: AbortSignal.timeout(10000),
  });
  const data = await readJsonResponse(response, "Wikimedia Commons");
  return mapCommonsImageResults(Object.values(data?.query?.pages || {}));
};

const handleRequest = async (req, res) => {
  const origin = req.get("origin");
  if (origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({ error: "Origin not allowed." });
  }

  res.set("Access-Control-Allow-Origin", origin || "*");
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).send("");
  }

  try {
    if (req.method === "POST") {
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
        return res.json({
          translation: await translateText(source, target, text),
        });
      } catch (error) {
        console.error("Translation failed:", error);
        return res
          .status(502)
          .json({ error: "Translation request failed." });
      }
    }

    if (req.method !== "GET") {
      res.set("Allow", "GET, POST, OPTIONS");
      return res.status(405).json({ error: "Method not allowed." });
    }

    const word = getQueryWord(req.query);
    if (!word || word.length > 100) {
      return res.status(400).json({
        error: "A word between 1 and 100 characters is required.",
      });
    }

    if (typeof req.query.to === "string") {
      const targetLanguage = req.query.to;
      if (!["en", "ko", "ja"].includes(targetLanguage)) {
        return res.status(400).json({ error: "Unsupported target language." });
      }
      return res.json(await getDefinition(word, targetLanguage));
    }

    return res.json(await searchImages(word));
  } catch (error) {
    console.error(
      "Translation/dictionary/image request failed:",
      error instanceof Error ? error.message : "Unknown error",
    );
    const status = error instanceof ApiError ? error.status : 502;
    const message =
      error instanceof ApiError ? error.message : "Upstream service is unavailable.";
    return res.status(status).json({ error: message });
  }
};

functions.http("translate", handleRequest);

module.exports = {
  buildEnglishDefinition,
  buildJapaneseDefinition,
  buildKoreanDefinition,
  getQueryWord,
  handleRequest,
  mapCommonsImageResults,
};
