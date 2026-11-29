# Tumbleworks — 3D Physics Sandbox

Build it. Break it. Build it better.

Tumbleworks is an original 3D physics sandbox game that plays offline in a
desktop browser from its own static files. Stack beams, blocks, planks, balls
and wheels on a grid, pin parts together with joints, then test your creation
with wrecking balls, bombs, wind gusts and earthquakes. Beams snap when they
take a hard hit, towers wobble, and everything tumbles with real gravity.

## How to play

- Pick a part from the toolbar (keys 1 to 0), move the mouse over the ground,
  press R to rotate the ghost, click to place. Parts snap to a half-metre grid.
- Drag a part with the Move tool to shove it around. Pin two parts together
  with the Pin tool: click the first part, then the second.
- Break things: drop a wrecking ball (8), plant a bomb (9), call a wind gust
  (G), or shake the ground with a quake (Q).
- Challenges (right panel): Bridge trial — span the gap and hold the load
  crate; Tower trial — reach the gold line and survive the quake; Knockdown —
  flatten every target crate with three wrecking balls.
- Camera: drag empty space to orbit, scroll to zoom, middle-drag to pan.
  Space pauses, Ctrl Z undoes, S saves your build, L loads it back.

## Run it

```
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network requests:
Three.js and cannon.js are vendored under game/vendor, and every sound is
synthesized live with WebAudio.

## Layout

- game/index.html — page and HUD
- game/src/main.js — boot and game loop
- game/src/scene.js — Three.js scene, lights, ground, particles
- game/src/physics.js — cannon.js world and part definitions
- game/src/parts.js — part registry, joints, undo, save/load
- game/src/tools.js — toolbar tools and placement
- game/src/challenges.js — bridge, tower and knockdown trials
- game/src/controls.js — orbit camera and mouse picking
- game/src/audio.js — synthesized sound effects
- game/src/shots.js — deterministic screenshot scenes (?shot=name)
- game/src/ui.js — HUD wiring

## License

MIT
