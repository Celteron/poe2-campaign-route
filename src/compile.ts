export type Variant = "all" | "leaguestart" | "twinkrun";

export type Segment =
	| { kind: "text"; text: string }
	| { kind: "icon"; icon: string }
	| { kind: "zone"; code: string; name: string }
	| { kind: "quest"; item: string }
	| { kind: "boss"; name: string };

export interface Step {
	segments: Segment[];
	hints: Segment[][];
	optional: boolean;
	variant: Variant;
}

export interface Page {
	act: number;
	zone: string;
	variant: Variant;
	steps: Step[];
	newGemLevel?: number;
}

export interface Area {
	name: string;
	act: number;
	level?: number;
}

export interface RecommendedLevel {
	min: number;
	max: number;
	label: string;
}

export interface RouteArea {
	name: string;
	areaLevel?: number;
	recommendedLevel?: RecommendedLevel;
}

export interface Route {
	schemaVersion: 1;
	source: { name: string; version: string; license: string };
	acts: { name: string }[];
	pages: Page[];
	areas: Record<string, RouteArea>;
}

export interface RouteFile {
	file: string;
	text: string;
}

const ICONS = new Set([
	"waypoint",
	"checkpoint",
	"portal",
	"town",
	"npc",
	"skill",
	"support",
	"spirit",
	"rune",
	"ring",
	"amulet",
	"flask",
	"charm",
	"jewel",
	"exalted",
	"regal",
	"alchemy",
	"artificer",
	"jeweller",
	"gemcutter",
	"reward",
]);
const ICON_ALIASES: Record<string, string> = { wp: "waypoint", cp: "checkpoint", tp: "portal" };
const VARIANTS: Record<string, Variant> = { league: "leaguestart", twink: "twinkrun" };
const has = <T>(record: Record<string, T>, key: string): boolean => Object.hasOwn(record, key);

const RUN_NAMES: Record<Exclude<Variant, "all">, string> = {
	leaguestart: "on league start",
	twinkrun: "on later runs",
};

const CHARACTER_LEVEL_FOR_GEM_LEVEL = [1, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90];

export function gemDropLevel(areaLevel: number): number {
	return Math.max(1, CHARACTER_LEVEL_FOR_GEM_LEVEL.filter((requirement) => requirement < areaLevel).length);
}

export function recommendedLevel(areaLevel: number): RecommendedLevel {
	let min = Math.max(1, areaLevel - 3);
	while (min > 1 && min - 1 + 3 + Math.floor((min - 1) / 16) >= areaLevel) min--;
	while (min + 3 + Math.floor(min / 16) < areaLevel) min++;
	const max = Math.max(min, areaLevel);
	return { min, max, label: min === max ? `${min}` : `${min}–${max}` };
}

const HEADING_PAGE = /^##\s+(\S+)(?:\s+\[([^\]]*)\])?\s*$/;
const STEP = /^-(?:\s+(.*)|)$/;
const HINT = /^\s+-\s+(.*)$/;
const TOKEN = /\{([a-z]+)(?::([^}]*))?\}/g;

interface ParsedStep extends Step {
	line: number;
}

interface ParsedPage extends Omit<Page, "steps"> {
	file: string;
	line: number;
	steps: ParsedStep[];
}

function matchesRun(variant: Variant, run: Variant): boolean {
	return variant === "all" || variant === run;
}

function pageTarget(page: ParsedPage, run: Variant): { code: string; line: number } | null {
	let target: { code: string; line: number } | null = null;
	for (const step of page.steps) {
		if (!matchesRun(step.variant, run)) continue;
		for (const segment of step.segments) {
			if (segment.kind === "zone") target = { code: segment.code, line: step.line };
		}
	}
	return target;
}

