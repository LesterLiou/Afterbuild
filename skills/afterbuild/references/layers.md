# Editable local compositions

For an ordinary Afterbuild run, open `afterbuild studio "$RUN"`. For a custom film, keep its original layout code and expose the parts the editor should control. A flattened MP4 alone cannot recover these layers.

## Prepare the source

```text
project/
  scripts/editable.jsx
  studio-layers.json
  cut/                       ← RUN
    media/team.png
    output/timeline.json
    output/promo.mp4
    output/captions.srt      (optional)
```

Use the full Afterbuild timeline. Keep its name, fps (integer 12–60), bpm, duration in frames, layout, shot timing, captions, credits and other fields. Shots start at frame zero and run consecutively. Each has a `kind`, a `from` frame and at least two `frames`. The finished 1920 × 1080 MP4 must match this timeline and contain the AAC mix. A file named after `film.name` with the extension `.mp4` takes precedence over `promo.mp4`. Put only the required media in the flat media directory.

## Describe the controls

In `studio-layers.json`, define an array per shot kind. Give different kinds to shots that need different initial values. Each kind needs a text field with key `title`. Use distinct keys starting with a letter and containing up to 48 ASCII letters, digits or underscores. Image values are local PNG, JPEG or WebP filenames. Bounds are the original selection boxes in pixels on the 1920 × 1080 canvas.

```json
{
  "cover": [
    {"key":"title","type":"text","label":"主標題","value":"Coastal survey","lines":2,"maxLength":64,"x":100,"y":182,"width":760,"height":266},
    {"key":"subject","type":"image","label":"照片","value":"team.png","x":910,"y":140,"width":900,"height":800}
  ]
}
```

## Connect the renderer

Keep the local JSX entry self-contained. Studio copies it into its own directory, so imports relative to the old project will break. Use the installed React and Remotion packages. Register a 1920 × 1080 composition named `Promo`. Use `calculateMetadata` to set fps and durationInFrames from `props.film.fps` and `props.film.duration`. Place each shot in a Sequence at `s.from` lasting `s.frames`. Use shot-local time and `s.originalFrames` when adapting motion to changes in length.

Bind each text or image element to its named value. For example, in a component that receives shot `s`, with `Img` and `staticFile` imported from Remotion, use this pattern.

```jsx
function Cover({s}) {
  function box(key, left, top, width, height) {
    const {x = 0, y = 0, scale = 1} = s.transform[key] ?? {};
    return {
      position: 'absolute', left, top, width, height,
      transformOrigin: 'center', transform: `translate(${x}px, ${y}px) scale(${scale})`
    };
  }
  return <>
    <div style={{...box('title', 100, 182, 760, 266), fontSize: 70,
      color: s.accent ?? '#49357c', whiteSpace: 'pre-line'}}>{s.layers.title}</div>
    <Img style={{...box('subject', 910, 140, 900, 800), objectFit: 'cover'}}
      src={staticFile(s.layers.subject)} />
  </>;
}
```

Implement the selected transition inside its own shot. Studio passes `cut`, `fade`, `slide`, `wipe`, `flash`, `scan` or `glitch` through `s.transition`. Honor optional `s.accent` colors and test long labels at the declared line and length limits. Keep media local. Treat edited strings as text.

## Register and check

Read the renderer and its imports first. Registration explicitly trusts executable local code. The browser can change exposed values but cannot supply an entry point. Studio checks the saved renderer's SHA-256 digest before rendering.

```sh
RUN=/path/to/project/cut
afterbuild register "$RUN" --trust-renderer --name "Coastal survey"
afterbuild studio
```

Use the printed film link. Compare each layout at rest against the original, drag a layer, replace a picture, preview a frame and save a new version. Reopen the new cut and check the edited shots, adjacent cuts, captions and audio. Re-register after changing the source renderer or schema. Keep the private source and the Studio library in `dist/studio/` out of version control.

Studio preserves the rendered mix. Caption-only revisions reuse the original streams. When a revision changes total duration, Studio adjusts the original mix to fit. Keep each edited shot between 1 and 120 seconds and the film within 50–200% of the source duration. Resolve exports contain the composed shots and one mix. Keep the original project for further layer edits.
