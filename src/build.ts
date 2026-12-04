import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { pathToFileURL } from "node:url";
import { compileRoute, type Area, type Route } from "./compile.ts";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf-8");

export function buildRoute(): { route: Route; errors: string[]; files: Record<string, string> } {
	const areas = JSON.parse(read("areas.json")) as Record<string, Area>;
	const { version } = JSON.parse(read("package.json")) as { version: string };
	const routeFiles = readdirSync(new URL("route/", root))
		.filter((name) => /^act\d+\.txt$/.test(name))
		.sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)))
		.map((name) => ({ file: `route/${name}`, text: read(`route/${name}`) }));
	const { route, errors } = compileRoute(routeFiles, areas, version);
	const text = routeFiles.map(({ text }) => text.replace(/^\uFEFF/, "").trimEnd() + "\n").join("\n");
	const files = {
		"route.json": JSON.stringify(route),
		"source.json": JSON.stringify({ version, areas, text }),
		"compile.js": stripTypeScriptTypes(read("src/compile.ts")),
		"progress.js": stripTypeScriptTypes(read("src/progress.ts")),
	};
	return { route, errors, files };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { errors, files } = buildRoute();
	if (errors.length) {
		console.error(errors.join("\n"));
		process.exit(1);
	}
	const out = new URL("docs/", root);
	mkdirSync(out, { recursive: true });
	for (const [name, content] of Object.entries(files)) writeFileSync(new URL(name, out), content);
}
