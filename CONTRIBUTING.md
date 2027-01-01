# Contributing

Thanks for helping. Small fixes are as welcome as whole acts.

## What belongs in the route

The route is read in an overlay while playing, so every line has to earn its place.

- Things you can't see in the game, and that cost time or loot when you miss them.
- Short lines: a step should fit one line in a narrow overlay. Put details in a hint.
- Layout tells that hold for every layout of a zone ("the boss is always across from the entrance"), not one seed.
- No lore, no build advice, no league mechanic loot that changes every league.

## Facts and sources

- Say where a fact comes from in the pull request: a video with timestamp, poe2db, a patch note, or your own runs (how many).
- Write it in your own words. Don't paste text from other guides.
- Area levels come from your `Client.txt`: the line `Generating level 34 area "G3_3"` gives level and code. Zone codes in this repo are upper case. For hub zones that gain levels as you clear their neighbours, put the level the route meets.
- If the sources disagree, keep the route as it is and open an issue with both sides.

## Acts 5 and 6

Zone codes, area levels and permanent rewards are checked against a 1.0 run. Tactics and layout hints come from guides and videos. Good first pull requests: layout tells that hold for every layout, which area bosses you can skip, and boss tricks that worked for you.

## Before you open a pull request

```
npm ci
npm run check
```

You can also try a change on the website first: Edit route checks the text while you type. Only commit the text files, `route.json` is built when the change is merged. Please also read the [AI policy](AI_POLICY.md).
