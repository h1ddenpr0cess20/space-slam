# Space Slam

Baseball in deep space. Captain Claude stands on an asteroid in a pinstriped pressure suit and bats against a satellite that pitches. Hit the ball well enough and it goes out as a comet; hit something with it hard enough and that something comes apart.

Built on [madness-engine](https://github.com/h1ddenpr0cess20/madness-engine). It needs a browser with WebGL 2.

## Playing

A ball goes out the way it came in, just over the satellite, so where the satellite is is where you are aiming.

- **Remote**: you fly the satellite, anywhere round the asteroid and nearly to straight overhead, and call for each pitch. The captain turns to face it.
- **Auto**: it roams the sky by itself and throws when it is ready. You turn the captain to face it in time.

| | Mouse and keys | Touch | Controller |
| --- | --- | --- | --- |
| Fly the satellite (remote), or turn (auto) | drag, WASD or arrows | drag | stick or D-pad |
| Call for the pitch (remote) | click, Space | tap | A, X or RT |
| Aim the bat in the strike zone | mouse or arrows | tap where the ball will cross | right stick, or either once it has thrown (remote); hold LB for faster |
| Swing | click as the ring closes, Space | tap | A, X or RT |
| Steer the ball in flight | move the mouse, WASD or arrows | drag | stick or D-pad |
| Skip ahead | click twice in flight | tap twice | A |
| Change bats | B | | LB, RB |
| Locker | L | | Y |
| Remote or auto | M | | View |
| Pause | Esc, P | | Menu |

A controller works every menu too: the stick or D-pad moves, A chooses, B goes back, LB and RB change pages. It shakes with each hit, unless that is turned off in Options.

Before you swing, put your ring on the ball in the strike zone grid. Off the middle of it is a weaker hit, and well off it is a miss. Easier levels draw your aim part of the way; Cosmic does not.

Timing decides how hard it is hit. Clean hits fill the Nova meter, and a full one supercharges the next contact, enough to reach and break anything in the sky. There are three sectors, each with planets, stations, scoreboards, comets, pulsars, black holes and galaxies on every side, from 150 thousand to 9.5 million kilometers off. What holds stays cracked, and is easier to break the next time.

### Levels, medals and the locker

There are four levels: Rookie, Pro, All-Star and Cosmic. Each throws faster than the last, and opens with a medal at the one before.

The locker has bats, suits, comets, balls and force fields. Some are there from the start; the rest open with lifetime numbers (hits, perfect hits, things shattered, rocks burst, Nova hits, games, gold medals, the longest ball), which are on the Stats page. It is all kept in the browser's local storage.

| Bat | | Opens with |
| --- | --- | --- |
| Maraging steel | Good at everything | |
| Titanium | A wider timing window, a little less power | |
| Inconel | Fills Nova much faster | 15 perfect hits |
| Tungsten | The most power, the narrowest window | 15 things shattered |
| Nuclear | Far too much power | 50 things shattered |

### Options

Pitches in each sector (10, 15 or 25), the strike zone grid, slow motion, sound levels, aiming speed and direction, vibration, camera shake, flashes, streaks at speed, and how finely it is drawn.

## Working on it

```bash
npm install
npm run dev      # http://localhost:5180
npm test         # the rules
npm run build    # dist/, which can be served from anywhere
```

- `src/game.js` runs the game and its camera; `src/rules.js` is what a swing is worth, `src/sectors.js` what is in the sky, `src/bats.js` the bats, `src/progress.js` the levels, the locker and the save.
- `src/input.js` and `src/gamepad.js` are the controls, `src/menu.js` the menu, `src/ui.js` the rest of the page.
- `src/sky.js` paints each sector's sky.
- `src/planets.js` and `src/things.js` are what can be hit, and how each comes apart. `src/ball.js` is the ball and its comet, `src/satellite.js` the satellite and its field, `src/fx.js` sparks, ribbons and blasts, `src/film.js` the finish of the picture.
- `src/captain-data.js` is the captain, baked from the engine's `createSpaceman`: his meshes, and the frames of his stance and swings at three heights. `src/captain-suits.js` has his other suits. `npm run bake` makes it again (it needs Playwright with a Chromium).
