"""Records every spoken Hindi line with the Chatterbox Hindi voice (Resemble AI, MIT), on this computer, in the voice of the app's own English teacher.
Run after changing a spoken line in www/js/hi.js:   .voice/hindi/env/Scripts/python tools/voice_hi.py words   and then   ... tools/voice_hi.py sound
Two steps, because the two models do not fit in 8 GB together. Only new or changed lines are done, and a stopped run carries on where it was.
Needs ffmpeg, and in .voice/hindi/model: t3_hi, s3gen_v3 and ve (.safetensors), the tokenizer (.json), and teacher.wav, 12 seconds of the English recordings.
The sound carries Chatterbox's inaudible mark that says it was made by a computer."""
import os; os.environ['HF_HUB_OFFLINE'] = '1'
import ctypes, gc, json, logging, re, struct, sys, time, warnings; warnings.filterwarnings('ignore'); logging.disable(logging.WARNING)
import numpy as np, torch, torch.nn.functional as F; import voice
M, OUT, WORK, RATE = '.voice/hindi/model/', 'www/voice', '.voice/hindi/work', 24000
syllables = lambda s: len(re.findall(r'[\u0905-\u0914]|[\u0915-\u0939\u0958-\u095f](?!\u094d)', s))
expected = lambda s: 0.6 + syllables(s) / 6 + 0.3 * s.count(',') + 0.5 * max(0, len(re.findall('[।?]', s)) - 1)      # seconds, fitted to the approved sample: quiet ends, syllables, pauses


def weights(f):
    """Read-only views of the file: the usual loader reserves memory for the whole file on Windows."""
    with open(M + f, 'rb') as i: n = struct.unpack('<Q', i.read(8))[0]; head = json.loads(i.read(n)); head.pop('__metadata__', None)
    raw, kind = np.memmap(M + f, np.uint8, 'r', 8 + n), {'F32': np.float32, 'I64': np.int64}
    return {k: torch.from_numpy(raw[v['data_offsets'][0]:v['data_offsets'][1]].view(kind[v['dtype']]).reshape(v['shape'])) for k, v in head.items()}


def words_model():
    from chatterbox.models.t3 import T3; from chatterbox.models.t3.modules.t3_config import T3Config; from transformers.models.llama.modeling_llama import LlamaRotaryEmbedding
    with torch.device('meta'): m = T3(T3Config.multilingual())
    m.load_state_dict(weights('t3_hi.safetensors'), assign=True); m.tfmr.rotary_emb = LlamaRotaryEmbedding(config=m.tfmr.config); m.eval(); q = torch.ao.quantization
    q.quantize_dynamic(m.tfmr, {torch.nn.Linear: q.float16_dynamic_qconfig}, inplace=True); gc.collect(); return m        # half the memory, same choices. 8-bit agreed only 37% of the time and skipped words


def sound_model():
    from chatterbox.models.s3gen import S3Gen
    g = S3Gen(); r = g.load_state_dict(weights('s3gen_v3.safetensors'), strict=False, assign=True); assert not r.unexpected_keys and set(r.missing_keys) <= {'tokenizer._mel_filters', 'tokenizer.window'}, r
    gc.collect(); return g.eval()


def teacher():
    from chatterbox.mtl_tts import Conditionals; from chatterbox.models.t3.modules.cond_enc import T3Cond; from chatterbox.models.voice_encoder import VoiceEncoder
    f = f'{WORK}/teacher.pt'
    if not os.path.exists(f):
        import librosa
        g, ve = sound_model(), VoiceEncoder(); ve.load_state_dict(weights('ve.safetensors')); ve.eval(); a, _ = librosa.load(M + 'teacher.wav', sr=RATE); b = librosa.resample(a, orig_sr=RATE, target_sr=16000)
        with torch.inference_mode(): gen = g.embed_ref(a[:10 * RATE], RATE, device='cpu'); t, _ = g.tokenizer.forward([b[:6 * 16000]], max_len=150); who = torch.from_numpy(ve.embeds_from_wavs([b], sample_rate=16000)).mean(axis=0, keepdim=True)
        Conditionals(T3Cond(speaker_emb=who, cond_prompt_speech_tokens=torch.atleast_2d(t), emotion_adv=0.4 * torch.ones(1, 1, 1)), gen).save(f); del g; gc.collect()
    c = Conditionals.load(f); c.t3.emotion_adv = 0.4 * torch.ones(1, 1, 1); return c


