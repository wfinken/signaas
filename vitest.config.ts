import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    {
      // Wrangler compiles .wasm imports; this does the same for the tests.
      name: "wasm-module",
      enforce: "pre",
      load(id) {
        if (!id.endsWith(".wasm")) return null;
        return `import { readFileSync } from "node:fs";
export default new WebAssembly.Module(readFileSync(${JSON.stringify(id)}));`;
      },
    },
  ],
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
    server: { deps: { inline: [/@resvg/] } },
  },
});
