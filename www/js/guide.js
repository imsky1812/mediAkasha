// The app in plain words: what each session does, which need it answers, and how everything works.
export const GIST = {
  seat: 'Find a comfortable way to sit, and settle.', ground: 'Come back to the room when you feel shaken or spacey.',
  breath: 'Watch your breath come and go, without changing it.', count: 'Count your breaths from one to ten to quiet a busy mind.', maitri: 'Wish yourself and others well, one person at a time.',
  scan: 'Move your attention through the body, from toes to crown.', nidra: 'Lie down and be guided into very deep rest.', shavasana: 'Lie flat, let go of all effort, and rest.',
  slow: 'Follow the sound or the light, and slow your breath down.', nadi: 'Breathe through one nostril, then the other.', bhramari: 'Hum softly like a bee, then listen to the quiet.', ujjayi: 'Breathe with a soft ocean sound in your throat.', sitali: 'Sip cool air over your tongue.', legs: 'Rest with your legs up against a wall.',
  soham: 'Hear a quiet mantra inside each breath.', om: 'Chant Om aloud, then softer, then in silence.', trataka: 'Gaze at one still point, then close your eyes.', shambhavi: 'Keep your eyes open while your attention rests inside.',
  nada: 'Listen for the faint sound inside the silence.', elements: 'Picture earth, water, fire, air and space inside you.', chakras: 'Picture seven lotuses along your spine, then come back down.', sanctuary: 'Be guided to an island of jewels in your heart.', root: 'Gently lift and release the base of the body.', cave: 'Close your ears and eyes to hear the sound inside.',
  joy: 'Find one pleasant feeling and let it spread.', float: 'Feel your body as if nothing is holding it up.', empty: 'Sense open space inside the outline of your skin.', clearsky: 'Let your mind become as wide as the sky.',
  threshold: 'Stay aware at the edge of falling asleep.', dream: 'Before sleep, set the wish to wake up inside a dream.', beyond: 'Imagine rising above your body, then come safely back.', mirror: 'See yourself as a reflection in still water.',
};

export const NEEDS = [
  { id: 'calm', name: 'Calm down', goal: 'Feel calmer', sub: 'For stress, worry or a racing mind', crop: 'bust', has: ['breath', 'ground', 'maitri', 'seat', 'slow', 'nadi', 'bhramari', 'ujjayi', 'sitali', 'legs'] },
  { id: 'sleep', name: 'Rest and sleep', goal: 'Rest and sleep better', sub: 'Lie down and let go', crop: 'face', has: ['nidra', 'shavasana', 'scan', 'legs'], music: true },
  { id: 'focus', name: 'Focus', goal: 'Focus better', sub: 'Train your attention to stay', crop: 'hands', has: ['count', 'breath', 'soham', 'om', 'trataka', 'shambhavi'] },
  { id: 'light', name: 'Feel light and floating', goal: 'Feel light, as if floating', sub: 'From deep rest to weightless', crop: 'foot', has: ['nidra', 'scan', 'float', 'joy', 'empty', 'clearsky'], read: 'floating' },
  { id: 'inner', name: 'Chakras and inner sound', goal: 'Explore chakras and inner sound', sub: 'Lotuses, elements and the sound within', crop: 'heart', has: ['chakras', 'elements', 'nada', 'sanctuary', 'root', 'cave'], read: 'chakras' },
  { id: 'beyond', name: 'Dreams and beyond the body', goal: 'Explore dreams and leaving the body', sub: 'Lucid dreams and the edge of sleep', crop: 'ring', has: ['dream', 'threshold', 'beyond', 'mirror'], read: 'leaving' },
];

export const START = [
  { id: 'first', name: 'New to meditation?', sa: 'आरम्भ', lead: 'Six short answers before you start.', parts: [
    ['What do I do?', 'Sit or lie down comfortably, press Begin and listen. The voice tells you each step, so there is nothing to learn first.'],
    ['My mind will not stop', 'Nobody’s does. When you notice that you have wandered, come back. That moment of noticing is the practice.'],
    ['How long, and when?', 'Five minutes a day is a good start. Choose a time you can keep, such as after waking or before bed.'],
    ['What should I feel?', 'Often a little calmer, and some days nothing at all. Warmth, heaviness or lightness may come and go. Let them.'],
    ['Do I have to believe in anything?', 'No. Try a session and see what it does for you.'],
    ['When should I stop?', 'Stop if you feel panic, chest pain, faint or unreal. Open your eyes, move, and look around the room.']], go: 'seat' },
  { id: 'words', name: 'Words you will meet', sa: 'शब्द', lead: 'The old words, in plain English.', parts: [
    ['Akasha', 'Space, or open sky.'], ['Mantra', 'A sound or word you repeat to steady the mind.'], ['Chakra', 'A wheel or lotus pictured in the body, as a place to rest attention.'], ['Mudra', 'A hand gesture.'], ['Yoga nidra', 'Yogic sleep: deep rest while you stay a little awake.'], ['Raga', 'A set of notes with its own mood, often played at one time of day.'], ['Tanpura', 'The long-necked string instrument that hums under Indian music.'], ['Bansuri', 'A bamboo flute.']] },
];

export const TOUR = [
  ['home', 'Today', 'One session is ready for you. Press Begin and follow the voice.'],
  ['sessions', 'Sessions', 'All sessions, sorted by what you need: calm, sleep, focus and more.'],
  ['sound', 'Music', 'Calm music on its own, for rest, work or sleep.'],
  ['library', 'Learn', 'Beginner answers, chakras, mudras and the old texts.'],
  ['you', 'You', 'Your level, your journal and your settings.'],
];
