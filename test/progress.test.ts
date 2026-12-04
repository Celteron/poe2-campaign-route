import { test } from "node:test";
import assert from "node:assert/strict";
import { stepKeys, currentStep, actProgress, visibleSteps } from "../src/progress.ts";
import type { Page, Route, Step } from "../src/compile.ts";

const step = (text: string, extra: Partial<Step> = {}): Step => ({
	segments: [{ kind: "text", text }],
	hints: [],
	optional: false,
	variant: "all",
	...extra,
});
const page = (act: number, zone: string, steps: Step[], variant: Page["variant"] = "all"): Page => ({
	act,
	zone,
	variant,
	steps,
});
const route = (pages: Page[]): Route => ({
	schemaVersion: 1,
	source: { name: "test", version: "0", license: "MIT" },
	acts: [{ name: "Act 1" }, { name: "Act 2" }],
	pages,
	areas: {},
});

test("each step gets a key from its zone and content, repeated steps stay apart", () => {
	const r = route([
		page(0, "G1_TOWN", [step("check the vendors"), step("talk to Renly")]),
		page(0, "G1_2", [step("kill Beira")]),
		page(0, "G1_TOWN", [step("check the vendors")]),
	]);
	const keys = stepKeys(r);
	assert.equal(keys.length, 3);
	assert.notEqual(keys[0][0], keys[2][0]);
	assert.equal(new Set(keys.flat()).size, 4);
});

test("changing one step keeps the keys of the others, so progress survives route updates", () => {
	const before = stepKeys(route([page(0, "G1_2", [step("a"), step("b")]), page(0, "G1_4", [step("c")])]));
	const after = stepKeys(
		route([page(0, "G1_2", [step("a"), step("b changed")]), page(0, "G1_4", [step("new"), step("c")])]),
	);
	assert.equal(after[0][0], before[0][0]);
	assert.equal(after[1][1], before[1][0]);
	assert.notEqual(after[0][1], before[0][1]);
});

test("visible steps follow the run type and the optional switch", () => {
	const p = page(0, "G1_1", [
		step("all"),
		step("league", { variant: "leaguestart" }),
		step("twink", { variant: "twinkrun" }),
		step("maybe", { optional: true }),
	]);
	const texts = (steps: { step: Step }[]) =>
		steps.map(({ step: s }) => (s.segments[0].kind === "text" ? s.segments[0].text : ""));
	assert.deepEqual(texts(visibleSteps(p, "leaguestart", true)), ["all", "league", "maybe"]);
	assert.deepEqual(texts(visibleSteps(p, "twinkrun", false)), ["all", "twink"]);
	assert.deepEqual(
		visibleSteps(p, "twinkrun", false).map(({ index }) => index),
		[0, 2],
	);
});

test("the current step is the first visible step that is not done, skipping pages of the other run", () => {
	const r = route([
		page(0, "G1_1", [step("a"), step("b")]),
		page(0, "G1_TOWN", [step("league only")], "leaguestart"),
		page(1, "G2_1", [step("c")]),
	]);
	const keys = stepKeys(r);
	assert.deepEqual(currentStep(r, keys, new Set(), "leaguestart", true), { page: 0, step: 0 });
	assert.deepEqual(currentStep(r, keys, new Set([keys[0][0], keys[0][1]]), "twinkrun", true), { page: 2, step: 0 });
	assert.equal(currentStep(r, keys, new Set(keys.flat()), "leaguestart", true), null);
});

test("act progress counts visible steps only", () => {
	const r = route([
		page(0, "G1_1", [step("a"), step("b", { optional: true })]),
		page(1, "G2_1", [step("c")]),
	]);
	const keys = stepKeys(r);
	assert.deepEqual(actProgress(r, keys, 0, new Set([keys[0][0]]), "leaguestart", false), { done: 1, total: 1 });
	assert.deepEqual(actProgress(r, keys, 0, new Set([keys[0][0]]), "leaguestart", true), { done: 1, total: 2 });
	assert.deepEqual(actProgress(r, keys, 1, new Set(), "leaguestart", true), { done: 0, total: 1 });
});

test("renaming a zone keeps the progress of steps that link it", () => {
	const linking = (name: string) =>
		route([page(0, "G1_1", [{ ...step("enter "), segments: [{ kind: "text", text: "enter " }, { kind: "zone", code: "G1_2", name }] }])]);
	assert.deepEqual(stepKeys(linking("The Grelwood")), stepKeys(linking("Grelwood")));
});
