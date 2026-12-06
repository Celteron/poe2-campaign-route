import { test } from "node:test";
import assert from "node:assert/strict";
import { compileRoute, recommendedLevel, type Area } from "../src/compile.ts";

const areas: Record<string, Area> = {
	G1_1: { name: "The Riverbank", act: 1, level: 1 },
	G1_TOWN: { name: "Clearfell Encampment", act: 1 },
	G1_2: { name: "Clearfell", act: 1, level: 2 },
	G1_3: { name: "Mud Burrow", act: 1, level: 3 },
	G1_4: { name: "The Grelwood", act: 1, level: 4 },
	G2_1: { name: "Vastiri Outskirts", act: 2, level: 16 },
};

function compile(...texts: string[]) {
	return compileRoute(
		texts.map((text, index) => ({ file: `act${index + 1}.txt`, text })),
		areas,
		"0.1.0",
	);
}

test("a page per zone heading, its steps with optional flag, variants and hints", () => {
	const { route, errors } = compile(`# Act 1

## G1_1
- kill {boss:The Bloated Miller}
- ? [league] open the chest
  - it has a {skill}
- enter {zone:G1_TOWN}

## G1_TOWN
- talk to {npc:Renly}
`);
	assert.deepEqual(errors, []);
	assert.deepEqual(route.acts, [{ name: "Act 1" }]);
	assert.equal(route.pages.length, 2);

	const [first] = route.pages;
	assert.equal(first.act, 0);
	assert.equal(first.zone, "G1_1");
	assert.equal(first.variant, "all");
	assert.deepEqual(first.steps[0], {
		segments: [
			{ kind: "text", text: "kill " },
			{ kind: "boss", name: "The Bloated Miller" },
		],
		hints: [],
		optional: false,
		variant: "all",
	});
	assert.deepEqual(first.steps[1], {
		segments: [{ kind: "text", text: "open the chest" }],
		hints: [
			[
				{ kind: "text", text: "it has a " },
				{ kind: "icon", icon: "skill" },
			],
		],
		optional: true,
		variant: "leaguestart",
	});
	assert.deepEqual(first.steps[2].segments[1], { kind: "zone", code: "G1_TOWN", name: "Clearfell Encampment" });
	assert.deepEqual(route.pages[1].steps[0].segments, [
		{ kind: "text", text: "talk to " },
		{ kind: "icon", icon: "npc" },
		{ kind: "text", text: "Renly" },
	]);
});

test("short icon names, quest items, rewards and a page only for one run type", () => {
	const { route, errors } = compile(`# Act 1
## G1_TOWN [twink]
- {wp} to {zone:G1_2}, get {quest:Runed Spikes}
- {reward:+10% cold res}, {tp} and {cp}
`);
	assert.deepEqual(errors, []);
	const [page] = route.pages;
	assert.equal(page.variant, "twinkrun");
	assert.deepEqual(page.steps[0].segments[0], { kind: "icon", icon: "waypoint" });
	assert.deepEqual(page.steps[0].segments.at(-1), { kind: "quest", item: "Runed Spikes" });
	assert.deepEqual(page.steps[1].segments.slice(0, 2), [
		{ kind: "icon", icon: "reward" },
		{ kind: "text", text: "+10% cold res" },
	]);
	assert.deepEqual(page.steps[1].segments.slice(-3), [
		{ kind: "icon", icon: "portal" },
		{ kind: "text", text: " and " },
		{ kind: "icon", icon: "checkpoint" },
	]);
});

test("gem rewards can say their level", () => {
	const { route, errors } = compile(`# Act 1
## G1_TOWN
- {npc:Renly}: {skill:5}, {support:2} and {spirit:4}
- chest: {skill}
`);
	assert.deepEqual(errors, []);
	const [first, second] = route.pages[0].steps;
	assert.deepEqual(first.segments.slice(3), [
		{ kind: "icon", icon: "skill" },
		{ kind: "text", text: " level 5" },
		{ kind: "text", text: ", " },
		{ kind: "icon", icon: "support" },
		{ kind: "text", text: " level 2" },
		{ kind: "text", text: " and " },
		{ kind: "icon", icon: "spirit" },
		{ kind: "text", text: " level 4" },
	]);
	assert.deepEqual(second.segments.at(-1), { kind: "icon", icon: "skill" });
});

test("a card says when a new skill gem level starts to drop", () => {
	const { route, errors } = compile(
		`# Act 1
## G1_1
- enter {zone:G1_2}
## G1_2
- enter {zone:G1_3}
## G1_3
- enter {zone:G1_4}
## G1_4
- enter {zone:G2_1}
`,
		`# Act 2
## G2_1
- explore
`,
	);
	assert.deepEqual(errors, []);
	assert.deepEqual(
		route.pages.map((page) => [page.zone, page.newGemLevel]),
		[
			["G1_1", undefined],
			["G1_2", undefined],
			["G1_3", undefined],
			["G1_4", 2],
			["G2_1", 5],
		],
	);
});

