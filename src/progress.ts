import type { Page, Route, Step, Variant } from "./compile.ts";

type Run = Exclude<Variant, "all">;

function hash(text: string): string {
	let value = 0x811c9dc5;
	for (let index = 0; index < text.length; index++) {
		value ^= text.charCodeAt(index);
		value = Math.imul(value, 0x01000193) >>> 0;
	}
	return value.toString(36);
}

export function stepKeys(route: Route): string[][] {
	const seen = new Map<string, number>();
	return route.pages.map((page) =>
		page.steps.map((step) => {
			const content = step.segments.map((segment) => (segment.kind === "zone" ? { kind: "zone", code: segment.code } : segment));
			const base = hash(`${page.zone}|${step.variant}|${JSON.stringify(content)}`);
			const count = seen.get(base) ?? 0;
			seen.set(base, count + 1);
			return count ? `${base}-${count}` : base;
		}),
	);
}

const matchesRun = (variant: Variant, run: Run) => variant === "all" || variant === run;

export function visibleSteps(page: Page, run: Run, showOptional: boolean): { step: Step; index: number }[] {
	if (!matchesRun(page.variant, run)) return [];
	return page.steps
		.map((step, index) => ({ step, index }))
		.filter(({ step }) => matchesRun(step.variant, run) && (showOptional || !step.optional));
}

export function currentStep(
	route: Route,
	keys: string[][],
	done: ReadonlySet<string>,
	run: Run,
	showOptional: boolean,
): { page: number; step: number } | null {
	for (const [pageIndex, page] of route.pages.entries()) {
		const open = visibleSteps(page, run, showOptional).find(({ index }) => !done.has(keys[pageIndex][index]));
		if (open) return { page: pageIndex, step: open.index };
	}
	return null;
}

export function actProgress(
	route: Route,
	keys: string[][],
	act: number,
	done: ReadonlySet<string>,
	run: Run,
	showOptional: boolean,
): { done: number; total: number } {
	let total = 0;
	let finished = 0;
	route.pages.forEach((page, pageIndex) => {
		if (page.act !== act) return;
		for (const { index } of visibleSteps(page, run, showOptional)) {
			total++;
			if (done.has(keys[pageIndex][index])) finished++;
		}
	});
	return { done: finished, total };
}
