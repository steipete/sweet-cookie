import fs from "node:fs/promises";

const dist = new URL("../dist/", import.meta.url);
await fs.mkdir(dist, { recursive: true });
for (const source of ["manifest.json", "src/popup.html", "src/popup.css"]) {
	const from = new URL(`../${source}`, import.meta.url);
	await fs.copyFile(from, new URL(source.split("/").at(-1), dist));
}
