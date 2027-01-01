# Monkey Roll

Monkeys in balls: tip the floor, roll to the goal. For one player, or up to twelve over the internet, with no server of
our own. Cel-shaded, in three.js (WebGPU, or WebGL 2 where there is none).

    npm install
    npm run dev        # http://localhost:5181
    npm test           # physics, every stage rolled by a bot, the match's rules, a twelve-player session
    npm run build      # dist/: a static site, for any host

With the dev server running, over the real network: `node tools/two-players.mjs` plays two windows against each other,
`tools/join-late.mjs` joins in the middle of a stage, `tools/hosting.mjs` checks the host's options, bans and handing over. `tools/phone.mjs` checks the phone
layouts and sticks, without a window.

## Playing

WASD or the arrows roll, the mouse looks: click the picture to give it the mouse, Esc to get it back. Or a gamepad's two
sticks: A jumps, B or X boosts, View starts over, LT held talks, Start is the menu, and the D-pad or the stick with A and B goes through the menus (in the lobby the sticks roll about, so there the D-pad has the panel). The menu's **Controller** changes the buttons (`game/pad.js`, `ui/pad-ui.js`) and sets the rumble:
the heavy motor for falls, knocks and mines, the light one while speed shakes the picture (Chrome, Edge, Safari on a Mac; not Firefox). `tools/pad.mjs` plays with a pretend one, on Linux. A phone always shows the game wide, however it's held (`ui/sideways.js`: the game in a frame, turned a quarter; `tools/sideways.mjs` checks it), and locks it so where the browser can. On a phone or tablet two sticks appear on the screen (left rolls, right looks), with jump and boost by the right thumb
if the host allows them. R starts over (on a phone ↺, at the top): alone the whole
level, clock and all; with others you're back at the start, and it counts as a fall. A phone goes full screen with the first
tap (the menu has a switch; an iPhone only does from its Home Screen: Share, Add to Home Screen). The menu also has
**Tilt the phone to turn**: tipped like a steering wheel (`game/tilt.js`; on to start with, where the phone gives it, and only on https; an iPhone asks first), and with it **Tilt to roll forward and back**: the phone is the floor, level being however it's held as a stage starts; its sliders set how strongly, and how far to tip for all of it, and the sticks can be put away (jump and boost go in their place). The screen stays on meanwhile (`ui/awake.js`). On a phone the ball turns with the view, as in Fall Guys (`game/steer.js`), instead of sliding on the old way. The menu can install the game as an app where the browser offers it. **View tilts as you steer** makes the camera lean less, or (all the way left) not at all, for whoever it makes sick. A small picture by each name shows what they play with. Hold T to talk, Enter to type, Esc for the menu.
The chat is kept in the browser, for the last game, for 12 hours. Out of a stage or done with it, a left click watches the next player, a right click the one before (a tap on either side of a phone). **Host a game** gives a code and an invite link; everyone rolls about in the
playground while the host picks the course (all of it, or just one level; or a random mix of stages from all of them), the time and lives a stage (no limit to start with), whether balls bump
each other, whether there's voice chat, and the extras: a jump or super jump (Space, a pad's A) and a boost every 4 seconds
(Shift, a click while the mouse is held, a pad's X or B).

The host's ••• next to a name: make them host, kick (they can come back with the code), or ban (they can't, until let back in).
When the host leaves, whoever joined first is host, and the game goes on.

