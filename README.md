# Monkey Roll

Monkeys in balls: tip the floor, roll to the goal. For one player, or up to eight over the internet, with no server of
our own. Cel-shaded, in three.js (WebGPU, or WebGL 2 where there is none).

    npm install
    npm run dev        # http://localhost:5181
    npm test           # physics, every stage rolled by a bot, the match's rules, an eight-player session
    npm run build      # dist/: a static site, for any host

`node tools/two-players.mjs` (with the dev server running) plays two windows against each other over the real network.

## Playing

WASD or the arrows, a gamepad's left stick, or a thumb dragged on a phone. Q and E (or a mouse drag, or the right stick)
turn the view. Enter chats, Esc is the menu. **Host a game** gives a code and an invite link; everyone rolls about in the
playground while the host picks the course, the time a stage, and whether balls bump each other.

Points for a stage: 100, 80, 65, 50, 40, 30, 20, 10 by place, one for each second left, ten a banana (a bunch is ten
bananas). Each banana can be taken once. Once someone's in, the rest have at most 30 seconds.

## How it works

- **Nobody's ball lags for them.** Each player's machine moves its own ball (`game/physics.js`) and sends where it is 30
  times a second; the others are drawn where they'd be by now (`net/link.js`).
- **The match is shared** (`game/match.js`): the stage, the clock, the bananas, the points. One machine runs it and hands it
  over when that player tabs out (`net/session.js`, from cel-coop); if the host leaves, the game ends. Moving parts follow
  the match's clock, so they're in the same place for everyone.
- **Bumps** (`game/bump.js`): each side takes its own half of a knock and tells the other, who takes it unless it
  has just felt it itself. Tested up to 180 ms apart.
- **It trusts the players:** a machine says for itself when its ball is through the goal. Fine among friends.
- **Stages** (`game/levels.js`) are put together from pieces (`game/stage.js` lists them). To add one: add it to a course
  with a `route` for the bot, and `npm test` says whether it can be finished.
- **The land** round a stage (`render/land.js`) is made up from noise, only to look at; `render/themes.js` has the colours.

`game/name.js` holds the game's name, the most players, and its id on Netlib (Poki's peer-to-peer matchmaking).

## The models

`public/models` is made from two downloads by `tools/make-models.py` (Blender): "monkey-cartoon-cute-rigged" and
"gachapon-ball". **Their licences and authors aren't recorded here yet: check them, and credit the authors, before
publishing this.** The monkey's movements are code (`render/avatar.js`).
