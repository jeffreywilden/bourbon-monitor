# Duck Race Giveaway

A fast, clean duck race for picking giveaway winners live on stream.
No install, no build: open `index.html` in a browser (or serve the folder) and screen-share it or add it as a Browser/Window source in OBS.

## Use
1. Paste entrant names, one per line. The list is saved in the browser.
2. Choose a race length (5–120 s), costumes, an optional giveaway title, the background (river or green screen) and sound.
   Optionally set **Shuffle ducks before the race** (0–10 times): after you press Start, the ducks hop into new random spots that many times before the countdown.
3. Press **Start race** or **Space**. A 3-2-1 countdown, then the race.
4. When the winner is revealed:
   - **Remove winner & race again**: for several prizes. It removes every entry with that name and starts the next race.
   - **Race again**: runs again with the same list.
   - **Edit entrants**: goes back to the setup panel.

Keys: `Space` start · `F` fullscreen · `Esc` back to setup from the winner screen.

## Seasonal costumes
With **Costumes: Auto**, the ducks dress for the date: Christmas (Dec 1–26), New Year's, Winter, Valentine's Day, St. Patrick's Day, Spring, Summer, Fourth of July, Fall, Halloween and Thanksgiving. You can also pick a season by hand, choose **Random: all seasons** (each duck gets a costume from any season), or choose **No costumes**.

Each costume is a mix of a hat, something around the neck and something on the face (plus a turkey tail for Thanksgiving), any of which can be left off. Every combination counts as its own costume, so each season has at least 69:

| Season | Costumes |
| --- | --- |
| Christmas | 125 |
| New Year's | 159 |
| Winter | 104 |
| Valentine's Day | 89 |
| St. Patrick's Day | 89 |
| Spring | 69 |
| Summer | 104 |
| Fourth of July | 119 |
| Fall | 69 |
| Halloween | 104 |
| Thanksgiving | 119 |
| Random: all seasons | 1,117 |

Costumes are dealt without repeats, so in a race of up to 69 ducks every duck looks different. Pieces and season lists are in `js/costumes.js`.

## Names
- Up to 12 entrants: lanes, one duck per lane.
- 13–150 entrants: every duck shows its name. Ducks line up in rows behind the start line, name tags move aside so they don't cover each other, and the camera keeps the whole field on screen.
- More than 150: open water, with names shown for the leading eight.

A standings board on the right lists every duck in its current place and updates live (1 column up to 25 ducks, 2 up to 100, 3 up to 150). In fields over 150 it lists the front 150 and counts the rest.

## Suspense
The race is scripted to stay close and keep swinging:
- The lead changes hands every few seconds among the front-runners. A 90-second race usually has 25–35 lead changes, and the HUD counts them.
- The real winner hangs back in the pack, then surges through the field in the final stretch. It takes the lead only in the last few seconds, often in a photo finish.
- Other back-markers also make late charges, so a late surge doesn't give the result away.
- A "Final stretch!" banner appears at 80% of the race.

## Fairness
The winner is drawn **after any shuffles and before** the race starts, using `crypto.getRandomValues` with rejection sampling (`js/rng.js`). Every entry has exactly 1/N odds. The animation (`js/choreo.js`) then acts out that result, so the race always ends exactly on time and the winner always crosses the line first.

By default, duplicate names are merged into one entry (case-insensitive). Tick **Duplicate names count as extra entries** to give one entry per line instead.

Every winner is recorded under **Winners this session** with the time, entry count and title.

## Sound credit

The duck quack (`sounds/quack.wav`) is trimmed from "Duck Quack" by iedurodrigues on Pixabay, used under the Pixabay Content License. The countdown beeps, splash and fanfare are generated in the browser. If the recording can't load, the app falls back to a generated quack.
