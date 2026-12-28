# Akasha

A meditation app for Android and iPhone, in English and Hindi. Works offline; the app has no internet permission.

- `npm test` checks the levels, health rules, sessions and light.
- `npm run test:app` walks through the whole app in a hidden Edge or Chrome.
- `npm run build` makes `dist/akasha-<version>.apk` (needs the Android SDK and a JDK 17 or newer).
- `.voice/env/Scripts/python tools/voice.py` records the spoken lines again after you change their words in `www/js/data.js` or `www/js/script.js`. Only new lines are recorded.
- Hindi lives in `www/js/hi.js`: what is said, and what is on the screen. After changing a spoken line there, run `tools/voice_hi.py words` and then `tools/voice_hi.py sound` with `.voice/hindi/env/Scripts/python`.
- The iPhone app is in `ios/` and is built on GitHub; `docs/iphone.md` says how it gets onto a phone.
- `node tools/serve.mjs` opens the same app in a browser at http://127.0.0.1:5188.

Raise `version` in `package.json` before building an update.

**Back up `android/signing/`.** It is kept out of git. Without that key, an update will not install over
the old app, and removing the old app deletes the journal.

## Before you rely on it

This is a personal project. No doctor and no senior meditation teacher has reviewed the health questions or the
scripts yet, and no fluent reader has checked the Hindi. It is not medical care, and it promises no powers and no cures.

## What it is made from

The two bronzes are photographs by the Cleveland Museum of Art (CC0): objects 1930.331 and 2001.88. The other 25 pictures are
public domain, from the same museum and The Metropolitan Museum of Art; `www/js/pics.js` lists each one with its object
number, and `tools/pictures.py` made the versions in the app from the originals. The voices are
recorded ahead of time: Kokoro (Apache 2.0) in English, Chatterbox by Resemble AI (MIT) in Hindi. The motion helpers come from vawe (Apache 2.0). The music is made on
the phone while it plays. The research behind the app is in `docs/research/`.
