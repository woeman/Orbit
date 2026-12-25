"""Records every spoken line and packs them for the page.

  python3 -m venv v && v/bin/pip install kokoro-onnx soundfile numpy sherpa-onnx
  v/bin/python tools/voices.py MODELS            only the lines with no recording yet
  v/bin/python tools/voices.py MODELS --all      every ship again, after a change of cast
  v/bin/python tools/voices.py --from FOLDER     pack recordings made elsewhere (KEY.wav or KEY.mp3)
  add --check to have a speech recogniser read every line back

MODELS holds kokoro-v1.0.onnx and voices-v1.0.bin, from the kokoro-onnx releases
on GitHub, and for --check the
sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8 folder from the sherpa-onnx releases. Kokoro is Apache 2.0, runs on an ordinary computer and costs nothing.
Writes art/voice/voices.bin (small MP3s end to end) and src/voice/index.json
(key: [first byte, length, milliseconds]). ffmpeg must be on the path.
"""
import json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
BIN, INDEX = ROOT + '/art/voice/voices.bin', ROOT + '/src/voice/index.json'

# Each ship voice: a blend of stock voices, and a pace. Ships get faster and
# lighter as they get smaller. The hunter is acted (ElevenLabs), so it is never
# recorded here: a new hunter line is listed as missing until its recording is
# packed with --from.
CAST = json.load(open(HERE + '/voice-cast.json'))
RATE = {'hunter': '24k'}  # kbit/s; the ships go through a radio, so they need less

def blend(k, mix):
    return sum(np.asarray(k.get_voice_style(n)) * w for n, w in mix.items()) / sum(mix.values())

def speak(k, who, text, cast=CAST):
    c = cast[who]
    # A piece of a longer line should not sound finished.
    said = text if text[-1] in '.?!' else text + ('.' if text[0].isupper() and who == 'hunter' and text not in OPEN else ',')
    a, sr = k.create(said, voice=blend(k, c['mix']).astype(np.float32), speed=c['pace'], lang='en-gb')
    return trim(a, sr), sr
# Openings that a ship's name follows.
OPEN = {'I remember', 'Last time it was', 'I no longer aim at', 'Leave', 'I have told the others about', 'The rest of your fleet can wait.', 'You moved', 'I have finished with'}

def trim(a, sr):
    lv = np.sqrt(np.convolve(a * a, np.ones(240) / 240, 'same')); on = np.flatnonzero(lv > 0.012)
    if len(on): a = a[max(0, on[0] - int(sr * .02)):on[-1] + int(sr * .09)]
    loud = np.sqrt(np.mean(a[np.abs(a) > .02] ** 2)) if (np.abs(a) > .02).any() else 1
    a = a * (0.16 / loud); a = np.tanh(a * 1.1) / 1.1  # even loudness, soft peaks
    n = int(sr * .015); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
    return a.astype(np.float32)

def mp3(wav, who):
    return subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-b:a', RATE.get(who, '16k'), '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', '-f', 'mp3', '-'], capture_output=True, check=True).stdout

def main():
    arg = sys.argv[1:]; opt = [a for a in arg if a.startswith('--')]; pos = [a for a in arg if not a.startswith('--')]
    lines = json.loads(subprocess.run(['node', HERE + '/voice-script.mjs'], capture_output=True, check=True, text=True).stdout)
    old = {}
    if os.path.exists(BIN):
        raw, idx = open(BIN, 'rb').read(), json.load(open(INDEX)); old = {k: (raw[o:o + n], ms) for k, (o, n, ms) in idx.items() if '--all' not in opt or k[0] == 'h'}
    tmp = tempfile.mkdtemp(); got = {}; todo = []
    if '--from' in opt:
        for l in lines:
            f = next((p for p in (f"{pos[0]}/{l['key']}.{e}" for e in ('wav', 'mp3')) if os.path.exists(p)), None)
            if f: a, sr = sf.read(f); todo.append((l, trim(a if a.ndim == 1 else a.mean(1), sr), sr))
    else:
        from kokoro_onnx import Kokoro
        k = Kokoro(pos[0] + '/kokoro-v1.0.onnx', pos[0] + '/voices-v1.0.bin')
        for l in lines:
            if l['key'] not in old and not CAST[l['who']].get('acted'): todo.append((l, *speak(k, l['who'], l['text'])))
    def enc(t):
        l, a, sr = t; f = f"{tmp}/{l['key']}.wav"; sf.write(f, a, sr); return l['key'], (mp3(f, l['who']), round(len(a) / sr * 1000))
    with ThreadPoolExecutor(4) as ex: got = dict(ex.map(enc, todo))
    out, idx, missing = bytearray(), {}, []
    for l in lines:
        c = got.get(l['key']) or old.get(l['key'])
        if not c: missing.append(l['text']); continue
        idx[l['key']] = [len(out), len(c[0]), c[1]]; out += c[0]
    os.makedirs(os.path.dirname(BIN), exist_ok=True); open(BIN, 'wb').write(out); json.dump(idx, open(INDEX, 'w'), separators=(',', ':'))
    print(f"{len(idx)} lines, {len(got)} new, {sum(v[2] for v in idx.values()) / 1000:.0f} s, {len(out) / 1024:.0f} KiB", 'missing: ' + '; '.join(missing) if missing else '')
    if '--check' in opt: check(lines, bytes(out), idx, tmp, pos[-1])

def ears(models):
    import sherpa_onnx
    f = models + '/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/'
    m = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f + 'encoder.int8.onnx', decoder=f + 'decoder.int8.onnx', joiner=f + 'joiner.int8.onnx', tokens=f + 'tokens.txt', num_threads=4, model_type='nemo_transducer')
    def hear(batch):  # [(samples, rate)] to [text]
        ss = []
        for a, sr in batch: s = m.create_stream(); q = np.zeros(sr // 3, np.float32); s.accept_waveform(sr, np.concatenate([q, a, q]).astype(np.float32)); ss.append(s)
        m.decode_streams(ss); return [s.result.text.strip() for s in ss]
    return hear

def close(said, heard):
    import difflib
    norm = lambda t: ' '.join(re.sub(r'[^a-z0-9 ]', '', t.lower().replace('-', ' ')).split())
    return difflib.SequenceMatcher(None, norm(said), norm(heard)).ratio()

def check(lines, raw, idx, tmp, models):
    hear, bad = ears(models), 0
    lines = sorted(lines, key=lambda l: idx[l['key']][2])  # like lengths together
    for i in range(0, len(lines), 16):
        part, clips = lines[i:i + 16], []
        for l in part: o, n, _ = idx[l['key']]; open(tmp + '/c.mp3', 'wb').write(raw[o:o + n]); clips.append(sf.read(tmp + '/c.mp3', dtype='float32'))
        for l, got in zip(part, hear(clips)):
            if close(l['text'], got) < 0.8: bad += 1; print(f"{l['who']:10} {l['text']!r} heard {got!r}")
    print(f'{len(lines) - bad} of {len(lines)} read back correctly')

if __name__ == '__main__': main()
