import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readdirSync, copyFileSync } from "node:fs";
// Exclude retired library artwork and scripts from the deployed app.
export default defineConfig({
  plugins: [
    react(),
    {
      name: "club19-public",
      apply: "build",
      config() {
        return { build: { copyPublicDir: false } };
      },
      writeBundle() {
        for (const name of readdirSync("public")) {
          if (
            /^(?:club19(?:-192\.png|-512\.png|\.svg|\.webmanifest)|(?:savefile|screenfile)\.webmanifest|(?:barlow|dmsans)(?:\.woff2|-license\.txt)|club-worker\.js|(?:lounge|spaces)\.webp)$/.test(
              name,
            )
          )
            copyFileSync("public/" + name, "dist/" + name);
        }
      },
    },
  ],
});
