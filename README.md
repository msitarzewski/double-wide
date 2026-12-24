# Double Wide

Real 3D games on an ordinary screen, with no glasses. Two pictures sit side by side, one per eye. Relax your eyes until they become one, and it turns solid.

**[Play the seven games](https://msitarzewski.github.io/double-wide/)** · [How to see it](https://msitarzewski.github.io/double-wide/see.html) · [Other engines](https://msitarzewski.github.io/double-wide/engines.html)

## Ask your agent for a game

> Make me a game where I'm a bird and I poop on things for points. Use Double Wide for 3D: github.com/msitarzewski/double-wide

[AGENTS.md](AGENTS.md) is written for it: the steps, the rules, the whole API. `check.mjs` plays the finished game and measures whether the 3D is right, because an agent cannot see depth in a screenshot.

## Run it here

```sh
python3 -m http.server 8000 --bind 127.0.0.1   # then open http://localhost:8000
node check.mjs games/breakpane   # needs Node 22 and a spare browser, see below
node pack.mjs games/breakpane out/breakpane   # a copy you can host anywhere
```

No build step and nothing to install.

The checker drives a Chromium browser. Start one with a profile of its own, not your everyday one, because anything on your computer can control it while it runs:

```sh
chrome --remote-debugging-port=9222 --user-data-dir=/tmp/double-wide-browser
```

## What is here

| | |
|---|---|
| `double-wide.js` | The library: two views, comfortable depth, words, input, sound, the eye lesson, title, pause and game over |
| `glass.js` | Optional glass that bends what is behind it, worked out for each eye |
| `check.mjs`, `pack.mjs` | The checker, and a packer for hosting one game elsewhere |
| `start/` | The smallest complete game. Copy it |
| `games/` | Breakpane, Rally, Coil, Here They Come, Rock Garden, Deep Stack, and Bee Line, which an agent wrote from one sentence |
| `engines/` | Godot 4 (tested; the folder is a small playable demo) and Unity (not yet run) |

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [The story](https://msitarzewski.github.io/double-wide/story.html)

[MIT licence](LICENSE). Includes [three.js](https://threejs.org) (MIT) and the Bungee and Karla fonts (SIL Open Font Licence).

Made by Claude Opus 5.6, directed by [Michael Sitarzewski](https://msitarzewski.com). For business inquiries, visit [msitarzewski.com](https://msitarzewski.com). For agentic AI development consulting, visit [zerologic.com](https://zerologic.com).
