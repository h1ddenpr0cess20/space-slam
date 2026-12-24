# Space Slam

Baseball in deep space. Captain Claude stands on an asteroid in a pinstriped pressure suit and bats against a satellite that pitches. Hit the ball well enough and it goes out as a comet; hit something with it hard enough and that something comes apart.

Built on [madness-engine](https://github.com/h1ddenpr0cess20/madness-engine). It needs a browser with WebGL 2.

## Playing

A ball goes out the way it came in, just over the satellite, so where the satellite is is where you are aiming.

- **Remote**: you fly the satellite, anywhere round the asteroid and nearly to straight overhead, and call for each pitch. The captain turns to face it.
- **Auto**: it roams the sky by itself and throws when it is ready. You turn the captain to face it in time.

| | Mouse and keys | Touch | Gamepad |
| --- | --- | --- | --- |
| Fly the satellite (remote), or turn (auto) | drag, WASD or arrows | drag | left stick |
| Call for the pitch (remote) | click, Space | tap | face button |
| Swing | click the ring as it closes, Space | tap the ring | face button |
| Steer the ball in flight | move the mouse, WASD or arrows | drag | left stick |
| Skip ahead | click twice in flight | tap twice | face button |

`B` changes bats, `M` changes between remote and auto, `Esc` or `P` pauses.

Timing decides how hard it is hit. Clean hits fill the Nova meter, and a full one supercharges the next contact, enough to reach and break anything in the sky. There are three sectors of seven pitches, each with planets, stations, scoreboards, comets, pulsars, black holes and galaxies on every side, from 150 thousand to 9.5 million kilometers off. What holds stays cracked, and is easier to break the next time.

### Bats

| Bat | |
| --- | --- |
| Maraging steel | Good at everything |
| Titanium | A wider timing window, a little less power |
| Inconel | Fills Nova much faster |
| Tungsten | The most power, the narrowest window |
| Nuclear | Far too much power. Unlocked by breaking 12 things, over all your games |

## Working on it

```bash
npm install
npm run dev      # http://localhost:5180
npm test         # the rules
npm run build    # dist/, which can be served from anywhere
```

- `src/game.js` runs the game and its camera; `src/rules.js` is what a swing is worth, `src/sectors.js` what is in the sky, `src/bats.js` the bats.
- `src/planets.js` and `src/things.js` are what can be hit, and how each comes apart. `src/ball.js` is the ball and its comet, `src/satellite.js` the satellite and its field, `src/fx.js` sparks, ribbons and blasts, `src/film.js` the finish of the picture.
- `src/captain-data.js` is the captain, baked from the engine's `createSpaceman`: his meshes, and the frames of his stance and swings at three heights. `npm run bake` makes it again (it needs Playwright with a Chromium).
