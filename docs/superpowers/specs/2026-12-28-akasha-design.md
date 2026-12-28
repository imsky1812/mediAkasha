# Akasha: design

Working name "Akasha" (ākāśa, open space, the subtlest element). Easy to change.

## Intent
A deep meditation app that takes one person from a first sit to advanced practice, using what the old
texts teach, with calm music and traditional art. Everything in `docs/research/meditation-research.md`
should be reachable in the app. It should actually help, so honesty and safety are features.

## Asked for by the user
Traditional ("real vedic") design, striking visual elements, a calm music theme, an APK, all of the
research inside, and vawe for the animation.

## Goals
- Nine levels (0 to 8), each with its own view of a statue.
- Guided sessions with voice, captions, breath pacing, visuals and music. Works offline, no account.
- The voice is recorded ahead of time by `tools/voice.py` with Kokoro (Apache 2.0, voice `af_heart`), at about 11 letters a second. It plays on the music's clock, so pausing stops both together. The phone's own voice is only a fallback.
- English and Hindi. `www/js/hi.js` holds the Hindi, keyed by the English; `www/js/lang.js` puts it on the screen and into the sessions, so the pauses follow the Hindi recordings. `tools/voice_hi.py` records them with Chatterbox (Resemble AI, MIT) in the voice of the English teacher, and checks that no word was skipped. The language is asked on the first screen and can be changed under You, Settings. The research report is English only.
- Chakras, hand mudras, sources, the floating and out-of-body chapters, and the full research to read.
- A journal of sessions, and a weekly check of sleep, mood, feeling unreal and coping.

## Sessions
- `plan()` in `www/js/session.js` lays out a session. It keeps a steady pace of guidance for the level by adding lines from `www/js/script.js`: some belong to one step, some are shared. A seed picks them, so two sessions differ, and one that is resumed stays the same.
- Breath sessions can be followed with closed eyes: each breath has a soft rising or falling sound, and short words ("In", "Out") that never overlap the guidance. Light only is a choice.
- Rest sessions can end without waking anyone: no bell, no "open your eyes", music fading over 45 seconds. This is the default for people who came for sleep, and at night.
- About a minute into a session with closed eyes the screen goes dark. One tap lights it.

## Finding your way
Set-up is three questions (what you want, health, experience), then one page that explains the five tabs.
- **Today**: one session, chosen from what the person wants and their level. **Sessions**: every session by need, or by level.
- **Music**, **Learn** (beginner answers first) and **You** (level, journal, settings, help).
- Each session has a one-line description in plain words (`www/js/guide.js`), and shows when it opens if it is closed.
- Levels 0 to 2 are open to try from the start. After dissociation, trauma or hard weekly checks, sessions open strictly by level.
- The next level opens after practice on enough different days (1, 3, 4, 6, 6, 8, 10), and its two questions. Health questions come again before levels 3, 5, 6 and 7.
- The first Back in a session only pauses it.

## On the phone
- Pause and Stop on the lock screen, in the notification and on headphones (`SoundService.java`). A paused session keeps its controls for ten minutes and lets the phone sleep.
- A session is in the journal the moment it ends, and progress is noted every 15 seconds, so closing the app loses nothing.
- The journal can be saved to a file and brought back (`www/js/backup.js`). A file is checked field by field before it replaces anything.
- A daily reminder, off until asked for (`Reminder.java`). It skips days already practised and stops while a crisis answer is on.

## Non-goals and anti-goals
- No promise of physical levitation, powers, awakening or cures.
- No streaks, points or paid gates. No teaching of level 8 techniques.
- No data leaves the phone. The app has no internet permission.

## Approaches
1. **Web app inside a small native Android shell (chosen).** Canvas, SVG and Web Audio suit generated
   art and music, vawe's motion code runs as it is, and screens can be tested in a browser.
2. React Native / Expo: more native feel, but weaker for generated music and a much heavier build.
3. Native Kotlin: best background audio, but every scene and vawe's code would need rewriting.

## Look
- **A lotus of light behind the statue** (1.7.0). Five rings of petals open on the breath in and fold on the breath out,
  on the same number that drives the light and the words. `www/js/aura.js` draws it with WebGL. It is a trace behind pages
  to read, nearly dark for sleep, off for the gazing point, still when the phone asks for less movement, and absent on a
  phone that cannot draw it.
- **Two real bronzes, cut out of their backdrops**, photographed by the Cleveland Museum of Art (CC0): a seated Jain
  Tirthankara (Rajasthan, 900s to 1000s) and Shiva Nataraja (Tamil Nadu, Chola, 1000s).
- **Twenty-five more museum pictures** (`www/js/pics.js`), each tied to the page it is on: five mudras, the seven
  chakras, the instruments and ragas, the old texts, and some sessions. Statues are cut onto black, paintings stay whole.
  Captions say when a pairing is in the source text and when it is only a popular link. Tap a picture for its details.
- **Light is the interface.** One soft lamp moves over the statue: it brightens with the breath, climbs
  the body in the scan, and rests on each chakra. Each level has its own view of a statue.
- Text in conch white, one warm accent, one main button. **Type:** Tiro Devanagari Sanskrit and Mukta.
- Nothing is drawn by hand or by code, above all no hands. Mudras without a correct photo are text only.
- Honest labels: the seated figure is Jain; chakras and most mudras are Tantric and Hatha, not Vedic.

## Sound
All generated on the phone: tanpura, bansuri, singing bowl, temple bell, Om drone, river, rain. Ragas
follow their traditional hours. Nothing is sampled, so there are no music licences to clear.

## Motion
vawe's `springs.js` and `curves.js` (Apache 2.0). Every scene is a pure function of time, driven by the
audio clock. Reduced-motion settings are respected. No flicker anywhere (epilepsy).

Nothing cuts. The statue's position, light and colour chase their targets on critically damped springs that keep
their speed when interrupted (`chase` in `www/js/light.js`). An old screen fades out before the next one fades in.

## Safety
Health check before the first session, stored on the phone. It locks practices as research section 7.4
sets out. Breath warning before breath work. Readiness questions open a level. After a hard weekly check, or
feeling spacey or shaken on two of the last three days, only gentle sessions are open until a better check
(`care` in `www/js/rules.js`). Every session ends with a return. A stop button is always visible.

## Builder's calls
- Early opening: someone with existing practice may open a level before its suggested weeks. Health
  locks still apply.
- The nine-level order is this app's own idea, and the app says so.

## Before giving it to other people
A clinician and a senior teacher should review the screening and scripts. Timings are untested.
