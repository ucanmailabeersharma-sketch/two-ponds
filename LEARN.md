# How Two Ponds works, step by step

Read this before you submit. The rules say you should be able to explain your project.

**1. Expectation.** For each pond, the player has a number from 0 to 1: how likely a fish seems. Both start at 0.5.

**2. Surprise.** A fish counts as 1 and nothing counts as 0. If you expected 0.6 and got a fish, the surprise is 1 − 0.6 = +0.4. If you got nothing, it is 0 − 0.6 = −0.6.

**3. Learning rate.** You move part of the way toward what happened. With a learning rate of 0.5, a surprise of +0.4 moves 0.6 to 0.6 + 0.5 × 0.4 = 0.8. A rate of 0 never learns. A rate of 1 believes only the last result.

*Try it:* you expect 0.8, get nothing, and your rate after a miss is 0.25. What do you expect next? (Answer: 0.8 + 0.25 × (0 − 0.8) = 0.6.)

*See it move:* open the game's first page and scroll to "You learn from surprise." The water is the expectation, and the slider is the learning rate.

**4. Why the brain part is real.** Dopamine neurons fire more when a reward is better than predicted and less when it is worse. That is the surprise number. Schultz, Dayan and Montague described this in 1997. The game does not measure dopamine. It uses the same equation.

**5. Working backwards.** The AI sees only your picks and results. For each of 40,960 possible players it asks, "How likely would this player be to make that cast?" Players who predicted your cast well gain weight, and the rest lose it. That is Bayes' rule. After 100 casts, the weight piles up on players like you. The 256 lily pads on the first page show this: each pad is one pair of learning rates, and its size is its weight.

**6. Guessing first.** Before each cast, the AI lets all the possible players vote, weighted by how well they have done so far. A test checks that a guess never uses the cast it is guessing.

**7. Why test on fake players?** Nobody can look up a real person's learning rate. A simulated player's rate is known, so you can check whether the AI finds it. If its "80% sure" ranges are honest, they should contain the truth about 80% of the time. They did: 77% and 83%.

## Questions a judge might ask

- **Is this just "guess the same pond again"?** No. On simulated players the AI gets 75% and that rule gets 66%. In a single game the gap can be small, and sometimes the rule wins.
- **Why include habit?** Without it, someone who just likes staying put looks like they learn more from catches. That mistake happened for 22% of test players, against 7.5% with habit included.
- **What is the biggest weakness?** It has been tested only on simulated players that follow the same kind of model, plus four simple kinds that don't. Real people may do things it doesn't include.
