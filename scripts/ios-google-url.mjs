// Puts the Google sign-in URL scheme (REVERSED_CLIENT_ID) from GoogleService-Info.plist into the iOS app's Info.plist.
// Run after you download GoogleService-Info.plist from Firebase into ios/App/App/ (see IOS.md). Safe to run again.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "..", "ios", "App", "App");
const gsPath = join(app, "GoogleService-Info.plist");
const infoPath = join(app, "Info.plist");
const BUNDLE_ID = "com.by3ha.itsmyturn";

if (!existsSync(gsPath)) {
  console.log("No ios/App/App/GoogleService-Info.plist yet — skipping the Google URL scheme (see IOS.md, step 3).");
  process.exit(0);
}
const gs = readFileSync(gsPath, "utf8");
const value = key => (gs.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`)) || [])[1];
const reversed = value("REVERSED_CLIENT_ID"), bundle = value("BUNDLE_ID");
if (bundle && bundle !== BUNDLE_ID) console.warn(`Warning: GoogleService-Info.plist is for "${bundle}", but the app's bundle ID is "${BUNDLE_ID}".`);
if (!reversed) {
  console.error("GoogleService-Info.plist has no REVERSED_CLIENT_ID. Turn on Google sign-in in Firebase (Authentication → Sign-in method), then download the file again.");
  process.exit(1);
}
const info = readFileSync(infoPath, "utf8");
const scheme = /(<key>CFBundleURLName<\/key>\s*<string>google-sign-in<\/string>\s*<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>)([^<]*)(<\/string>)/;
if (!scheme.test(info)) { console.error("Couldn't find the google-sign-in URL type in Info.plist."); process.exit(1); }
const updated = info.replace(scheme, `$1${reversed}$3`);
if (updated !== info) writeFileSync(infoPath, updated);
console.log(`Google sign-in URL scheme set to ${reversed}`);