export function compileRoute(
	files: RouteFile[],
	areas: Record<string, Area>,
	version: string,
): { route: Route; errors: string[] } {
	const errors: string[] = [];
	const acts: { name: string }[] = [];
	const pages: ParsedPage[] = [];

	for (const [code, area] of Object.entries(areas)) {
		if (code !== code.toUpperCase())
			errors.push(`areas.json: ${code} must be upper case, overlays compare upper case codes`);
		if (typeof area.name !== "string" || !area.name.trim()) errors.push(`areas.json: ${code} needs a name`);
		if (area.level !== undefined && !Number.isInteger(area.level))
			errors.push(`areas.json: ${code} level must be a whole number`);
	}
	const areaKnown = (code: string) => has(areas, code);
	let lastRecommendedMax: number | undefined;
	let gemLevel = 1;

	for (const { file, text } of files) {
		const fail = (line: number, message: string) => errors.push(`${file}:${line}: ${message}`);
		let page: ParsedPage | null = null;
		let step: ParsedStep | null = null;
		let fileHasAct = false;

		const closePage = () => {
			if (page && page.steps.length === 0) fail(page.line, `page ${page.zone} has no steps`);
			page = null;
			step = null;
		};

		const readSegments = (raw: string, line: number): Segment[] => {
			const segments: Segment[] = [];
			let stray = false;
			const pushText = (value: string) => {
				if (/[{}]/.test(value)) stray = true;
				if (value) segments.push({ kind: "text", text: value });
			};
			let last = 0;
			for (const match of raw.matchAll(TOKEN)) {
				pushText(raw.slice(last, match.index));
				last = match.index + match[0].length;
				const [token, name, value] = match;
				if (value === undefined && ["zone", "boss", "quest", "npc", "reward"].includes(name)) {
					fail(line, `{${name}:} needs a value`);
					continue;
				}
				if (value === undefined) {
					const icon = has(ICON_ALIASES, name) ? ICON_ALIASES[name] : name;
					if (ICONS.has(icon)) segments.push({ kind: "icon", icon });
					else fail(line, `unknown icon ${token}`);
					continue;
				}
				const trimmed = value.trim();
				if (!trimmed) {
					fail(line, `{${name}:} needs a value`);
					continue;
				}
				switch (name) {
					case "zone": {
						if (areaKnown(trimmed)) segments.push({ kind: "zone", code: trimmed, name: areas[trimmed].name });
						else fail(line, `unknown zone code ${trimmed}`);
						break;
					}
					case "boss":
						segments.push({ kind: "boss", name: trimmed });
						break;
					case "quest":
						segments.push({ kind: "quest", item: trimmed });
						break;
					case "npc":
					case "reward":
						segments.push({ kind: "icon", icon: name }, { kind: "text", text: trimmed });
						break;
					case "skill":
					case "support":
					case "spirit": {
						const max = name === "support" ? 5 : 20;
						const level = /^[1-9]\d?$/.test(trimmed) ? Number(trimmed) : 0;
						if (level < 1 || level > max) {
							fail(line, `${token} needs a gem level from 1 to ${max}`);
							break;
						}
						segments.push({ kind: "icon", icon: name }, { kind: "text", text: ` level ${level}` });
						const requirement = CHARACTER_LEVEL_FOR_GEM_LEVEL[level - 1];
						if (name !== "support" && lastRecommendedMax !== undefined && requirement > lastRecommendedMax)
							segments.push({ kind: "text", text: ` (usable at ${requirement})` });
						break;
					}
					default:
						fail(line, `unknown marker ${token}`);
				}
			}
			pushText(raw.slice(last));
			if (stray) fail(line, "stray { or } in the text, markers are lower case like {wp}");
			return segments;
		};

		const readVariant = (tag: string | undefined, line: number): Variant => {
			if (tag === undefined) return "all";
			if (has(VARIANTS, tag)) return VARIANTS[tag];
			fail(line, `unknown run type [${tag}], use [league] or [twink]`);
			return "all";
		};

		text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((rawLine, index) => {
			const line = index + 1;
			if (!rawLine.trim() || rawLine.trim().startsWith("//")) return;

			const pageMatch = HEADING_PAGE.exec(rawLine);
			if (pageMatch) {
				closePage();
				if (!fileHasAct) fail(line, "a page needs an act (# Act N) above it");
				const [, zone, tag] = pageMatch;
				if (!areaKnown(zone)) fail(line, `unknown zone code ${zone}`);
				page = { act: Math.max(acts.length - 1, 0), zone, variant: readVariant(tag, line), steps: [], file, line };
				const areaLevel = areaKnown(zone) ? areas[zone].level : undefined;
				if (areaLevel !== undefined) {
					lastRecommendedMax = recommendedLevel(areaLevel).max;
					if (gemDropLevel(areaLevel) > gemLevel) page.newGemLevel = gemLevel = gemDropLevel(areaLevel);
				}
				pages.push(page);
				return;
			}
			const actMatch = /^#(\s.*|)$/.exec(rawLine);
			if (actMatch) {
				closePage();
				fileHasAct = true;
				const name = actMatch[1].trim();
				if (!name) fail(line, "the act needs a name");
				acts.push({ name });
				return;
			}
			const hintMatch = HINT.exec(rawLine);
			if (hintMatch) {
				if (!step) return fail(line, "a hint needs a step above it");
				step.hints.push(readSegments(hintMatch[1], line));
				return;
			}
			const stepMatch = STEP.exec(rawLine);
			if (stepMatch) {
				if (!page) return fail(line, "a step needs a page (## ZONE_CODE) above it");
				let rest = stepMatch[1] ?? "";
				let optional = false;
				let tag: string | undefined;
				for (;;) {
					const flag = /^(\?|\[([^\]]*)\])(\s+|$)/.exec(rest);
					if (!flag) break;
					if (flag[1] === "?") optional = true;
					else if (tag !== undefined) fail(line, "a step is either [league] or [twink]");
					else tag = flag[2];
					rest = rest.slice(flag[0].length);
				}
				if (!rest.trim()) fail(line, "empty step");
				const variant = readVariant(tag, line);
				step = { segments: readSegments(rest, line), hints: [], optional, variant, line };
				(page as ParsedPage).steps.push(step);
				return;
			}
			step = null;
			fail(line, "expected a heading, a step (- ...) or a hint (  - ...)");
		});
		closePage();
	}

	if (errors.length === 0) errors.push(...checkChain(pages));

	const routeAreas: Record<string, RouteArea> = {};
	for (const [code, area] of Object.entries(areas)) {
		routeAreas[code] =
			area.level === undefined
				? { name: area.name }
				: { name: area.name, areaLevel: area.level, recommendedLevel: recommendedLevel(area.level) };
	}

	return {
		route: {
			schemaVersion: 1,
			source: { name: "poe2-campaign-route", version, license: "MIT" },
			acts,
			pages: pages.map(({ act, zone, variant, steps, newGemLevel }) => ({
				act,
				zone,
				variant,
				...(newGemLevel === undefined ? {} : { newGemLevel }),
				steps: steps.map(({ segments, hints, optional, variant: stepVariant }) => ({
					segments,
					hints,
					optional,
					variant: stepVariant,
				})),
			})),
			areas: routeAreas,
		},
		errors,
	};
}

