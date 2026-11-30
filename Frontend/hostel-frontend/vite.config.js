import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { platform } from "node:process";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const workspaceId = createHash("sha256").update(import.meta.url).digest("hex").slice(0, 16);
const readIntro = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n").trim();

export default defineConfig(({ command }) => ({
  plugins: [react(), {
    name: "kaizen-startup-intro",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const css = readIntro("./src/components/KaizenIntro.css");
        const markup = readIntro("./src/startup/intro.html");
        const script = readIntro("./src/startup/intro.js");
        return html.replace(/<link rel="stylesheet"[^>]*>/g, link => link.replace(
          'rel="stylesheet"', 'rel="stylesheet" media="print" data-kaizen-style'
        )).replace("<!-- kaizen-intro-head -->", () => `<style>${css}</style>`)
          .replace("<!-- kaizen-intro-body -->", () => `${markup}<script>${script}</script>`);
      },
    },
  }],
  // Keep Windows development cache renames off the project drive.
  cacheDir: command === "serve" && platform === "win32"
    ? join(tmpdir(), "kaizen-vite", workspaceId)
    : undefined,
}));