def letters(m, tk, text):
    text = text if text[-1] in '.!?-,' else text + '.'; t = tk.text_to_tokens(text, language_id='hi').long()
    return F.pad(F.pad(torch.cat([t, t]), (1, 0), value=m.hp.start_text_token), (0, 1), value=m.hp.stop_text_token)


def speak(m, tk, c, jobs, cfg=0.3, temp=0.7):
    """Several lines at once, [(text, seed)], to speech codes, 25 a second, by the steps of the makers' Hindi demo. None for a line that does not come to its own end."""
    from transformers.generation.logits_process import MinPLogitsWarper, RepetitionPenaltyLogitsProcessor, TopPLogitsWarper
    hp, n = m.hp, len(jobs); top, low, again = TopPLogitsWarper(top_p=0.95), MinPLogitsWarper(min_p=0.05), RepetitionPenaltyLogitsProcessor(penalty=1.2)
    dice = [torch.Generator().manual_seed(s) for _, s in jobs]; most = [int(expected(t) * 50) + 25 for t, _ in jobs]; out, live = [None] * n, list(range(n))
    with torch.inference_mode():
        start = torch.full((2, 1), hp.start_speech_token); first = m.speech_emb(start) + m.speech_pos_emb.get_fixed_embedding(0)
        x = [torch.cat([m.prepare_input_embeds(t3_cond=c.t3, text_tokens=letters(m, tk, t), speech_tokens=start, cfg_weight=1.0)[0], first], 1) for t, _ in jobs]; long = max(e.shape[1] for e in x)
        mask = torch.cat([torch.cat([torch.zeros(2, long - e.shape[1], dtype=torch.long), torch.ones(2, e.shape[1], dtype=torch.long)], 1) for e in x]); at = (mask.cumsum(1) - 1).clamp(min=0)
        x = torch.cat([F.pad(e, (0, 0, long - e.shape[1], 0)) for e in x]); past, ids = None, start[:1].repeat(n, 1)          # shorter lines are filled in front, and the filling is masked
        for i in range(max(most)):
            o = m.tfmr(inputs_embeds=x, attention_mask=mask, position_ids=at, past_key_values=past, use_cache=True); past = o.past_key_values; l = m.speech_head(o.last_hidden_state[:, -1])
            l = again(ids, l[::2] + cfg * (l[::2] - l[1::2])) / temp; p = torch.softmax(top(ids, low(ids, l)), -1); new = torch.stack([torch.multinomial(p[r], 1, generator=dice[j]) for r, j in enumerate(live)])
            for r, j in enumerate(live):
                if new[r].item() == hp.stop_speech_token: y = ids[r, 1:]; out[j] = y[y < 6561]
            keep = [r for r, j in enumerate(live) if new[r].item() != hp.stop_speech_token and i < most[j]]
            if not keep: break
            if len(keep) < len(live): rows = torch.tensor([q for r in keep for q in (2 * r, 2 * r + 1)]); past.batch_select_indices(rows); mask, at, ids, new, live = mask[rows], at[rows], ids[keep], new[keep], [live[r] for r in keep]
            ids = torch.cat([ids, new], 1); mask = F.pad(mask, (0, 1), value=1); at = at[:, -1:] + 1; x = (m.speech_emb(new) + m.speech_pos_emb.get_fixed_embedding(i + 1)).repeat_interleave(2, 0)
    return out


def heard(m, tk, c, text, codes):
    """How well each letter was read, 0 to 1: the attention the voice paid to it at its best moment. A skipped word stays near 0. Also: how far the reading ever jumps back."""
    t = letters(m, tk, text)[:1]; s = torch.cat([torch.tensor([m.hp.start_speech_token]), codes])[None].long(); got = {}; cfg = m.tfmr.config; was = cfg._attn_implementation
    hooks = [m.tfmr.layers[a].self_attn.register_forward_hook(lambda _, __, o, a=a, b=b: got.__setitem__(a, o[1][0, b].clone())) for a, b in ((9, 2), (12, 15), (13, 11))]
    try:
        cfg._attn_implementation = 'eager'
        with torch.inference_mode(): x, n = m.prepare_input_embeds(t3_cond=c.t3, text_tokens=t, speech_tokens=s, cfg_weight=0.0); m.tfmr(inputs_embeds=x, use_cache=False, output_attentions=True)
    finally:
        cfg._attn_implementation = was
        for h in hooks: h.remove()
    a = sum(got.values())[n + t.shape[1]:, n:n + t.shape[1]] / 3; a = a[:, 2:-2]; a = a / a.sum(1, keepdim=True).clamp(min=1e-6)      # without the start, the language and the end marks
    best = a.max(0).values; near = F.max_pool1d(best[None, None], 3, 1, 1)[0, 0]; at = a.argmax(1).float(); back = (at.cummax(0).values - at)[:-3]
    return near, float((back > 6).float().mean())


