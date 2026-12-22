const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildEnglishDefinition,
  buildJapaneseDefinition,
  buildKoreanDefinition,
  getQueryWord,
  mapCommonsImageResults,
} = require("./index");

test("builds a Korean dictionary definition with translated meaning", () => {
  const definition = buildKoreanDefinition(
    "<channel><item><word>사과</word><pronunciation>사과</pronunciation><pos>명사</pos><sense><definition>과일의 하나</definition><translation><trans_lang>영어</trans_lang><trans_dfn>apple</trans_dfn></translation></sense></item></channel>",
    "<channel><item><example>사과를 먹었다.</example></item></channel>",
    "en",
  );

  assert.equal(definition.meaning, "apple");
  assert.equal(definition.examples[0].text, "사과를 먹었다.");
  assert.equal(definition.object.items[0].entry, "사과");

  const koreanDefinition = buildKoreanDefinition(
    "<channel><item><word>사과</word><pronunciation>사과</pronunciation><pos>명사</pos><sense><definition>과일의 하나</definition><translation><trans_lang>영어</trans_lang><trans_dfn>apple</trans_dfn></translation></sense></item></channel>",
    "<channel><item><example>사과를 먹었다.</example></item></channel>",
    "ko",
  );
  assert.equal(koreanDefinition.meaning, "과일의 하나");
});

test("builds Japanese definitions in the shape used by the app", () => {
  const definition = buildJapaneseDefinition({
    slug: "猫",
    japanese: [{ word: "猫", reading: "ねこ" }],
    senses: [
      {
        english_definitions: ["cat"],
        parts_of_speech: ["Noun"],
        sentences: [{ japanese: "猫です。", english: "It is a cat." }],
      },
    ],
  });

  assert.equal(definition.meaning, "cat");
  assert.equal(
    definition.object.items[0].pos[0].meanings[1].meaning,
    "cat",
  );
  assert.equal(definition.examples[0].translatedText, "It is a cat.");
});

test("maps English definitions and examples", () => {
  const definition = buildEnglishDefinition({
    word: "bright",
    meanings: [
      {
        partOfSpeech: "adjective",
        definitions: [{ definition: "Giving out or reflecting light.", example: "a bright lamp" }],
      },
    ],
    sourceUrls: ["https://example.test/bright"],
  });

  assert.equal(definition.meaning, "Giving out or reflecting light.");
  assert.equal(definition.examples[0].text, "a bright lamp");
  assert.equal(definition.sourceUrl, "https://example.test/bright");
});

test("maps Commons image metadata in search order", () => {
  const results = mapCommonsImageResults([
    {
      index: 2,
      title: "File:second.jpg",
      imageinfo: [
        {
          url: "https://example.test/second.jpg",
          thumburl: "https://example.test/second-thumb.jpg",
          descriptionurl: "https://commons.test/second",
          extmetadata: {
            Artist: { value: "Artist Two" },
            LicenseShortName: { value: "CC BY-SA 4.0" },
            LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" },
          },
        },
      ],
    },
    {
      index: 1,
      title: "File:first.jpg",
      imageinfo: [
        {
          url: "https://example.test/first.jpg",
          thumburl: "https://example.test/first-thumb.jpg",
        },
      ],
    },
  ]);

  assert.equal(results[0].title, "first.jpg");
  assert.equal(results[1].attribution, "Artist Two · CC BY-SA 4.0");
  assert.equal(results[1].sourceUrl, "https://commons.test/second");
});

test("accepts either local or deployed definition query parameter", () => {
  assert.equal(getQueryWord({ text: " test " }), "test");
  assert.equal(getQueryWord({ word: "test" }), "test");
});
