# PoE2 Campaign Route

An open, community-maintained route through the Path of Exile 2 campaign. One card per zone: what to do, where to go next, the permanent rewards and the tricks that save time.

**Read it online:** https://celteron.github.io/poe2-campaign-route/ — tick off steps as you play, switch between league start and later runs, or edit the route for yourself (saved in your browser).

**Use it in a tool:** https://celteron.github.io/poe2-campaign-route/route.json, built from `main` on every change.

## Status

- Covers 1.0, all six acts.
- Zone codes and area levels were checked against the `Client.txt` of a 1.0 run. Acts 1–4 layout hints were written for 0.5.5.
- Acts 5 and 6 are new: tactics and layout hints come from guides and videos and have seen little play. Fixes are very welcome.
- The Interludes are gone in 1.0, so they are not part of the route.
- **Gem levels are under construction.** Reward levels come from poe2db and are not all checked in game yet, the "level N gems drop from here" note on a card is worked out from the zone level. If one is wrong, fix it in a pull request or say so in the [gem level issue](https://github.com/Celteron/poe2-campaign-route/issues?q=is%3Aissue+is%3Aopen+gem).

## How the route is written

The route lives in plain text, one file per act in [`route/`](route/). A build step checks it and turns it into `route.json`.

```
# Act 1

## G1_2
- ? camp chest: {skill}
- kill {boss:Beira} {cp}: {reward:+10% cold res}
  - hug the wall: camp, burrow and Beira all lie on the way
- enter {zone:G1_4}
```

- `## G1_2` starts a card for the zone with that code (see [`areas.json`](areas.json)). Add `[league]` or `[twink]` for a card that only league starts or later runs need.
- `- ` is a step, `- ? ` an optional one, `- [league] ` or `- [twink] ` a step for one run type.
- An indented `  - ` is a hint under the step above.
- `{zone:CODE}` links a zone. **The last zone link in the steps of a card is where the route goes next**: entering that zone moves the overlay to the next card. Links in hints never count, links in optional steps do.
- A side trip may link other zones before the exit step, but never the target zone itself: the overlay would skip ahead the moment you step in. The build reports that.
- `{boss:Name}`, `{npc:Name}`, `{quest:Item}`, `{reward:what you get}` mark bosses, NPCs, quest items and permanent rewards.
- `{wp}` `{cp}` `{tp}` `{town}` are waypoint, checkpoint, portal and town. Item icons: `{skill}` `{support}` `{spirit}` `{rune}` `{ring}` `{amulet}` `{flask}` `{charm}` `{jewel}` `{exalted}` `{regal}` `{alchemy}` `{artificer}` `{jeweller}` `{gemcutter}`. Gems can say their level: `{skill:5}` becomes "Skill gem level 5" (skill and spirit gems 1 to 20, support gems 1 to 5). When a skill or spirit gem needs a higher character level than the card recommends, "(usable at 14)" is added.
- Lines starting with `//` are comments.

The build stops on mistakes and names the file and line. It also checks that every card leads into the next one for both run types, so an overlay following the route can never get stuck.

## Build and check

Needs Node.js 22.18 or newer.

```
npm ci
npm run check   # types and tests, including the whole route
npm run build   # writes route.json, source.json and the editor scripts to docs/
```

The built files are not committed, the pages workflow builds them on every merge. To try the site locally, run `npm run build` and serve `docs/` with any static server, for example `python3 -m http.server -d docs`.

## JSON format

`route.json` (schema version 1):

- `acts`: `[{ "name": "Act 1" }, ...]`
- `pages`: one per card, with `act` (index into `acts`), `zone`, `variant` (`all`, `leaguestart` or `twinkrun`) and `steps`; `newGemLevel` when a higher skill and spirit gem level starts to drop in that zone
- each step has `segments`, `hints` (lists of segments), `optional` and `variant`
- a segment is `text`, `zone` (`code`, `name`), `boss`, `quest` (`item`) or `icon` (`icon`); NPCs and rewards are an icon followed by a text segment
- `areas`: by zone code, the `name`, the `areaLevel` when the route gets there (hub zones like Keth gain levels as you clear their neighbours) and a `recommendedLevel` (`min`, `max`, `label`): from the lowest character level whose safe range (3 + character level / 16) still reaches the area level, up to the area level

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [AI policy](AI_POLICY.md).

## Sources and credits

Paraphrased from public guides and runs, nothing copied: Angormus, GuyThatDies, Zizaran, P4wnyhof, CrimsonCasts, CyclonDefinitiv, Keyson, Lolcohol, Kripparrian, XTheFarmerX, Devotika, Maxroll, poe2db, poe2way, outputlag, timesaver.gg, games.gg, the 1.0 patch notes and community checklists. Zone order follows Angormus.

Path of Exile 2 is a trademark of Grinding Gear Games. This project is not affiliated with or endorsed by Grinding Gear Games.

## License

[MIT](LICENSE), code and route data alike.
