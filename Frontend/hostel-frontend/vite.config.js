import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { platform } from "node:process";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const workspaceId = createHash("sha256").update(import.meta.url).digest("hex").slice(0, 16);

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Keep Windows development cache renames off the project drive.
  cacheDir: command === "serve" && platform === "win32"
    ? join(tmpdir(), "kaizen-vite", workspaceId)
    : undefined,
}));