**Open games.** A game is private (its code gets you in) until the host switches it to public in the lobby. Then it's in everyone's *Find a game*,
with its name, players and what's being played, and *Quick game* joins one, or starts one if there's none. Voice starts off in a public game, and anyone
can mute anyone. Only games of the same build are listed (`net/lobbies.js`, over Netlib's own lobby list), and a code only gets the same build in: whoever is older is told to reload; `tools/lobbies.mjs` checks all of it in two windows.


Points for a stage: 100, 80, 65, 50, 40, 30, 20, 10 by place, one for each second left, ten a banana (a bunch is ten
bananas). Each banana can be taken once. Once someone's in, the rest have at most 30 seconds.

## How it works

- **Nobody's ball lags for them.** Each player's machine moves its own ball (`game/physics.js`) and sends where it is 30
  times a second; the others are drawn where they'd be by now (`net/link.js`).
- **The match is shared** (`game/match.js`): the stage, the clock, the bananas, the points. One machine runs it and hands it
  over when that player tabs out (`net/session.js`, from cel-coop). The host can change too, by choice or because they've gone:
  the first who joined takes over once nobody can see the old one. A ban goes by a tag kept in the player's browser, so
  clearing its storage gets round it: enough among friends. Moving parts follow
  the match's clock, so they're in the same place for everyone.
- **Bumps** (`game/bump.js`): each side takes its own half of a knock and tells the other, who takes it unless it
  has just felt it itself. Tested up to 180 ms apart.
- **Voice** (`net/voice.js`) goes straight between the players over the same connections. Each picks push-to-talk, always
  on or off in the menu, and can mute anyone. Browsers only give out the microphone on https or localhost.
- **It trusts the players:** a machine says for itself when its ball is through the goal. Fine among friends.
- **Stages** (`game/levels.js`) are put together from pieces (`game/stage.js` lists them). To add one: add it to a course
  with a `route` for the bot, and `npm test` says whether it can be finished.
- **Loops** (`S.loop`) are track the ball really rolls round: it keeps its speed and is steered along the way, and needs about
  20 m/s for a 4 m one, so a speed pad (`S.boost`) comes first.
- **Shapes** (`game/cut.js`): hearts, stars, flowers, monkeys … cut out of floors and walls; the ball falls in, or fits through.
- **Spirals** (`S.spiral`): a ribbon that turns like a screw and carries the ball along, with lollipops to roll through.
- **Haunted floors** (`S.slab`, `KIND.spook`): down is into them, whichever way they face, and any other floor puts it right again.
  The ball carries a frame of its own (`physics.js`), and the camera and the steering turn with it. `S.button`, `S.part`: gates and
  bridges that open for whoever pressed the button, till they fall. `S.ghost`: only there to be rolled through.
- **Unseen roads** (`S.unseen`): as solid as any, not drawn. `S.candle`, or a path's `candles`: what lights along them near the ball (`candle-view.js`).
- **Coaster pieces** (`game/track.js`): drops, banked turns, loops and corkscrews, each going on from where the last ended.
  A course can have its own `gravity` (Outer Space: 0.4).
- **Track to ride** (`KIND.ride`, on a path or a pipe): above 10 m/s the ball is held to it, up walls and over ceilings. Tipping
  steers across the track, the camera leans over with it, and too slow means falling off.
- **Speed effects** (`render/speedfx.js`, from cel-coop): on a boost or very fast, a wider view, blurred edges, speed lines and
  afterimages. They can be turned off in the menu, and are to start with where the system asks for less motion.
- **Mines** (`game/mines.js`, `S.mine` in a stage): whoever touches one tells the others, and each machine throws its own ball.
  Mines close together go off one after another, and are back after eight seconds.
- **Fans** (`S.fan`, `S.gust`; `blown` in `game/physics.js`) take the ball along their stream: one in the floor blows it up to float at a
  height, a standing one pushes it on or carries it over a gap. `render/wind-view.js` draws the wind. A tornado (`S.tornado`) takes
  the ball round it and up, and lets go toward the next deck.
- **Holes** (`game/cut.js`) are cut with three-bvh-csg as a stage is built: `holes: [ … ]` on a box, disc or wall.
- **Pieces that overlap** at the same height get a layer each, drawn that bit nearer the camera, so they don't flicker.
- **The land** round a stage (`render/land.js`) is made up from noise, only to look at; `render/themes.js` has the colours.

`game/name.js` holds the game's name, the most players, and its id on Netlib (Poki's peer-to-peer matchmaking).

## The music

`game/music.js` plays one song for the title and the lobby and one for each course's land. `tools/make-music.mjs` makes
`public/music` from the downloads, all equally loud. By their file names, the songs and who made them are:

| Where | Song | By |
| --- | --- | --- |
| Title, lobby | Monkey Game | danyvin |
| Meadow | The Mountain (Retro Game) | not given |
| Canyon | El Frontier Desperado | turning_pages |
| Snowy Peaks | Castle in the Mist (Magical Orchestral) | geoffharvey |
| Jungle | Drum and Bass Jungle | echoes_of_lumen |
| Mushroom Hollow | Lofi Midnight Club | alex-morgan |
| Breezy Hills | Aurec House | not given |
| Outer Space | Spaceship Arcade Shooter | serhii_kliets |
| Carnival | Circus | music_for_videos |
| Candy Land | Candy Bubbles | 51703654 (a number is all its file name gives) |
| Sky High | Dangerous Love (Eurobeat) | ztmusic |
| Monkey Casino | Upbeat Jazz | aurec |
| Haunted House | Haunted Halloween | nastelbom |

## The models

The monkey and Snailcat are drawn by code: `render/creatures.js`, smooth shapes in flat colours with their faces painted on by
sums, which is why any part of them can take another colour cleanly (which parts: `fur` in `game/characters.js`; who chose what:
`game/looks.js`). They hang on the bones of the models they had at first and move by those models' eight animations, kept as whole
numbers in `render/clips.js` (made by `tools/make-moves.mjs`, which takes the old models out of this repository's past). Which
animation plays when: `render/moves.js`. On the dev server, `tools/creatures.html` shows them by themselves, and
`tools/portraits.mjs` makes their small pictures for the menus. Another character: shapes in `creatures.js`, moves in `clips.js`,
and a line in `game/characters.js`.

The ball, `public/models/ball.glb`, is made by `tools/make-models.mjs`. Meshes are packed with Draco, and pictures, if any, should be
KTX2, which stay compressed on the graphics card (`npm test` checks). three's decoders are copied next to a build by
`vite.config.js`. **Who made the packs the ball and the animations come from, and on what terms, isn't recorded here yet.**