test("a gem reward ahead of the card says from which character level it is usable", () => {
	const { route, errors } = compile(`# Act 1
## G1_1
- enter {zone:G1_2}
## G1_2
- {skill:2} and {support:3}, {skill:1}
- {wp} to {zone:G1_TOWN}
## G1_TOWN
- {spirit:4}, enter {zone:G1_3}
`);
	assert.deepEqual(errors, []);
	const [, clearfell, town] = route.pages;
	assert.deepEqual(clearfell.steps[0].segments, [
		{ kind: "icon", icon: "skill" },
		{ kind: "text", text: " level 2" },
		{ kind: "text", text: " (usable at 3)" },
		{ kind: "text", text: " and " },
		{ kind: "icon", icon: "support" },
		{ kind: "text", text: " level 3" },
		{ kind: "text", text: ", " },
		{ kind: "icon", icon: "skill" },
		{ kind: "text", text: " level 1" },
	]);
	assert.deepEqual(town.steps[0].segments.slice(0, 3), [
		{ kind: "icon", icon: "spirit" },
		{ kind: "text", text: " level 4" },
		{ kind: "text", text: " (usable at 10)" },
	]);
});

test("skill and spirit gems go up to level 20, support gems up to 5, other icons take no value", () => {
	const { errors } = compile(`# Act 1
## G1_1
- {skill:0}
- {support:6}
- {spirit:two}
- {skill:2.5}
- {rune:3}
- {skill:20} {spirit:20} {support:5}
- {skill:21}
`);
	assert.deepEqual(errors, [
		"act1.txt:3: {skill:0} needs a gem level from 1 to 20",
		"act1.txt:4: {support:6} needs a gem level from 1 to 5",
		"act1.txt:5: {spirit:two} needs a gem level from 1 to 20",
		"act1.txt:6: {skill:2.5} needs a gem level from 1 to 20",
		"act1.txt:7: unknown marker {rune:3}",
		"act1.txt:9: {skill:21} needs a gem level from 1 to 20",
	]);
});

test("areas carry the name, area level and a recommended character level", () => {
	const { route } = compile("# Act 1\n## G1_2\n- go\n");
	assert.deepEqual(route.areas.G1_2, {
		name: "Clearfell",
		areaLevel: 2,
		recommendedLevel: { min: 1, max: 2, label: "1–2" },
	});
	assert.deepEqual(route.areas.G1_TOWN, { name: "Clearfell Encampment" });
	assert.equal(route.schemaVersion, 1);
	assert.deepEqual(route.source, { name: "poe2-campaign-route", version: "0.1.0", license: "MIT" });
});

test("recommended level: from the bottom of the full experience band up to the area level", () => {
	assert.deepEqual(recommendedLevel(15), { min: 12, max: 15, label: "12–15" });
	assert.deepEqual(recommendedLevel(45), { min: 40, max: 45, label: "40–45" });
	assert.deepEqual(recommendedLevel(1), { min: 1, max: 1, label: "1" });
});

test("every page must lead to the zone of the next page, for both run types", () => {
	const { errors } = compile(`# Act 1
## G1_1
- enter {zone:G1_TOWN}

## G1_2
- [league] enter {zone:G1_3}
- [twink] enter {zone:G1_4}

## G1_4
- done
`);
	assert.deepEqual(errors, [
		"act1.txt:3: page G1_1 leads to G1_TOWN, but the next page is G1_2",
		"act1.txt:6: page G1_2 leads to G1_3 on league start, but the next page is G1_4",
	]);
});

test("pages only one run type sees are skipped by the other one", () => {
	const { errors } = compile(`# Act 1
## G1_1
- [league] {tp} to {zone:G1_TOWN}
- [twink] enter {zone:G1_2}

## G1_TOWN [league]
- {wp} to {zone:G1_2}

## G1_2
- done
`);
	assert.deepEqual(errors, []);
});

test("acts continue across files and the last page needs no target", () => {
	const { route, errors } = compile("# Act 1\n## G1_1\n- enter {zone:G2_1}\n", "# Act 2\n## G2_1\n- the end\n");
	assert.deepEqual(errors, []);
	assert.deepEqual(
		route.pages.map((page) => page.act),
		[0, 1],
	);
});

