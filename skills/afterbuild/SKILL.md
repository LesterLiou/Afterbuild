---
name: afterbuild
description: Make a short product promo or launch film from a working app, a local demo or supplied recordings. Plan the story for its audience and brand, record real actions, edit, compose a local score, review and correct the cut. Use for Afterbuild Studio, local voiceover, Git release demos, DaVinci Resolve timelines, app demo videos, 產品宣傳影片、自動拍攝、剪輯、分鏡、轉場、配樂與審片。
---

# Afterbuild 1.4

Resolve the installed Afterbuild CLI with `afterbuild --version`. In a source checkout run `node scripts/afterbuild.mjs` from the repository root. Read [the project format](references/project.md) before writing a brief or shot list.

1. Inspect the actual product, the intended audience, the problem it solves, a visible action and a verifiable result. Adapt copy, pacing, palette, typography and shot structure to the project. Treat the bundled examples as examples only. Follow an explicit style preference. Otherwise recommend a style based on the brief, then check the fit against the UI. Use the viewer's language. Use 24 seconds at 16:9 when unspecified.
2. Work in an empty film directory P outside the product source. Start with `afterbuild init "$P" --brief brief.json`. For existing footage append `--input path/to/clip.mp4`. Review direction.json and replace generic copy, timing and framing in film.json. Preserve the original application and footage. Native apps need a local web view or a supplied recording.
3. For a live demo inspect the local UI, confirm selectors, use an isolated local server and sample data. Check capture.json before running it. Actions execute for real. Avoid transactions, messages, real accounts, credentials and private records. Set replaySafe only for a verified repeatable demo. Avoid uploads, paid services and publishing. Use local synthesis or music the user has rights to use.
4. For new capture run `afterbuild create "$P" --recapture --draft`. For existing media omit --recapture. Check the printed run directory, review.json, output/preview-board.jpg, first three seconds, cut boundaries and end frame. Check for unreadable text, hidden controls, false claims, private data, missed clicks, cropped marks and unsatisfying pacing. Inspect the actual action and result. The local English OCR and audio/visual checks cannot judge the narrative or verify Chinese copy. Never bypass a failure to mark a film passed.
5. Reuse a good draft run directory as input to `afterbuild create "$RUN"` for a full render. Inspect output/promo-board.jpg, the named MP4, audio, captions, warnings and the final report. Deliver an absolute path to the named MP4, sources and limitations. Preserve media, timing, credits and stems. Do not publish.

When requested, use afterbuild resolve RUN on a full render. Deliver Afterbuild.otioz with captions.srt as a separate file. Use --clean to replace demo shots with uncropped clean takes only after checking privacy. Explain that motion graphics are rendered into the composed version. Distinguish OTIO verification from a real Resolve import. Use resolve-status before any optional Studio API import, require an explicitly selected open project, and never buy or activate Studio.

For a release film, use afterbuild changes EMPTY --repo CHECKOUT --from REF --to REF. Inspect changes.json and verify one visible change. In another empty directory run it with --recipe for matched before/after demos. Prefer a static folder or a verified local URL. Check commands before --launch. Keep README snippets and GIFs local until publication is explicitly authorized.

## Editable films and the local plugin

If the user names a film already in Studio, look it up with the Afterbuild plugin before creating a new project. Read the shot and its layers. Link to the selected shot or submit only the requested changes, wait for the job and inspect the saved version. The local plugin uses Studio on port 4173. If the plugin isn't loaded, the CLI and the local web editor work independently.

For custom compositions, use the [layer format](references/layers.md). Bind the actual visible copy, pictures, color and position to the shot. Preserve the original file and editable source. Inspect the renderer and any imports before registering local code. Open the returned Studio link, render an edited preview and verify the original stays available. A rendered MP4 alone cannot supply the original layers.

Start with visible actions and results. Keep the author's language, exact numbers and names. Use a recording for the opening when that gives the viewer context. Skip stock slogans, decorative charts, simulated results and automatic calls to action. A film can end when the important action finishes. Follow the user's choice of style without imposing another project's identity.

## Studio handoff

For interactive editing, run afterbuild studio "$FULL_RUN" --add "$UPDATE_RUN" and provide the printed loopback URL. Each argument is a run containing output/timeline.json and a rendered MP4. For changes, use the printed run inside the release directory. Open a full render when available. A draft requires a full render on the first edit. In the editor pick the shot, keep 單鏡修改, and enter a specific instruction such as 第三幕縮短一秒，換成閃白轉場. Use quoted copy for 標題、字幕、旁白. The local parser recognizes these bounded commands, not arbitrary creative direction. A style change triggers a full render. Compare versions before delivery. Never change the original source application for a promo.

For local AI, use AI 導演 in Studio. Check the proposed shot, time, copy and transition before applying it to a new version. The default local backend uses optional Qwen3.5 0.8B GGUF weights. No cloud fallback. Use the offline rules option for explicit edits or when models are absent.

For a recording, use 新增影片 → AI 規劃分鏡 with a verified product brief. For a completed film use 重排全片. Compare the focus, removed sections, duration and copy with the original. Highlights can shorten the film. Input descriptions do not verify the contents of an uploaded clip.

Use afterbuild critique RUN or AI 導演 → 審片與修正 to review mid-shot images with the local visual model. Each shot also has three contrast samples. Use --provider template for measurements alone. When a corrective edit is desired, --fix renders a new cut once and compares before/after findings in visual-review.json. Keep originals. Distinguish model guesses, technical pass/fail, skipped checks and remaining manual concerns. Zero automatic fixes does not establish narrative quality or textual accuracy. Do not upload the optional model pack or local media with source releases.