function checkChain(pages: ParsedPage[]): string[] {
	const problems = new Map<string, { line: number; runs: Variant[]; message: string; file: string }>();
	const report = (page: ParsedPage, line: number, run: Variant, message: string) => {
		const key = `${pages.indexOf(page)}|${message}`;
		const entry = problems.get(key) ?? { line, runs: [], message, file: page.file };
		entry.runs.push(run);
		problems.set(key, entry);
	};

	for (const run of ["leaguestart", "twinkrun"] as const) {
		const runPages = pages.filter((page) => matchesRun(page.variant, run));
		runPages.forEach((page, index) => {
			const target = pageTarget(page, run);
			if (target) {
				const early = page.steps.find(
					(step) =>
						matchesRun(step.variant, run) &&
						step.line < target.line &&
						step.segments.some((segment) => segment.kind === "zone" && segment.code === target.code),
				);
				if (early)
					report(
						page,
						early.line,
						run,
						`page ${page.zone} links ${target.code} before its last step: entering it there skips the rest of the page`,
					);
			}
			const next = runPages[index + 1];
			if (!next || target?.code === next.zone) return;
			report(
				page,
				target?.line ?? page.line,
				run,
				target
					? `page ${page.zone} leads to ${target.code}{run}, but the next page is ${next.zone}`
					: `page ${page.zone} has no {zone:...} step{run} that leads to ${next.zone}`,
			);
		});
	}

	return [...problems.values()].map(({ file, line, runs, message }) => {
		const run = runs.length === 2 ? "" : ` ${RUN_NAMES[runs[0] as Exclude<Variant, "all">]}`;
		return `${file}:${line}: ${message.replace("{run}", run)}`;
	});
}
