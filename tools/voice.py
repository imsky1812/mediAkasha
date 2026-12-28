"""Records every spoken line of the app with the Kokoro voice (Apache 2.0), on this computer.
Run after changing any line in www/js/data.js or www/js/script.js:  .voice/env/Scripts/python tools/voice.py
Only new or changed lines are recorded. Needs ffmpeg, and the model files in .voice/model."""
import json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np

VOICE, CALM, RATE, OUT = 'af_heart', 11.0, 24000, 'www/voice'   # CALM: letters a second while speaking. Ordinary talk is about 15.
SAY = {'Lam': 'Lum', 'Vam': 'Vum', 'Ram': 'Rum', 'Yam': 'Yum', 'Ham': 'Hum', 'Om': 'Ohm'}   # seed sounds, spelled as they are said
LINES = """import('./www/js/data.js').then(async (d) => { const { voiceId } = await import('./www/js/session.js'), s = await import('./www/js/script.js');
const t = [...new Set([...d.PRACTICES.flatMap((p) => [...p.intro, ...p.mid]), ...s.OPENINGS, ...s.RETURNS.flat(), ...s.SLEEP_RETURNS.flat(), ...Object.values(s.BREATH_WORDS), ...Object.values(s.POOLS).flat(), ...Object.values(s.MORE).flat(2)])]; console.log(JSON.stringify(t.map((x) => [voiceId(x), x]))) })"""
HINDI = """import('./www/js/hi.js').then(async ({ SAID }) => { const { voiceId } = await import('./www/js/session.js'); console.log(JSON.stringify([...new Set(Object.values(SAID))].map((x) => [voiceId(x), x]))) })"""
engine = None


def pace(a):
    """Give every pause between phrases room to breathe, and trim the ends."""
    n = RATE // 100; e = np.abs(a[:len(a) // n * n]).reshape(-1, n).max(1); loud = np.flatnonzero(e > 0.012)
    out, last = [], max(0, loud[0] - 4)
    for i, j in zip(loud[:-1], loud[1:]):
        gap = (j - i) * 10
        if gap >= 180:                                    # a comma or a full stop, not a consonant
            out += [a[last * n:(i + 1) * n + (gap * n // 20)], np.zeros(int(RATE * min(1.0, gap / 1000 * 1.2)), a.dtype)]; last = i + 1 + gap // 20
    out.append(a[last * n:min(len(a), (loud[-1] + 14) * n)]); a = np.concatenate(out)
    f = min(RATE // 12, len(a)); a[-f:] = a[-f:] * np.linspace(1, 0, f); a[:120] = a[:120] * np.linspace(0, 1, 120)
    return a


def pace_of(a, text):
    n = RATE // 100; e = np.abs(a[:len(a) // n * n]).reshape(-1, n).max(1)
    return len(re.sub(r'\W', '', text)) / max(0.1, (e > 0.012).sum() / 100)


def record(job):
    global engine
    if engine is None:
        import onnxruntime as ort; from kokoro_onnx import Kokoro
        o = ort.SessionOptions(); o.intra_op_num_threads = max(1, (os.cpu_count() or 4) // 5)
        engine = Kokoro.from_session(ort.InferenceSession('.voice/model/kokoro-v1.0.onnx', o, providers=['CPUExecutionProvider']), '.voice/model/voices-v1.0.bin')
    key, text = job; say = re.sub(r'\b(' + '|'.join(SAY) + r')\b', lambda m: SAY[m[0]], text).replace('’', "'")
    a, rate = engine.create(say, voice=VOICE, speed=0.8, lang='en-us'); assert rate == RATE
    speed = 0.8 * CALM / pace_of(np.asarray(a).ravel(), text)       # the voice hurries some lines, so each gets its own speed
    if speed < 0.78: a, _ = engine.create(say, voice=VOICE, speed=max(0.6, speed), lang='en-us')
    return key, save(key, pace(np.asarray(a, np.float64).ravel()))


def save(key, a):
    """The same loudness for every line, soft edges, and into the app. Returns its length in seconds."""
    e = a[np.abs(a) > 0.01]; a = a * min(0.1 / np.sqrt(np.mean(e ** 2)), 0.85 / np.abs(a).max()); f = min(RATE // 12, len(a)); a[-f:] *= np.linspace(1, 0, f); a[:120] *= np.linspace(0, 1, 120)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', 'highpass=f=70', '-c:a', 'libopus', '-b:a', '28k', '-application', 'audio', '-map_metadata', '-1', f'{OUT}/{key}.tmp.ogg'], input=a.astype('<f4').tobytes(), check=True)
    os.replace(f'{OUT}/{key}.tmp.ogg', f'{OUT}/{key}.ogg'); return round(len(a) / RATE, 2)


def lines(code): return json.loads(subprocess.run(['node', '-e', code], capture_output=True, text=True, encoding='utf8', check=True).stdout)


def table():
    """The app's list of how long each line lasts, in both languages, and nothing left over in the folder."""
    known = json.load(open('.voice/times.json')); keys = [j[0] for j in lines(LINES) + lines(HINDI)]; missing = [k for k in keys if k not in known or not os.path.exists(f'{OUT}/{k}.ogg')]
    for f in os.listdir(OUT):
        if f.split('.')[0] not in set(keys): os.remove(f'{OUT}/{f}')
    with open('www/js/voice.js', 'w', encoding='utf8', newline='\n') as f: f.write('// Made by tools/voice.py and tools/voice_hi.py: how long each recorded line lasts, in seconds.\nexport const VOICE = ' + json.dumps({k: known[k] for k in keys if k not in missing}, separators=(',', ':')).replace('"', "'") + ';\n')
    print('done', round(sum(known[k] for k in keys if k not in missing) / 60, 1), 'minutes', round(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) / 1e6, 2), 'MB,', len(missing), 'lines without a recording')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); jobs = lines(LINES)
    cache = '.voice/times.json'; known = json.load(open(cache)) if os.path.exists(cache) else {}
    todo = [j for j in jobs if j[0] not in known or not os.path.exists(f'{OUT}/{j[0]}.ogg')]; print(len(jobs), 'lines,', len(todo), 'to record', flush=True)
    with ProcessPoolExecutor(3) as pool:
        for i, (k, s) in enumerate(pool.map(record, todo)):
            known[k] = s
            if i % 20 == 19: json.dump(known, open(cache, 'w')); print(i + 1, flush=True)
    json.dump(known, open(cache, 'w')); table()
