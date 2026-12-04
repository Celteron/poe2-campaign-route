import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRoute, builtRouteIsCurrent } from "../src/build.ts";
import type { Area, Segment } from "../src/compile.ts";

const { json, route, errors } = buildRoute();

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
	assert.match(text ?? "", /act 5/i);
});

test("docs/route.json is built from the current route files", () => {
	assert.ok(builtRouteIsCurrent(json), "run: npm run build");
});
