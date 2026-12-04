import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { compileRoute, type Area, type Route } from "./compile.ts";

const root = new URL("../", import.meta.url);
const output = new URL("docs/route.json", root);

export function buildRoute(): { json: string; route: Route; errors: string[] } {
	const areas = JSON.parse(readFileSync(new URL("areas.json", root), "utf-8")) as Record<string, Area>;
	const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf-8")) as { version: string };
	const files = readdirSync(new URL("route/", root))
		.filter((name) => /^act\d+\.txt$/.test(name))
		.sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)))
		.map((name) => ({ file: `route/${name}`, text: readFileSync(new URL(`route/${name}`, root), "utf-8") }));
	const { route, errors } = compileRoute(files, areas, version);
	return { json: JSON.stringify(route, null, "\t") + "\n", route, errors };
}

export function builtRouteIsCurrent(json: string): boolean {
	try {
		return readFileSync(output, "utf-8") === json;
	} catch {
		return false;
	}
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { json, errors } = buildRoute();
	if (errors.length) {
		console.error(errors.join("\n"));
		process.exit(1);
	}
	if (process.argv.includes("--check")) {
		if (!builtRouteIsCurrent(json)) {
			console.error("docs/route.json is out of date, run: npm run build");
			process.exit(1);
		}
	} else {
		writeFileSync(output, json);
	}
}
