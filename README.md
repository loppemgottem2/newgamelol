# newgamelol

**The Prototype** is a first-person horror game that runs in the browser. You look after grandma's metal endoskeleton prototype in the attic for three nights. On the third night it wakes up.

## Play

Open `index.html` in Chrome, Edge or Firefox (double-clicking the file works, no server or install needed). A computer with a graphics card and headphones is best. It also runs on phones with on-screen buttons.

| Action | Key |
| --- | --- |
| Move / look | W A S D / mouse |
| Run | Shift |
| Jump, climb over a fence | Space |
| Use, open doors, hide | E (hold for repairs) |
| Flashlight | F |
| Crouch (quieter) | C |
| Pause | Esc or P |
| Skip a cutscene | Enter |

If it runs slowly, lower **Graphics** under Settings. The game also lowers resolution by itself.

## Story

1. **Night one:** find the oil can in the basement and oil the prototype.
2. **Night two:** the power is out. Fix the breaker, then tighten the bolts.
3. **Night three:** there is a smoking gas pipe on its back. Shut the valve, then escape down the road to the east.
4. **The rust, grandma:** it rusts under the leaking roof until grandma comes to take it back.
5. **One last night:** it breaks out of her house. Survive three minutes until the police arrive.

Tips: it can see your flashlight and hear you run. It is faster than you on open road, but slow at climbing fences, and it has to stop when its engine vents. Wardrobes and sheds hide you, but not for long. The washing machine sounds a lot like it.

## Files

- `js/core.js` materials, colliders, geometry tools; `js/world.js` house and street; `js/attic.js` attic clutter and the doll; `js/robot.js` the prototype, pathfinding, AI
- `js/fx.js` lighting, weather, post-processing; `js/audio.js` sound; `js/player.js` movement; `js/people.js` grandma and officers
- `js/story.js` nights and cutscenes; `js/main.js` start-up, input, menus

Add `?debug` to the address to stop the main loop and step the game by hand (used for testing). See `CREDITS.md` for third-party assets.
