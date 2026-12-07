import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    setupFiles: "src/configs/tests-setup.ts",
    isolate: true,
    env: loadEnv("test", process.cwd(), ""),
  },
});
