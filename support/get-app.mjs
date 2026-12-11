// Downloads the bakery website into ./app the first time, so the emulator can load its firestore.rules.
// To test a local copy instead, set APP_REPO to its folder, e.g. APP_REPO=../coop-bakery
import { execSync } from "node:child_process";
import fs from "node:fs";

if (!fs.existsSync("app/index.html")) {
  const repo = process.env.APP_REPO || "https://github.com/Indeewari04/coop-bakery.git";
  console.log(`Getting the website from ${repo} ...`);
  execSync(`git clone --depth 1 "${repo}" app`, { stdio: "inherit" });
}
