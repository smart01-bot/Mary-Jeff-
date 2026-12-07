import { defineConfig } from "astro/config";
import react from "@astrojs/react";

export default defineConfig({
  site: "https://smart01-bot.github.io",
  base: "/Mary-Jeff-",
  output: "static",
  integrations: [react()],
});
