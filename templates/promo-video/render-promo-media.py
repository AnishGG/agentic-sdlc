#!/usr/bin/env python3
"""
Automated $0 1080p Studio Promo Video Media Engine (Agentic SDLC v1.3.0)

Features:
- Default $0 voiceover via Kyutai Pocket TTS v4.0.2 (MIT standalone Rust binary,
  preset `alba`) with whole-scene synthesis (never beat-spliced) and input-only
  pronunciation hints (exact spelling preserved in .srt and UI captions).
- Optional overrides:
  * PROMO_VOICEOVER_DIR=<dir> containing human <scene-id>.{wav,mp3,m4a,ogg,aac}
  * PROMO_TTS_PROVIDER=openai|elevenlabs|gemini (when corresponding API key is set)
- Softly ducked Rhodes / electric-piano groove synthesized in pure NumPy:
  * Scene 0: 0.38s voice lead-in (0.16s later scenes), 0.42s music swell,
    beat-0 kick suppressed (b >= 2), 0.06s chord delay, duck follower pre-settled
    at 0.15 so 0:00 never thumps or pumps.
  * Frame alignment ALWAYS uses math.ceil(duration_sec * fps) (never round()),
    preserving 25ms end fade-outs without scene-boundary clicks.
- Encodes 1080p H.264 + AAC MP4 via PyAV (av), plus 2x3 storyboard.png and
  preview.gif via Pillow (PIL).

Dependencies:
  pip install av numpy pillow
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import wave
from pathlib import Path
from typing import Any

import av
import numpy as np
from PIL import Image

SAMPLE_RATE = 48_000
DEFAULT_FPS = 24
DEFAULT_VOICE = "alba"
VALID_POCKET_VOICES = ("alba", "jean", "marius", "george", "paul", "jane")

# Input-only pronunciation hints applied strictly before TTS synthesis.
# Never mutate scene subtitles or .srt files with these replacements.
DEFAULT_PRONUNCIATION_HINTS: dict[str, str] = {
    "Shopify": "Shop-ify",
}

AUDIO_EXTENSIONS = (".wav", ".mp3", ".m4a", ".ogg", ".aac")


def normalize_pocket_text(
    text: str,
    pronunciation_hints: dict[str, str] | None = None,
) -> str:
    """Apply input-only pronunciation hints for Pocket TTS without altering captions."""
    hints = dict(DEFAULT_PRONUNCIATION_HINTS)
    if pronunciation_hints:
        hints.update(pronunciation_hints)

    normalized = text.strip()
    # Replace curly quotes and em-dashes with clean ASCII punctuation
    normalized = (
        normalized.replace("\u2014", ", ")
        .replace("\u2013", ", ")
        .replace("\u2018", "'")
        .replace("\u2019", "'")
        .replace("\u201c", '"')
        .replace("\u201d", '"')
    )
    for word, phonetic in hints.items():
        pattern = re.compile(rf"\b{re.escape(word)}\b")
        normalized = pattern.sub(phonetic, normalized)
    return normalized


def read_audio_mono(path: Path, target_sr: int = SAMPLE_RATE) -> np.ndarray:
    """Decode any audio file supported by PyAV into float32 mono at target_sr."""
    samples: list[np.ndarray] = []
    resampler = av.AudioResampler(format="fltp", layout="mono", rate=target_sr)
    with av.open(str(path)) as container:
        stream = next((s for s in container.streams if s.type == "audio"), None)
        if stream is None:
            raise ValueError(f"No audio stream found in {path}")
        for frame in container.decode(stream):
            for out_frame in resampler.resample(frame):
                arr = out_frame.to_ndarray()
                samples.append(arr[0].astype(np.float32, copy=False))
        for out_frame in resampler.resample(None):
            arr = out_frame.to_ndarray()
            samples.append(arr[0].astype(np.float32, copy=False))
    if not samples:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(samples)


def write_wav(path: Path, audio: np.ndarray, sr: int = SAMPLE_RATE) -> None:
    """Write mono or stereo float32 [-1, 1] array to 16-bit PCM WAV."""
    clipped = np.clip(audio, -1.0, 1.0)
    if clipped.ndim == 1:
        channels = 1
        pcm = (clipped * 32767.0).astype(np.int16)
    else:
        channels = clipped.shape[1]
        pcm = (clipped * 32767.0).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def apply_edge_fades(
    audio: np.ndarray,
    sr: int = SAMPLE_RATE,
    fade_in_ms: float = 12.0,
    fade_out_ms: float = 25.0,
) -> np.ndarray:
    """Apply smooth cosine edge fades to prevent zero-crossing clicks."""
    out = audio.copy()
    n = out.shape[0]
    if n == 0:
        return out
    fi = min(n, int(sr * fade_in_ms / 1000.0))
    fo = min(n, int(sr * fade_out_ms / 1000.0))
    if fi > 1:
        ramp = 0.5 * (1.0 - np.cos(np.linspace(0.0, math.pi, fi, dtype=np.float32)))
        out[:fi] *= ramp[:, None] if out.ndim == 2 else ramp
    if fo > 1:
        ramp = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, fo, dtype=np.float32)))
        out[-fo:] *= ramp[:, None] if out.ndim == 2 else ramp
    return out


def normalize_voice(audio: np.ndarray, target_rms: float = 0.14) -> np.ndarray:
    """Normalize speech clip to consistent loudness with soft peak limiting."""
    if audio.size == 0:
        return audio
    audio = audio - float(np.mean(audio))
    rms = float(np.sqrt(np.mean(audio**2))) + 1e-8
    gain = min(target_rms / rms, 6.0)
    scaled = audio * gain
    # Soft tanh ceiling at -1 dBFS
    return np.tanh(scaled * 1.15) / 1.15 * 0.89


def trim_silence(
    audio: np.ndarray,
    sr: int = SAMPLE_RATE,
    threshold: float = 0.008,
    pad_ms: float = 40.0,
) -> np.ndarray:
    """Trim leading and trailing silence while preserving natural breath."""
    if audio.size == 0:
        return audio
    above = np.flatnonzero(np.abs(audio) > threshold)
    if above.size == 0:
        return audio
    pad = int(sr * pad_ms / 1000.0)
    start = max(0, int(above[0]) - pad)
    end = min(audio.size, int(above[-1]) + pad)
    return audio[start:end]


def _find_custom_recording(voiceover_dir: Path, scene_id: str) -> Path | None:
    for ext in AUDIO_EXTENSIONS:
        candidate = voiceover_dir / f"{scene_id}{ext}"
        if candidate.is_file():
            return candidate
    return None


def _synthesize_pocket_tts(
    text: str,
    out_wav: Path,
    voice: str = DEFAULT_VOICE,
) -> None:
    pocket_bin = os.environ.get("POCKET_TTS_BIN") or shutil.which("pocket-tts")
    if not pocket_bin:
        raise RuntimeError(
            "Kyutai pocket-tts binary not found. Install v4.0.2 standalone binary "
            "or set POCKET_TTS_BIN (see templates/github/workflows/promo-video.yml)."
        )
    cmd = [
        pocket_bin,
        "generate",
        "--voice",
        voice,
        "--text",
        text,
        "--output-path",
        str(out_wav),
    ]
    subprocess.run(cmd, check=True)


def _synthesize_openai_tts(text: str, out_wav: Path, voice: str = "nova") -> None:
    api_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is required for PROMO_TTS_PROVIDER=openai")
    payload = json.dumps(
        {
            "model": os.environ.get("OPENAI_TTS_MODEL", "gpt-4o-mini-tts"),
            "voice": voice,
            "input": text,
            "response_format": "wav",
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.openai.com/v1/audio/speech",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        out_wav.write_bytes(resp.read())


def synthesize_scene_voice(
    scene_id: str,
    voiceover_text: str,
    work_dir: Path,
    pronunciation_hints: dict[str, str] | None = None,
    voice: str = DEFAULT_VOICE,
) -> np.ndarray:
    """Synthesize a whole scene as one continuous phrase (never beat-spliced)."""
    custom_dir = os.environ.get("PROMO_VOICEOVER_DIR", "").strip()
    if custom_dir:
        custom_path = _find_custom_recording(Path(custom_dir), scene_id)
        if custom_path is not None:
            raw = read_audio_mono(custom_path, SAMPLE_RATE)
            return normalize_voice(trim_silence(raw))

    raw_wav = work_dir / f"raw_{scene_id}.wav"
    provider = os.environ.get("PROMO_TTS_PROVIDER", "pocket").strip().lower()
    spoken_text = normalize_pocket_text(voiceover_text, pronunciation_hints)

    if provider == "openai":
        _synthesize_openai_tts(spoken_text, raw_wav, voice=os.environ.get("OPENAI_TTS_VOICE", "nova"))
    elif provider == "pocket":
        selected_voice = voice if voice in VALID_POCKET_VOICES else DEFAULT_VOICE
        _synthesize_pocket_tts(spoken_text, raw_wav, voice=selected_voice)
    else:
        raise ValueError(f"Unsupported PROMO_TTS_PROVIDER: {provider}")

    raw = read_audio_mono(raw_wav, SAMPLE_RATE)
    return normalize_voice(trim_silence(raw))


def synthesize_rhodes_groove(
    total_samples: int,
    sr: int = SAMPLE_RATE,
    bpm: float = 96.0,
) -> np.ndarray:
    """
    Synthesize a warm, softly ducked Rhodes electric-piano groove in pure NumPy.

    Smooth-opening guardrails:
    - 0.42s fade-in swell at 0:00
    - Suppress beat-0 kick drum (b >= 2) so 0:00 never thumps
    - Delay the first electric-piano chord by 0.06s
    """
    t = np.arange(total_samples, dtype=np.float32) / float(sr)
    beat_sec = 60.0 / bpm
    total_beats = int(math.ceil((total_samples / float(sr)) / beat_sec)) + 1

    bed = np.zeros(total_samples, dtype=np.float32)

    # Warm major-7 / add9 progression (C major9 -> A minor9 -> F major7 -> G6)
    chords_hz = [
        [261.63, 329.63, 392.00, 493.88, 587.33],
        [220.00, 261.63, 329.63, 392.00, 493.88],
        [174.61, 220.00, 261.63, 329.63, 392.00],
        [196.00, 246.94, 293.66, 329.63, 440.00],
    ]
    bass_hz = [130.81, 110.00, 87.31, 98.00]

    # Electric-piano chords every 4 beats (1 bar), first chord delayed by 0.06s
    bar_beats = 4
    num_bars = int(math.ceil(total_beats / bar_beats))
    for bar in range(num_bars):
        start_sec = bar * bar_beats * beat_sec + (0.06 if bar == 0 else 0.0)
        start_idx = int(start_sec * sr)
        if start_idx >= total_samples:
            break
        dur_samples = min(int(bar_beats * beat_sec * sr), total_samples - start_idx)
        lt = np.arange(dur_samples, dtype=np.float32) / float(sr)
        env = np.minimum(lt / 0.035, 1.0) * np.exp(-lt * 0.75)

        chord = chords_hz[bar % len(chords_hz)]
        chord_sig = np.zeros(dur_samples, dtype=np.float32)
        for freq in chord:
            # Rhodes tine + warm fundamental
            chord_sig += 0.75 * np.sin(2.0 * math.pi * freq * lt)
            chord_sig += 0.20 * np.sin(2.0 * math.pi * (freq * 2.0) * lt) * np.exp(-lt * 3.2)
            chord_sig += 0.06 * np.sin(2.0 * math.pi * (freq * 3.0) * lt) * np.exp(-lt * 6.0)
        chord_sig *= env * (0.085 / len(chord))
        bed[start_idx : start_idx + dur_samples] += chord_sig

        # Soft sub-bass root
        bfreq = bass_hz[bar % len(bass_hz)]
        bass_env = np.minimum(lt / 0.04, 1.0) * np.exp(-lt * 0.9)
        bed[start_idx : start_idx + dur_samples] += (
            0.055 * np.sin(2.0 * math.pi * bfreq * lt) * bass_env
        )

    # Gentle muted pulse kick — suppress beat-0 kick drum (b >= 2)
    for b in range(2, total_beats, 2):
        start_idx = int(b * beat_sec * sr)
        if start_idx >= total_samples:
            break
        klen = min(int(0.14 * sr), total_samples - start_idx)
        kt = np.arange(klen, dtype=np.float32) / float(sr)
        freq_sweep = 48.0 + 42.0 * np.exp(-kt * 28.0)
        phase = 2.0 * math.pi * np.cumsum(freq_sweep) / float(sr)
        kick = 0.05 * np.sin(phase) * np.exp(-kt * 22.0)
        bed[start_idx : start_idx + klen] += kick

    # 0.42s fade-in swell on Scene 0 opening + 0.6s gentle tail fade-out
    swell_n = min(total_samples, int(0.42 * sr))
    if swell_n > 1:
        swell = 0.5 * (1.0 - np.cos(np.linspace(0.0, math.pi, swell_n, dtype=np.float32)))
        bed[:swell_n] *= swell
    tail_n = min(total_samples, int(0.60 * sr))
    if tail_n > 1:
        tail = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, tail_n, dtype=np.float32)))
        bed[-tail_n:] *= tail

    return bed


def mix_voice_and_groove(
    voice_track: np.ndarray,
    groove_track: np.ndarray,
    sr: int = SAMPLE_RATE,
) -> np.ndarray:
    """
    Duck the background groove smoothly underneath speech.
    Starts with duck envelope pre-settled at 0.15 so Scene 0 never pumps.
    """
    n = voice_track.shape[0]
    # Compute smooth RMS speech activity in 10ms hops
    hop = int(sr * 0.01)
    n_hops = max(1, int(math.ceil(n / hop)))
    duck = np.empty(n_hops, dtype=np.float32)
    # Start already settled at 0.15 so 0:00 has zero pumping
    current = 0.15
    for i in range(n_hops):
        seg = voice_track[i * hop : min(n, (i + 1) * hop)]
        rms = float(np.sqrt(np.mean(seg**2))) if seg.size else 0.0
        target = 0.18 if rms > 0.015 else 0.62
        alpha = 0.22 if target < current else 0.05
        current += alpha * (target - current)
        duck[i] = current

    duck_samples = np.interp(
        np.arange(n, dtype=np.float32),
        np.arange(n_hops, dtype=np.float32) * hop,
        duck,
    ).astype(np.float32)

    mixed = voice_track + groove_track[:n] * duck_samples
    # Gentle stereo width via subtle 0.4ms Haas offset on groove only
    delay = int(sr * 0.0004)
    groove_r = np.roll(groove_track[:n], delay)
    groove_r[:delay] = 0.0
    left = np.clip(voice_track + groove_track[:n] * duck_samples, -0.98, 0.98)
    right = np.clip(voice_track + groove_r * duck_samples, -0.98, 0.98)
    return np.stack([left, right], axis=1)


def prepare_audio(manifest_path: Path, out_dir: Path) -> None:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    fps = int(manifest.get("fps", DEFAULT_FPS))
    voice = str(manifest.get("voice", DEFAULT_VOICE))
    pronunciation_hints = manifest.get("pronunciationHints") or {}
    scenes: list[dict[str, Any]] = manifest["scenes"]

    out_dir.mkdir(parents=True, exist_ok=True)
    work_dir = out_dir / "_audio_work"
    work_dir.mkdir(parents=True, exist_ok=True)

    voice_segments: list[np.ndarray] = []
    timing_scenes: list[dict[str, Any]] = []
    cursor_frames = 0

    for idx, scene in enumerate(scenes):
        scene_id = str(scene["id"])
        voiceover_text = str(scene["voiceover"])
        min_sec = float(scene.get("minSec", 4.5))
        tail_pad_sec = float(scene.get("tailPadSec", 0.45 if idx < len(scenes) - 1 else 1.25))
        # Scene 0 gets a silky 0.38s lead-in; later scenes get 0.16s
        lead_in_sec = 0.38 if idx == 0 else 0.16

        speech = synthesize_scene_voice(
            scene_id=scene_id,
            voiceover_text=voiceover_text,
            work_dir=work_dir,
            pronunciation_hints=pronunciation_hints,
            voice=voice,
        )
        speech = apply_edge_fades(speech, SAMPLE_RATE, fade_in_ms=10.0, fade_out_ms=25.0)

        speech_sec = speech.size / float(SAMPLE_RATE)
        raw_duration_sec = max(min_sec, lead_in_sec + speech_sec + tail_pad_sec)

        # CRITICAL: Always use math.ceil(duration_sec * fps), NEVER round(),
        # so 25ms scene-boundary fade-outs are never truncated into clicks.
        frames = int(math.ceil(raw_duration_sec * fps))
        aligned_sec = frames / float(fps)
        total_samples = int(round(aligned_sec * SAMPLE_RATE))

        seg = np.zeros(total_samples, dtype=np.float32)
        lead_samples = int(round(lead_in_sec * SAMPLE_RATE))
        end_samples = min(total_samples, lead_samples + speech.size)
        seg[lead_samples:end_samples] = speech[: end_samples - lead_samples]
        seg = apply_edge_fades(seg, SAMPLE_RATE, fade_in_ms=8.0, fade_out_ms=25.0)
        voice_segments.append(seg)

        start_sec = cursor_frames / float(fps)
        timing_scenes.append(
            {
                "id": scene_id,
                "index": idx,
                "startFrame": cursor_frames,
                "frames": frames,
                "startSec": round(start_sec, 4),
                "durationSec": round(aligned_sec, 4),
                "voiceStartSec": round(start_sec + lead_in_sec, 4),
                "voiceEndSec": round(start_sec + lead_in_sec + speech_sec, 4),
            }
        )
        cursor_frames += frames

    voice_track = np.concatenate(voice_segments)
    groove_track = synthesize_rhodes_groove(voice_track.shape[0], SAMPLE_RATE)
    mixed_stereo = mix_voice_and_groove(voice_track, groove_track, SAMPLE_RATE)

    voiceover_wav = out_dir / "voiceover.wav"
    mix_wav = out_dir / "mix.wav"
    write_wav(voiceover_wav, voice_track, SAMPLE_RATE)
    write_wav(mix_wav, mixed_stereo, SAMPLE_RATE)

    timing = {
        "fps": fps,
        "totalFrames": cursor_frames,
        "totalDurationSec": round(cursor_frames / float(fps), 4),
        "voiceoverWav": str(voiceover_wav),
        "mixWav": str(mix_wav),
        "scenes": timing_scenes,
    }
    (out_dir / "timing.json").write_text(json.dumps(timing, indent=2) + "\n", encoding="utf-8")
    print(
        f"[promo-media] Prepared {len(scenes)} scenes: {cursor_frames} frames "
        f"({timing['totalDurationSec']:.2f}s @ {fps}fps)"
    )


def encode_media(frames_dir: Path, audio_wav: Path, out_dir: Path, fps: int) -> None:
    frame_paths = sorted(frames_dir.glob("frame_*.png"))
    if not frame_paths:
        raise FileNotFoundError(f"No frame_*.png files found in {frames_dir}")

    first = Image.open(frame_paths[0]).convert("RGB")
    width, height = first.size
    out_mp4 = out_dir / "promo-1080p.mp4"

    with av.open(str(out_mp4), mode="w") as output:
        vstream = output.add_stream("libx264", rate=fps)
        vstream.width = width
        vstream.height = height
        vstream.pix_fmt = "yuv420p"
        vstream.options = {"crf": "18", "preset": "medium", "movflags": "+faststart"}

        astream = output.add_stream("aac", rate=SAMPLE_RATE)
        astream.bit_rate = 192_000
        astream.layout = "stereo"

        for idx, fp in enumerate(frame_paths):
            img = Image.open(fp).convert("RGB")
            vframe = av.VideoFrame.from_image(img)
            vframe.pts = idx
            for packet in vstream.encode(vframe):
                output.mux(packet)

        with av.open(str(audio_wav)) as audio_in:
            in_stream = next(s for s in audio_in.streams if s.type == "audio")
            resampler = av.AudioResampler(format="fltp", layout="stereo", rate=SAMPLE_RATE)
            for aframe in audio_in.decode(in_stream):
                for resampled in resampler.resample(aframe):
                    for packet in astream.encode(resampled):
                        output.mux(packet)
            for resampled in resampler.resample(None):
                for packet in astream.encode(resampled):
                    output.mux(packet)

        for packet in vstream.encode():
            output.mux(packet)
        for packet in astream.encode():
            output.mux(packet)

    # Generate 2x3 storyboard contact sheet (6 evenly spaced frames)
    cols, rows = 3, 2
    tile_w, tile_h = 640, 360
    sheet = Image.new("RGB", (cols * tile_w, rows * tile_h), (248, 247, 244))
    sample_indices = np.linspace(
        int(len(frame_paths) * 0.08),
        max(0, len(frame_paths) - 2),
        cols * rows,
        dtype=int,
    )
    for slot, fidx in enumerate(sample_indices):
        tile = Image.open(frame_paths[int(fidx)]).convert("RGB").resize(
            (tile_w, tile_h), Image.Resampling.LANCZOS
        )
        x = (slot % cols) * tile_w
        y = (slot // cols) * tile_h
        sheet.paste(tile, (x, y))
    sheet.save(out_dir / "storyboard.png", optimize=True)

    # Generate lightweight animated preview GIF (640x360, ~6fps) for PR comments
    gif_step = max(1, fps // 6)
    gif_frames = [
        Image.open(fp).convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)
        for fp in frame_paths[::gif_step]
    ]
    if gif_frames:
        gif_frames[0].save(
            out_dir / "preview.gif",
            save_all=True,
            append_images=gif_frames[1:],
            duration=int(round(1000 * gif_step / fps)),
            loop=0,
            optimize=True,
        )

    print(
        f"[promo-media] Encoded {out_mp4} ({len(frame_paths)} frames, {width}x{height}@{fps}fps), "
        f"storyboard.png, preview.gif"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Automated $0 1080p Promo Video Media Engine")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_audio = sub.add_parser("prepare-audio", help="Synthesize voiceover + ducked groove + timing.json")
    p_audio.add_argument("--manifest", type=Path, required=True)
    p_audio.add_argument("--out-dir", type=Path, required=True)

    p_enc = sub.add_parser("encode", help="Encode 1080p MP4 + storyboard.png + preview.gif")
    p_enc.add_argument("--frames-dir", type=Path, required=True)
    p_enc.add_argument("--audio", type=Path, required=True)
    p_enc.add_argument("--out-dir", type=Path, required=True)
    p_enc.add_argument("--fps", type=int, default=DEFAULT_FPS)

    args = parser.parse_args()
    if args.cmd == "prepare-audio":
        prepare_audio(args.manifest, args.out_dir)
    elif args.cmd == "encode":
        encode_media(args.frames_dir, args.audio, args.out_dir, args.fps)


if __name__ == "__main__":
    main()
