import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRoute } from "../src/build.ts";
import type { Area, Segment } from "../src/compile.ts";

const { route, errors, files } = buildRoute();

test("the route compiles without mistakes", () => {
	assert.deepEqual(errors, []);
});

test("every zone of the campaign is part of the route", () => {
	const areas = JSON.parse(readFileSync(new URL("../areas.json", import.meta.url), "utf-8")) as Record<string, Area>;
	const linked = new Set<string>();
	const collect = (segments: Segment[]) => segments.forEach((s) => s.kind === "zone" && linked.add(s.code));
	for (const page of route.pages) {
		linked.add(page.zone);
		for (const step of page.steps) {
			collect(step.segments);
			step.hints.forEach(collect);
		}
	}
	assert.deepEqual(
		Object.keys(areas).filter((code) => !linked.has(code)),
		[],
	);
});

test("the last page says where the route ends", () => {
	const last = route.pages.at(-1);
	const text = last?.steps.flatMap((step) => step.segments.map((s) => (s.kind === "text" ? s.text : ""))).join("");
	assert.match(text ?? "", /ziggurat refuge/i);
});

test("the browser build compiles the joined source to the same route", async () => {
	const source = JSON.parse(files["source.json"]) as { text: string; areas: Record<string, Area>; version: string };
	const browser = (await import(`data:text/javascript,${encodeURIComponent(files["compile.js"])}`)) as typeof import("../src/compile.ts");
	const result = browser.compileRoute([{ file: "route.txt", text: source.text }], source.areas, source.version);
	assert.deepEqual(result.errors, []);
	assert.deepEqual(result.route, route);
	assert.deepEqual(JSON.parse(files["route.json"]), route);
});

test("the browser build of the progress module runs without type syntax", async () => {
	const progress = (await import(`data:text/javascript,${encodeURIComponent(files["progress.js"])}`)) as typeof import("../src/progress.ts");
	assert.equal(progress.stepKeys(route).length, route.pages.length);
});
