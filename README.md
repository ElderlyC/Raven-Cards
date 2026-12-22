# Raven Cards - Translation and Flashcard Maker

### Try it out here!

https://elderlyc.github.io/Raven-Cards/

## Local development

Use Node.js 22.12 or newer. Install dependencies, then start the Vite development server:

```sh
npm install
npm start
```

For local definition lookup and image search, run the API proxy in a second
terminal:

```sh
npm run server
```

Translation uses the Google Cloud function. The definition and image requests
use the local proxy at `http://localhost:3002`, which forwards them to the
existing Cloud Function. Firebase deck import/export continues to use Firebase.
The Google Cloud function source is kept in `functions/google-translate`.

Run the app tests with `npm test` and create a production build with `npm run build`.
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

To Naver OpenAPI and Material UI for making this project possible, and all users for trying out my application!
