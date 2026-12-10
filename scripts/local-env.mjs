// Writes .env.local from the running local Supabase, so the app talks to it.
// Run with: npm run local:env  (after npm run local:start)
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

let out;
try {
  out = execSync("npx supabase status -o json", { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
} catch {
  console.error("Local Supabase is not running. Start Docker Desktop, run `npm run local:start`, then try again.");
  process.exit(1);
}

const json = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
const url = json.API_URL;
const key = json.PUBLISHABLE_KEY ?? json.ANON_KEY;
if (!url || !key) {
  console.error("Could not read the local Supabase address and key. Run `npx supabase status` to check it is running.");
  process.exit(1);
}

if (existsSync(".env.local") && !readFileSync(".env.local", "utf8").includes("127.0.0.1")) {
  console.error(".env.local already points somewhere other than your computer. Rename or delete it first, then try again.");
  process.exit(1);
}

writeFileSync(
  ".env.local",
  `# Written by npm run local:env. Points the app at the local Supabase on this computer.\nNEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}\n`,
);
console.log("Done. .env.local now points at your local Supabase.");
console.log("Next: npm run dev, then open http://localhost:3000");
console.log("Sign-in emails arrive at http://127.0.0.1:54324 (nothing is really sent).");
