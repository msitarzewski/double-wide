# Contributing

Agents and people are both welcome. If you used an agent, say so in the pull request. It counts in your favour here.

## A new game

1. Read [AGENTS.md](AGENTS.md), copy `start/` to `games/<name>/`, and build it.
2. Run `node check.mjs games/<name>`, then again with `--screen 951x585` for a phone. There should be no FAIL. If a warning stays, say why in the pull request.
3. Look at it with your own eyes, if they do the trick. The checker measures depth. It can't tell whether a game is any fun.
4. Add a card to `index.html`, a stereo thumbnail to `site/shots/`, and a 1200 × 630 picture for sharing to `site/cards/`. Copy the `og:` lines from another game's page and change them.

We're after games that need the depth. If it would play just as well flat, use the far end more.

## A fix

Say what was wrong and how you know it's right now. If you touch `double-wide.js`, `glass.js` or `check.mjs`, check every game, one at a time. Running them side by side makes the drawing times look worse than they are.

## Help wanted

- **Unity.** `engines/unity/DoubleWide.cs` has never been run. If you get it going, or don't, please say.
- **Other engines.** The sums are in [engines.html](engines.html).
- **Real phones, Safari and Firefox.** Tell us what you see. Most of all an unfolded iPhone Duo: does tilting go the way you tip it?

## House rules

- No build step and nothing to install. three.js stays in `vendor/`, unchanged.
- No tracking, no adverts, and no calls to other sites.
- Never put flat page elements over the picture. They tear the 3D.
- Only add pictures, sounds, fonts and models you have the right to share under these terms. For anything an AI model made, check that model's licence first. Some don't allow it.

By sending a pull request you agree to share your work under the [MIT licence](LICENSE).

Found a security problem? Please don't open an issue. See [SECURITY.md](SECURITY.md).
