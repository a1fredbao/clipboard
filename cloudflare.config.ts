import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "clipboard",
		compatibilityDate: "2025-06-16",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "src/index.ts",
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: true,
		},
		env: {
			CLIPBOARD_KV: bindings.kv({
				id: "a6f0355c414343d5895c72b9a9a800a4",
			}),
			ASSETS: bindings.assets(),
		},
	},
});
