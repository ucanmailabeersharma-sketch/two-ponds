# Two Ponds

A two-minute fishing game. One pond has more fish, and sometimes the ponds swap. While you play, a small AI works out how you learn, and it guesses each cast before you make it.

**Play it:** https://ucanmailabeersharma-sketch.github.io/two-ponds/

No time to play? Press "Watch an example" for a simulated game and the full results page. Scroll down the first page for two live demos: a tank that fills to what you expect, and 256 lily pads that show the AI narrowing down how a simulated player learns.

## The idea

Neuroscience and AI share an equation here. A *reward prediction error* is what happened minus what was expected:

    surprise = outcome - expected
    expected = expected + learning rate * surprise

In AI this is reinforcement learning. In neuroscience it describes how dopamine neurons in the midbrain respond to rewards (Schultz, Dayan and Montague, 1997). Two Ponds runs the equation backwards: it sees only your choices and results, and works out the learning rates that best explain them.

## How it works

The model has four unknown numbers: a learning rate after a catch, a learning rate after a miss, how decisively you pick the pond you think is better, and how much you stay put out of habit. The AI keeps a weight on 40,960 combinations and updates them with Bayes' rule after every cast. That gives a best estimate and an honest range, not just one number.

It reports a learning rate only if learning explains your casts at least 10 times better than plain habit does. Otherwise it says it can't tell.

## What the tests found

All on simulated players, whose true numbers are known. It has **not** been tested on a group of real people.

| Check (400 players each) | 100 casts | 50 casts |
| --- | --- | --- |
| True catch rate inside the 80% range | 77% | 85% |
| True miss rate inside the 80% range | 83% | 78% |
| Correlation with the truth, catch rate | 0.65 | 0.61 |
| Correlation with the truth, miss rate | 0.75 | 0.63 |
| Right about which teaches more, when it says | 59 of 61 | 27 of 29 |
| Next cast guessed: AI | 75% | 75% |
| Next cast guessed: "same pond again" | 66% | 65% |

- **Habit looks like learning.** Leave habit out, and the model wrongly says "learns more from catches" for 22% of players who learn equally from both. With habit in, 7.5%.
- **The best learning rate depends on the pond.** It is about 30% if the ponds never swap, 65% in this game, and 100% if they swap every 6 to 10 casts.
- **Players who don't learn are left blank.** It claimed learning for 0% of one-sided players, 0.5% of sticky players and 1.5% of random players (200 each).

## Run it

    python3 -m http.server 8769      # then open http://localhost:8769
    node --test                      # 20 tests, no installs needed
    node validate.mjs all            # repeats the study, about 30 seconds

| File | What it does |
| --- | --- |
| `model.js` | the game rules, the player model and the AI |
| `validate.mjs` | the study on simulated players; writes `results/results.json` |
| `app.js` | the game itself, and its sounds |
| `scene.js` | the title that turns into the game; the water is a WebGL shader |
| `koi.js` | the koi, lily pads and lotus, drawn by code |
| `story.js` | the two demos below the title |
| `report.js` | the results page, its charts and the picture you can save |
| `LEARN.md` | the ideas explained step by step |

## Limits

- One game gives a rough reading.
- It assumes your learning rate stays fixed during the game.
- It works from choices only. It does not measure dopamine or brain activity, and it can't diagnose anything.

## Privacy

Everything runs in the browser. Casts are never sent or saved. The page loads its typeface from Google Fonts.

## How AI was used

Claude (Anthropic's Claude Code) wrote the code, the drawings, the tests, the study and the text on 2026-12-22. No code libraries, images or datasets were used. The typeface is Figtree, loaded from Google Fonts. The model inside the game is a separate, small reinforcement learning model that runs on your device. It is not Claude.

## Sources

Found through PubMed.

- Schultz, Dayan and Montague (1997). A neural substrate of prediction and reward. *Science* 275, 1593–9. https://doi.org/10.1126/science.275.5306.1593
- Behrens, Woolrich, Walton and Rushworth (2007). Learning the value of information in an uncertain world. *Nature Neuroscience* 10, 1214–21. https://doi.org/10.1038/nn1954
- Steinberg and others (2013). A causal link between prediction errors, dopamine neurons and learning. *Nature Neuroscience* 16, 966–73. https://doi.org/10.1038/nn.3413
- Wilson and Collins (2019). Ten simple rules for the computational modeling of behavioral data. *eLife* 8. https://doi.org/10.7554/eLife.49547
