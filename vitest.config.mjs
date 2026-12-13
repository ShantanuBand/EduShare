if (typeof Map.groupBy !== "function") {
  Map.groupBy = (items, callbackFn) => {
    const map = new Map();
    let idx = 0;
    for (const item of items) {
      const key = callbackFn(item, idx++);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    }
    return map;
  };
}

import { defineConfig } from "vitest/config";
import path from "path";
import { fileURLToPath } from "url";
import react from "./frontend/node_modules/@vitejs/plugin-react/dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react({ jsxRuntime: "automatic" })],
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "frontend/src"),
      "@assets": path.resolve(__dirname, "attached_assets"),
      "@workspace/db": path.resolve(__dirname, "lib/db/src/index.js"),
      "drizzle-orm": path.resolve(__dirname, "lib/db/node_modules/drizzle-orm"),
    },
  },
  test: {
    globals: true,
    testTimeout: 60000,
    hookTimeout: 60000,
    include: ["tests/**/*.test.{js,jsx}", "frontend/src/__tests__/**/*.test.{js,jsx}"],
  },
});
