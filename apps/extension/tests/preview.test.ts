import { describe, expect, it } from "vitest";

import { buildRedactedPreview } from "../src/preview.js";

describe("extension preview", () => {
	it("masks short and long values identically", () => {
		const cookies = [
			{ name: "theme", value: "orange-demo", domain: "example.test" },
			{ name: "layout", value: "grid", domain: "example.test" },
		];
		expect(buildRedactedPreview(cookies)).toBe(
			"cookies: 2\n\nby domain:\nexample.test: 2\n\nsample:\ntheme=••••••\nlayout=••••••",
		);
	});

	it("limits the sample and groups missing domains without reading values", () => {
		const cookies = Array.from({ length: 7 }, (_, i) => ({
			name: `sample${i}`,
			get value(): never {
				throw new Error("the preview must not access values");
			},
		}));
		const preview = buildRedactedPreview(cookies);
		expect(preview).toContain("unknown: 7");
		expect(preview).toContain("sample5=");
		expect(preview).not.toContain("sample6=");
	});

	it("has no sample when the export is empty", () => {
		expect(buildRedactedPreview([])).toBe("cookies: 0\n\nby domain:\n—\n\nsample:\n—");
	});
});
