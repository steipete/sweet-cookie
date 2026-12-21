import type { ExportedCookie } from "./cookie-export.js";

type PreviewCookie = Pick<ExportedCookie, "name" | "domain">;

export function buildRedactedPreview(cookies: readonly PreviewCookie[]): string {
	const byDomain = new Map<string, number>();
	for (const { domain = "unknown" } of cookies) {
		byDomain.set(domain, (byDomain.get(domain) ?? 0) + 1);
	}
	const domains = [...byDomain]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 8)
		.map(([domain, count]) => `${domain}: ${count}`)
		.join("\n");

	const sample = cookies
		.slice(0, 6)
		.map(({ name }) => `${name}=••••••`)
		.join("\n");
	return `cookies: ${cookies.length}\n\nby domain:\n${domains || "—"}\n\nsample:\n${sample || "—"}`;
}