def write(f, d): json.dump(d, open(f + '.new', 'w')); os.replace(f + '.new', f)


def words(jobs):
    from chatterbox.models.tokenizers import MTLTokenizer
    f = f'{WORK}/codes.json'; done = json.load(open(f)) if os.path.exists(f) else {}; todo = [j for j in jobs if j[0] not in done]; print(len(jobs), 'lines,', len(todo), 'to speak', flush=True)
    c = teacher(); m, tk = words_model(), MTLTokenizer(M + 'grapheme_mtl_merged_expanded_v1.json'); t0 = time.time(); todo.sort(key=lambda j: expected(j[1])); wait, best = [(k, t, 11) for k, t in todo], {}
    while wait:
        now, wait = wait[:TOGETHER], wait[TOGETHER:]
        for (k, text, seed), x in zip(now, speak(m, tk, c, [(t, s) for _, t, s in now])):
            if x is not None and len(x) >= 8:
                near, back = heard(m, tk, c, text, x); size = len(x) / 25 / expected(text); faint = float(near.min()); bad = max(0, abs(float(np.log(size))) - 0.3) * 3 + max(0, LEAST - faint) * 4
                if k not in best or bad < best[k][0]: best[k] = (bad, x.tolist(), round(size, 2), round(faint, 2), round(back, 2), seed)
            b = best.get(k)
            if (b and b[0] == 0) or seed == 18: done[k] = {'text': text, 'codes': b[1], 'length': b[2], 'faint': b[3], 'back': b[4], 'takes': seed - 10, 'ok': b[0] == 0} if b else {'text': text, 'codes': None, 'ok': False}
            else: wait.insert(min(len(wait), TOGETHER), (k, text, seed + 1))                       # another take, with lines of about the same length
        write(f, done); print(f'{len(done)} of {len(jobs)}, {(time.time() - t0) / 60:.1f} min', flush=True)
    print('words done; doubtful lines:', [(v['text'], v.get('length'), v.get('faint'), v.get('back')) for k, v in done.items() if not v['ok']], flush=True)


def sound(jobs):
    import librosa, perth
    codes, cache = json.load(open(f'{WORK}/codes.json')), '.voice/times.json'; known = json.load(open(cache)); todo = [j for j in jobs if codes.get(j[0], {}).get('codes') and (j[0] not in known or not os.path.exists(f'{OUT}/{j[0]}.ogg'))]
    print(len(todo), 'to sound', flush=True); g, c, mark, t0 = sound_model(), teacher(), perth.PerthImplicitWatermarker(), time.time()
    for i, (k, text) in enumerate(todo):
        x = torch.tensor(codes[k]['codes'])
        with torch.inference_mode(): a, _ = g.inference(speech_tokens=x, ref_dict=c.gen)
        a = a.squeeze(0).numpy()[:(len(x) - 1) * (RATE // 25)]; a = mark.apply_watermark(a, sample_rate=RATE); _, (s, e) = librosa.effects.trim(a, top_db=42, frame_length=1024, hop_length=256)
        a = np.array(a[max(0, s - 960):e + 2400], np.float64); known[k] = voice.save(k, a); write(cache, known)
        if i % 10 == 9 or VERBOSE: print(f'{i + 1} of {len(todo)}, {(time.time() - t0) / 60:.0f} min', flush=True)
    print('sound done', flush=True)


LEAST, TOGETHER = 0.18, 8
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); os.makedirs(WORK, exist_ok=True); torch.set_num_threads(5)
    if os.name == 'nt': ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)          # whoever is using this computer comes first
    VERBOSE = '-v' in sys.argv; only = [a[7:] for a in sys.argv if a.startswith('--only=')]; jobs = [j for j in voice.lines(voice.HINDI) if not only or j[0] in only[0].split(',')]
    {'words': words, 'sound': sound}[sys.argv[1]](jobs)
    if sys.argv[1] == 'sound' and not only: voice.table()
