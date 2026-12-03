import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://wordnifty.com",
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
});
