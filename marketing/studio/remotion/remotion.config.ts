import { Config } from "@remotion/cli/config";
import fs from "fs";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setEntryPoint("src/index.ts");

// Use the browser already on the machine instead of downloading one (cloud sessions have Playwright's headless shell).
const local = [
  process.env.REMOTION_BROWSER,
  "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell",
].find((p) => p && fs.existsSync(p));
if (local) Config.setBrowserExecutable(local);
