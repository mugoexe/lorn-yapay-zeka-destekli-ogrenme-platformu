"""Render all lesson turns in one local Piper process, using one voice with two cadences."""
import json
import sys
import os
import subprocess
import wave
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'storage' / 'voices'
if not root.exists() and os.getenv('LORN_STORAGE_ROOT'):
    root = Path(os.environ['LORN_STORAGE_ROOT']) / 'voices'
sys.path.insert(0, str(root / 'runtime'))
import onnxruntime
from piper_tts import PiperVoice, SynthesisConfig

onnxruntime.disable_telemetry_events()
voice = PiperVoice.load(root / 'tr_TR-dfki-medium.onnx')
for index, turn in enumerate(json.loads(Path("speech.json").read_text(encoding="utf8"))):
    teaching = turn['speaker'] == 'ANLATICI'
    config = SynthesisConfig(length_scale=1.04 if teaching else 0.99, noise_scale=0.45,
                             noise_w_scale=0.31, sentence_silence=0.23)
    with wave.open(f'{index}.wav', 'wb') as out:
        voice.synthesize_wav(turn['text'], out, syn_config=config)
        out.writeframes(bytes(round((0.39 if teaching else 0.23) * out.getframerate()) * 2))
    if not teaching:
        # Keep the unmodified reading when FFmpeg lacks the optional Rubber Band filter.
        source = Path(f'{index}.wav')
        shifted = Path(f'{index}-question.wav')
        result = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', str(source),
                                 '-af', 'rubberband=pitch=1.075:formant=preserved',
                                 str(shifted)], check=False)
        if result.returncode == 0:
            shifted.replace(source)
