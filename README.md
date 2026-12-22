# Raven Cards - Translation and Flashcard Maker

### Try it out here!

https://elderlyc.github.io/Raven-Cards/

## Local development

Use Node.js 22.12 or newer. Install dependencies, then start the Vite development server:

```sh
npm install
npm start
```

The translation feature continues to use the existing Google Cloud service.
Definitions and image search use the same service. To run those routes locally,
install the function dependencies once:

```sh
npm ci --prefix functions/google-translate
```

Set the Korean dictionary key in the same terminal where you will run the local
function, then start it:

```powershell
$env:KRDICT_API_KEY="your-korean-dictionary-api-key"
npm run server
```

In another terminal, run `npm start`. The local function listens on
`http://localhost:3002`. Korean definitions use the Korean Basic Dictionary
API; Japanese definitions use Jisho (JMdict); English definitions use Free
Dictionary API; image search uses Wikimedia Commons. The existing Google
Translate POST route is preserved. Local Japanese definition lookups also use
Google Cloud Translation, so authenticate the local Google Cloud SDK with
`gcloud auth application-default login`; the deployed service uses its existing
Cloud Run service account.

All deployed routes belong in the existing `google-translate` service in the
`cloud-translate-518110` project. Keep the entry point as `translate` and set
`KRDICT_API_KEY` as a server-side environment variable on that service. No
second Google Cloud project or service is required. The deployed service
requires the existing service account to have permission to use Cloud
Translation.

- `KRDICT_API_KEY` from the Korean Basic Dictionary Open API

The Korean dictionary API key can be requested from the [Korean Basic Dictionary
Open API page](https://krdict.korean.go.kr/eng/openApi/openApiRegister). Jisho's
API is community-facing rather than an official service and may change or
rate-limit requests. Image search uses the [Wikimedia Commons
API](https://www.mediawiki.org/wiki/API:Imageinfo); its results include links to
file pages and license/credit details.

Run the app tests with `npm test`, the function tests with
`npm --prefix functions/google-translate test`, and create a production build
with `npm run build`.
Pushing to `main` automatically builds and deploys the app to GitHub Pages using
the workflow in `.github/workflows/deploy.yml`. In the repository settings,
select **Settings > Pages > Build and deployment > Source > GitHub Actions**.

## Introduction

Welcome to my Translation and Flashcard Application! This versatile tool is designed to streamline your language learning journey, offering both translation capabilities and a robust flashcard system to enhance your vocabulary retention.

## Features

### Translation

Easily translate text between Korean and English with the intuitive translation feature. Great for quick translation, or retain your words in the wordlist so you can make flashcards!

### Flashcards

Master new vocabulary and concepts with our customizable flashcard system. Create personalized flashcards with words, images, or definitions, and reinforce your learning through spaced repetition. With the flashcard feature, you can organize, review, and track your progress effortlessly.

## Visual Demonstration

Here is a gif showing how my app functions:

<img src="./src/Planning/Raven Cards.gif" width="786">

## The Programmer

Hi. I study programming by myself through online resources and am looking for a web development job. I have experience with React (TypeScript, JS, HTML, CSS), Git, Material UI and Firebase, and am studying Node.js and Express.js.

I am always striving to learn about the seemingly endless world of programming, and try to program every day.

## My Other Projects

My most recently completed project _**Meetup Mannaja**_ is something I use with my friends to organise gatherings.

You can try it out here: https://elderlyc.github.io/meetup-app

## Special Thanks

To Google Cloud Translate and Material UI for making this project possible, and all users for trying out my application!
