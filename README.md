<h1 align="center">
  <img src="plugins/afterbuild/assets/afterbuild.svg" width="36" height="36" align="center" alt=""> Afterbuild
</h1>

<p align="center">Record a local web app or import an MP4. Edit your demo shot by shot in the browser.</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="docs/guide.zh-TW.md">繁體中文</a>
</p>

<p align="center">
  <img src="docs/images/orbit.gif" width="640" alt="Eight-second Orbit demo showing one click changing the palette from Blue hour to Sunset.">
</p>

## Quick start

For Linux, use Node.js 24, pnpm 11, Python 3.13, Chrome or Chromium, and FFmpeg with ffprobe.

```bash
git clone https://github.com/LesterLiou/Afterbuild.git
cd Afterbuild
pnpm install --frozen-lockfile --ignore-scripts
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
pnpm studio
```

Open [Studio](http://127.0.0.1:4173) in your browser. Studio renders locally and uses Traditional Chinese controls.

1. Choose **新增影片** (New film). Pick a constant-frame-rate MP4 up to 512 MB and set the name and duration.
2. Click **直接製作 1080p** (Render). Select a shot to edit its title, timing or transition.
3. Click **生成** (Generate) to save a new cut. Use **匯出** (Export) to download it.

<details>
<summary>Try the Orbit example without a recording</summary>

Stop Studio with `Ctrl+C`. Run these commands from the repository root using an empty output directory.

```bash
pnpm afterbuild demo orbit ./dist/orbit-demo
pnpm studio ./dist/orbit-demo/output/startup/run-*
```

Afterbuild clicks **Next palette** in the [sample app](examples/orbit/) and checks that **Sunset** appears in the video. Select shot 3 in Studio to edit the result.

![Afterbuild Studio with the third shot of the Orbit demo selected, its title and duration on the left, and the storyboard and audio waveform below.](docs/images/studio.png)

</details>

## Features

| Feature | What you can do |
| --- | --- |
| Capture | [Automate clicks and typing](skills/afterbuild/references/project.md) in a local web app or compare two Git revisions. |
| Editing | Choose a visual style, adjust cuts and move text or images in [layered projects](skills/afterbuild/references/layers.md). |
| Audio | Generate music, sync cuts to your own track or add [narration](skills/afterbuild/references/project.md#music-and-narration) in English or Mandarin. |
| Local AI | Use an [optional model](MODEL-PACK.md) to plan shots from a brief and check text readability in sampled frames. |
| [Codex plugin](plugins/afterbuild/README.md) | Open a shot, request an edit and check render progress in chat. |
| Export | Save a 1080p MP4, SRT captions or a DaVinci Resolve timeline (OTIOZ). Use the CLI for GIFs and vertical or square videos. |