test("mistakes are reported with file and line instead of crashing", () => {
	const { errors } = compile(`# Act 1
## G9_9
- kill {boss:}
- {zone:G1_404} {sparkle} {what:ever}
step without a dash
  - hint without a step
## G1_2 [sometimes]
`);
	assert.deepEqual(errors, [
		"act1.txt:2: unknown zone code G9_9",
		"act1.txt:3: {boss:} needs a value",
		"act1.txt:4: unknown zone code G1_404",
		"act1.txt:4: unknown icon {sparkle}",
		"act1.txt:4: unknown marker {what:ever}",
		"act1.txt:5: expected a heading, a step (- ...) or a hint (  - ...)",
		"act1.txt:6: a hint needs a step above it",
		"act1.txt:7: unknown run type [sometimes], use [league] or [twink]",
		"act1.txt:7: page G1_2 has no steps",
	]);
});

test("steps before the first page and pages before the first act are errors", () => {
	assert.deepEqual(compile("- lonely step\n").errors, ["act1.txt:1: a step needs a page (## ZONE_CODE) above it"]);
	assert.deepEqual(compile("## G1_1\n- go\n").errors, ["act1.txt:1: a page needs an act (# Act N) above it"]);
});

test("a side trip into the target zone is an error: the overlay would skip the page", () => {
	const { errors } = compile(`# Act 1
## G1_1
- step into {zone:G1_TOWN} for its {wp}
- kill {boss:The Bloated Miller}
- enter {zone:G1_TOWN}

## G1_TOWN
- done
`);
	assert.deepEqual(errors, [
		"act1.txt:3: page G1_1 links G1_TOWN before its last step: entering it there skips the rest of the page",
	]);
});

test("errors name the file the page is in, and every file needs its own act heading", () => {
	const { errors } = compile("# Act 1\n## G1_1\n- enter {zone:G1_TOWN}\n", "## G1_2\n- done\n");
	assert.deepEqual(errors, ["act2.txt:1: a page needs an act (# Act N) above it"]);

	const chain = compile("# Act 1\n## G1_1\n- enter {zone:G1_TOWN}\n", "# Act 2\n## G1_2\n- done\n");
	assert.deepEqual(chain.errors, ["act1.txt:3: page G1_1 leads to G1_TOWN, but the next page is G1_2"]);
});

test("typos in markers are caught instead of ending up as text", () => {
	const { errors } = compile(`# Act 1
## G1_1
- {WP} to {Zone:G1_2}
- enter {zone:G1_2
- {zone}
- [constructor] {zone:toString}
- [league] [twink] both
- 
- ? 
`);
	assert.deepEqual(errors, [
		"act1.txt:3: stray { or } in the text, markers are lower case like {wp}",
		"act1.txt:4: stray { or } in the text, markers are lower case like {wp}",
		"act1.txt:5: {zone:} needs a value",
		"act1.txt:6: unknown run type [constructor], use [league] or [twink]",
		"act1.txt:6: unknown zone code toString",
		"act1.txt:7: a step is either [league] or [twink]",
		"act1.txt:8: empty step",
		"act1.txt:9: empty step",
	]);
});

test("an empty act name and a byte order mark", () => {
	assert.deepEqual(compile("#   \n").errors, ["act1.txt:1: the act needs a name"]);
	assert.deepEqual(compile("﻿# Act 1\n## G1_2\n- go\n").errors, []);
});

test("windows line breaks, comments and flags in any order", () => {
	const { route, errors } = compile(
		"# Act 1\r\n// a comment\r\n## G1_1\r\n- [league] ? open it\r\n\r\n  - hint after a blank line\r\n  // indented comment\r\n- enter {zone:G1_2}\r\n## G1_2\r\n- done\r\n",
	);
	assert.deepEqual(errors, []);
	const [step] = route.pages[0].steps;
	assert.equal(step.optional, true);
	assert.equal(step.variant, "leaguestart");
	assert.equal(step.hints.length, 1);
});

test("area data is checked: upper case codes, a name, a whole area level", () => {
	const { errors } = compileRoute(
		[{ file: "act1.txt", text: "# Act 1\n## G1_1\n- done\n" }],
		{
			G1_1: { name: "The Riverbank", act: 1, level: 1 },
			G5_town: { name: "Somewhere", act: 5 },
			G5_1: { act: 5 } as unknown as Area,
			G5_2: { name: "Half", act: 5, level: 3.5 },
		},
		"0.1.0",
	);
	assert.deepEqual(errors, [
		"areas.json: G5_town must be upper case, overlays compare upper case codes",
		"areas.json: G5_1 needs a name",
		"areas.json: G5_2 level must be a whole number",
	]);
});

test("recommended level starts where the safe range of that character level reaches the area", () => {
	assert.equal(recommendedLevel(16).min, 13);
});
