# Afterbuild projects

The installed command is afterbuild. From a source checkout the equivalent is node scripts/afterbuild.mjs. Requirements are in the repository README. Use a dedicated directory per film. Preserve good takes by using create, which makes a new run under output/STYLE each time.

## Start from a brief

Run `afterbuild init "$P" --brief brief.json` with an empty P. Use this example only for the included Orbit app or adapt every field to the real demo.

~~~json
{
  "name": "Orbit",
  "category": "Design tool",
  "audience": "Illustrators",
  "tone": "Bright and playful",
  "style": "auto",
  "accent": "#6D31CE",
  "seconds": 8,
  "language": "en",
  "opening": ["Pick a mood.", "Get a palette."],
  "action": "One click changes the palette.",
  "result": "From blue hour to sunset.",
  "cta": "Find your colors.",
  "url": "http://127.0.0.1:43127/orbit/",
  "ready": "#switch",
  "steps": [{"click":"#switch"},{"text":"Sunset"}],
  "expectText": "Sunset",
  "replaySafe": true
}
~~~

Choose from minimal, racing, developer, cinematic, startup, cyberpunk or research. Direct style takes precedence, then tone, category, audience, description, and finally minimal. Use musicStyle for a separate score style. The output direction.json records the choice. A brief uses accent, and the corresponding film field is brand. Both use six-digit hex colors. Use language zh-TW for Traditional Chinese. If omitted, Chinese in the name or brief selects zh-TW. With a local recording replace url and steps with the CLI option --input FILE.mp4. Never mix --input with a live URL. Native desktop capture itself is outside this CLI.

Review the generated film.json and capture.json. The brief reserves marks action and result. Capture steps in a brief run after the action mark. A result mark and a hold follow. Customize the direct shot list for more complex demos. CLI-generated default titles are placeholders. Set per-shot expectText to an English phrase clearly visible inside the app window, or expectMotion to true only where a visible change must happen. Leave these out for still scenes. An expected phrase missing in both sampled frames is a failure. Auto-detected English opening text mismatches are warnings. Chinese OCR is not included.

## Review and delivery

Use create PROJECT --recapture --draft when recording or create PROJECT --draft with prepared media. The full render is create RUN using a successful run's corrected film.json and its media. A direct create PROJECT also works for a final render. Capture is opt-in. The first requested capture always executes real actions. Only set replaySafe true for a verified, isolated repeatable workflow. Limits are --retries 0 through 2, default 1, shared across edits and recaptures. Direct capture or all does one take and can replace its output, so reserve these for dedicated disposable directories.

Read RUN/review.json for repair decisions and all attempts. A failed report requires investigation. Inspect the board and sample critical transitions. Verify small type, meaning, claims, privacy, and the first three seconds manually even on pass. Per-shot motion and OCR are sampled estimates. Recheck a named export with afterbuild review RUN NAME-24s or a preview with afterbuild review RUN preview. To compare styles, run afterbuild gallery RUN with at least a title and a feature. All outputs remain local.

## capture.json

The URL argument overrides url. One run uses a fresh browser profile. Network requests to other origins are blocked. Use an isolated demonstration server whose assets, API and WebSockets share the same origin.

```json
{
  "url": "http://127.0.0.1:8080",
  "viewport": {"width": 1440, "height": 900},
  "dpr": 1.5,
  "ready": "#start",
  "steps": [
    {"mark":"launch","wait":600},
    {"click":"#start"},
    {"visible":"#result","timeout":10000},
    {"mark":"shown","wait":4200}
  ]
}
```

Use real locators, one interaction per step. Options are mark (timestamp at step start), visible, text (exact), click, center, key, fill or select with value, wait (milliseconds), snapshot (PNG basename), watch (array of text selectors sampled for ms milliseconds). This produces silent video, timestamped click positions and optional observed labels. Real playback timing is retained even if the source redraws irregularly. Screenshots and logs can include visible data. Review before sharing.

## film.json

The capture.json and film.json examples below pair into an eight-second draft. Make media/ before using just supplied clips. At 120 BPM, a 24-second film uses 48 beats. Shot beats may be fractional. A transition covers the cut without changing runtime.

```json
{
  "name":"Orbit", "style":"racing", "fps":30, "seconds":8, "bpm":120, "color":"#FD5543",
  "shots":[
    {"layout":"title","beats":4,"headline":["ONE CLICK.","ONE VIEW."],"size":190,"label":"ORBIT","tag":"PRODUCT DEMO"},
    {"layout":"feature","beats":8,"mark":"launch","click":true,"headline":["SEE IT CHANGE."],"tag":"LIVE DEMO","label":"PREVIEW","transition":"wipe","caption":"一鍵查看結果。"},
    {"layout":"end","beats":4,"headline":["Try Orbit."],"label":"DESKTOP","impact":true}
  ]
}
```

- The canvas is 1920 × 1080, preview is half resolution. Use short headlines, English uppercase or locally supported CJK. The font stack falls back to Noto Sans CJK TC. logo optionally points to a transparent local logo filename under media/. The template favors wide wordmarks. On light backgrounds set logoOnLight to original to keep the logo colors.
- title uses two lines and animated line art. When art is "route", provide a top-level route filename with JSON coordinate pairs for a wide line drawing. end uses a name or logo with one tagline. split uses two lines on a colored panel and a moving video crop. bigSize controls the first line, size the second. feature places a video and headline on the full stage. detail puts a short phrase alongside a crop. For detail, give headline as an array of lines for explicit line breaks. A focus value such as [0.72,0.35,0.055] animates a ring over a detail in the crop, with normalized center and radius relative to the window width. Check line wrapping and fit in the board.
- Video shots use media (basename under media/, default take.mp4), mark (optional source marker), offset (seconds relative to marker or video start), rate (positive playback speed), and click (animate first recorded click). Use constant-frame-rate MP4. box and move are initial and final normalized [left,top,width,height]. The window fills the chosen ratio, so keep the ratios similar. Avoid crossing a source cut unintentionally. Source audio is muted.
- For racing use cut, slide, wipe, flash, fade, scan or glitch. Other styles apply their own transition unless cut is specified. impact adds a bass drop. ticks lists beat offsets for click sounds. caption is optional and creates an SRT sidecar, independent of animated headlines. Set subtitleLanguage (e.g. zho) and subtitleTitle for optional MP4 soft captions. Both render and all deliver a named export with these selectable subtitles. Use export by itself to remux the latest timeline, output/promo.mp4 and output/captions.srt locally.
- An original score is composed from bpm, tonic (MIDI bass note, default 29), seed and drive (percussion intensity, default 1). To substitute a licensed track set soundtrack to a media basename, downbeat to the first strong beat in seconds, bpm to its known tempo and credit to a source and rights note. Use enough music to cover the cut. The editor locks shots to this beat grid, without estimating a variable tempo.
- Commands plan and score regenerate output/timeline.json or the mix and stems. The output MP4 includes the mixed audio. Review cue placement and readable hold time as well as technical checks.

## Music and narration

For a local melody add --composer neural. For an authorized track under media/ use --soundtrack BASENAME --credit NOTE --sync with create. Check output/beats.json for cut shifts, tempo confidence and potential repeated sections. A repeated section is only a candidate chorus. Use --voice auto, zh or en only when narration is requested. Each shot can supply narration, falling back to caption then headline. Use an empty string for a silent shot. Keep copy short, check pronunciation, and separate languages by shot. Install local voices once with scripts/install-voices.py. For audio-only revisions use afterbuild remix RUN and inspect the new audio.json and speech stem.
