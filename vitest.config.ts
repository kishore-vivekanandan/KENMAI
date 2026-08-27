import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths({ projects: ["./tsconfig.test.json"] })],
  resolve: {
    alias: {
      // `server-only` is a Next.js build-time guard with no runtime; stub it so
      // modules that import it (e.g. src/lib/push.ts) can be unit-tested.
      "server-only": new URL("./src/__tests__/stubs/server-only.ts", import.meta.url).pathname,
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
    coverage: { provider: "v8", reporter: ["text", "lcov"] },
  },
});
