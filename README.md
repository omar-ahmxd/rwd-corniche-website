# RWD Corniche — scroll hero

Scroll-driven construction sequence for **RWD Corniche**, Pantheon Road, Egmore, Chennai.
Scroll position is the timeline: the building goes up, day turns to night.

Static site. No build step, no dependencies, no framework.

```
index.html      the page — canvas scrubber, all logic inline
frames.json     manifest: filename + byte size per frame, clip boundaries
frames/         181 WebP plates, 1928x1072
serve.cmd       local preview (Windows)
serve.sh        local preview (macOS/Linux)
```

## Run it

It must be served over http — opening `index.html` from the filesystem blocks the
manifest fetch and the page will tell you so.

```bash
python -m http.server 8123     # then open http://localhost:8123
```

On Windows, double-click `serve.cmd`.

To test on a phone on the same network, bind to all interfaces and use the machine's
LAN address:

```bash
python -m http.server 8124 --bind 0.0.0.0
```

## How it works

Frames are drawn to a `<canvas>` and indexed by scroll position. It is **not** a
`<video>` element — scrubbing `video.currentTime` on scroll is unreliable across
browsers and seeks are not frame-accurate.

**One frame set serves every screen.** Rather than fitting the whole 16:9 plate into
the viewport, the page takes a window out of the plate matching the viewport's own
shape. On desktop that is full width with a few percent trimmed off the height; on a
phone held upright it is full height and about 40% of the width, letterboxed, with a
blurred copy of the same frame filling the space. No second export, no extra payload.

The window is anchored at 49% of frame width — where the tower sits, not the centre of
the picture. On a narrow screen that anchor decides whether the building is in shot.

It only ever crops width. Losing height would cost the roof crown or the stilted base.

## Two numbers worth knowing

Both are single constants, both are commented where they sit.

| what | where | effect |
|---|---|---|
| `.track { height }` | top of the stylesheet | scroll pace. 450vh ≈ 17px per frame. Lower is faster. |
| `PHONE_ZOOM_OUT` | top of `draw()` | how far back a portrait phone pulls. 1.0 fills the screen but shows only 28% of the frame; 1.55 shows 40% with bars. |

A 9:16 screen is 3.9x narrower in aspect than the plate, so on a phone more width can
only be bought with bars. There is no setting that gives both.

## Landscape

A button appears on touch devices held upright. On Android it goes fullscreen and locks
the orientation; iOS Safari permits neither, so there it asks the viewer to turn the
phone. Nothing is ever blocked — portrait renders on its own.

The orientation lock only lives as long as fullscreen does. Leaving fullscreen by any
route releases it and the phone snaps back, so the page watches for that and puts the
button back rather than stranding the viewer in the narrow crop.

## Before this ships

**Payload is 57.7 MB.** That is the honest number and it is too heavy for a public
hero — roughly 25 MB is the working ceiling. It is carrying full-resolution frames
because they were needed to judge quality, not because the hero needs them. Bring it
down by dropping frame count before resolution: scroll scrub needs to feel continuous,
not hit 24fps. Sampling every second frame halves it and is very hard to see.

**The tower is not RWD Corniche.** These plates are a generic tower in a generic
masterplan — eight-lane boulevards, an artificial lake, a cricket stadium. Kept
deliberately: the render quality was good enough to prove the pipeline. The real
building has two wings splaying in a shallow V, charcoal panels and twin open pergola
crowns, and the sequence has to be rebuilt from the as-built photography before this
reaches RWD.

**The middle third has a known defect.** The second clip was generated against a
superseded anchor whose massing does not match the finished tower, so the building
visibly sheds width as it clads. The corrected anchor exists; the clip needs
regenerating.

Production files, prompts and the anchor set live in the `rwd-img` repo.
