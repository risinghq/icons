import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "icons-studio",
    domains: ["icons.rising.sh"],
    workersDev: false,
    compatibilityDate: "2026-11-01",
    entrypoint: "src/worker.ts",
    observability: { enabled: true, redactQueryString: true, issues: { enabled: true } },
    assets: { runWorkerFirst: true, htmlHandling: "none" },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: "icons-studio", id: "a102cc27-af5f-4c20-90b4-6870931f062d" }),
      LOGIN_LIMIT: bindings.rateLimit({ namespace: "87463", simple: { limit: 10, period: 60 } }),
    },
  },
});
