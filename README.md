# Wordle Studio

A warm, minimalist Wordle-inspired word game built with HTML, CSS and vanilla JavaScript.

## Features
- Classic mode with six guesses
- Daily challenge (same answer for a given date)
- 90-second Time Attack
- Local two-player Duel (pass-and-play on one device)
- Keyboard and on-screen input
- Statistics, win rate, streaks and guess distribution
- Achievements
- Sound toggle, responsive layout, animations and shareable result
- Local statistics saved in `localStorage`

## Alpha dictionary

For a fully local/offline dictionary, download `words_alpha.txt` from [the dwyl English words repository](https://raw.githubusercontent.com/dwyl/english-words/master/words_alpha.txt) and place it in this same folder as `index.html`. The game imports only five-letter entries for guess validation.

## Run locally
1. Open this folder in Visual Studio Code.
2. Install the **Live Server** extension if you do not have it.
3. Right-click `index.html` and choose **Open with Live Server**.

You can also use any static local web server.

## Deploy with GitHub Pages
1. Create a public GitHub repository named `wordle-studio`.
2. Upload `index.html`, `style.css`, `script.js`, and this README.
3. In the repository, open **Settings → Pages**.
4. Under Build and deployment, select **Deploy from a branch**, choose `main` and `/ (root)`, then save.
5. Wait for GitHub Pages to publish the site.

## Notes
- Secret answers come from a curated list of common five-letter words. Accepted guesses are expanded using the Alpha English dictionary (`words_alpha.txt`). The game first looks for `words_alpha.txt` beside `index.html`, then tries the original dwyl GitHub raw dictionary URL. If neither is available, it falls back to the built-in curated list.
- Duel is local pass-and-play, not internet multiplayer. Online multiplayer would need a backend/realtime service.
- Daily mode selects a deterministic word based on the current date in the browser.
- Statistics are stored in the current browser/device using `localStorage`.
