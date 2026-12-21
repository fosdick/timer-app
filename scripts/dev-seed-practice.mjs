#!/usr/bin/env node
/**
 * DEV ONLY: seed the iOS Simulator app's practice log, so Abhyasa, goals and the
 * Sadhana circle sizes can be tested without practising for six months.
 *
 * Not part of the app: nothing imports this file, so it is never bundled. It
 * writes straight into the simulator app's AsyncStorage files (the
 * `practiceLog` key) from the Mac side. Simulator only; it cannot reach a phone.
 *
 *   node scripts/dev-seed-practice.mjs <profile> [--merge] [--device <udid>] [--no-launch]
 *   node scripts/dev-seed-practice.mjs --restore
 *   node scripts/dev-seed-practice.mjs --list
 *
 * Profiles (each ends today; same output every run):
 *   full      every day for 180 days            → Abhyasa deep purple (180 of 180)
 *   half      every other day for 180 days      → exactly halfway (90 of 180)
 *   steady    about 5 days a week for 180 days  → about two thirds
 *   holiday   steady, then the last 3 weeks off → faded a little, current run 0
 *   beginner  the last 10 days only             → dull green (10 of 180)
 *   week      this week only, Monday to today   → goals partway through the week
 *   clear     no sessions at all
 *
 * The app is stopped first (it caches storage in memory) and launched again
 * after, unless --no-launch. A real (not seeded) log it replaces is backed up
 * inside the simulator app's container first; --restore puts the newest real
 * backup back. Note --merge keeps real sessions next to seeded ones, and that
 * mixed log is backed up as real.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BUNDLE = "com.example.timer-app";
const KEY = "practiceLog";
const SPAN = 180;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const device = opt("--device") ?? "booted";
const profile = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--device");

const PROFILES = ["full", "half", "steady", "holiday", "beginner", "week", "clear"];
if (flag("--list") || (!profile && !flag("--restore"))) {
  console.log(`Profiles: ${PROFILES.join(", ")}  (or --restore)`);
  process.exit(profile || flag("--list") ? 0 : 1);
}
if (profile && !PROFILES.includes(profile)) {
  console.error(`Unknown profile "${profile}". Profiles: ${PROFILES.join(", ")}`);
  process.exit(1);
}

// ── where the simulator app keeps AsyncStorage ─────────────────────────────
const sim = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8" }).trim();
let container;
try {
  container = sim("get_app_container", device, BUNDLE, "data");
} catch {
  console.error(`The app (${BUNDLE}) is not installed on simulator "${device}", or no simulator is booted.`);
  process.exit(1);
}
const dir = join(container, "Library", "Application Support", BUNDLE, "RCTAsyncLocalStorage_V1");
const manifestPath = join(dir, "manifest.json");
const md5 = (s) => createHash("md5").update(s).digest("hex");
// Values over 1 KB live in a file named md5(key); smaller ones inline in the manifest.
const readKey = (manifest, key) => {
  if (!(key in manifest)) return null;
  if (manifest[key] !== null) return manifest[key];
  const f = join(dir, md5(key));
  return existsSync(f) ? readFileSync(f, "utf8") : null;
};
const writeKey = (manifest, key, value) => {
  writeFileSync(join(dir, md5(key)), value);
  manifest[key] = null;
  writeFileSync(manifestPath, JSON.stringify(manifest));
};

try {
  sim("terminate", device, BUNDLE);
} catch {
  // not running
}
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
const current = readKey(manifest, KEY);

if (flag("--restore")) {
  // The newest backup of a real (not seeded) log.
  const backups = readdirSync(container)
    .filter((f) => f.startsWith("practiceLog.backup-"))
    .sort()
    .filter((f) => !isSeeded(readFileSync(join(container, f), "utf8")));
  if (backups.length === 0) {
    console.error("No backup of a real log to restore.");
    process.exit(1);
  }
  const last = backups[backups.length - 1];
  writeKey(manifest, KEY, readFileSync(join(container, last), "utf8"));
  console.log(`Restored ${last}.`);
} else {
  // Back up a real log only: a seeded one is not worth keeping.
  if (current && !isSeeded(current)) {
    const name = `practiceLog.backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    writeFileSync(join(container, name), current);
    console.log(`Backed up the current log: ${join(container, name)}`);
  }
  const cards = parseCards(readKey(manifest, "sadhana_cards"));
  const seeded = build(profile, cards);
  const kept = flag("--merge") && current ? JSON.parse(current).sessions ?? [] : [];
  const sessions = [...kept, ...seeded].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  writeKey(manifest, KEY, JSON.stringify({ v: 1, sessions }));
  const days = new Set(seeded.map((s) => s.localDate)).size;
  console.log(`Seeded "${profile}": ${seeded.length} sessions on ${days} days${kept.length ? `, kept ${kept.length}` : ""}.`);
}

if (!flag("--no-launch")) {
  sim("launch", device, BUNDLE);
  console.log("Launched the app.");
}

// ── the seeded sessions ─────────────────────────────────────────────────────
function isSeeded(raw) {
  try {
    const sessions = JSON.parse(raw).sessions ?? [];
    return sessions.length > 0 && sessions.every((s) => s.settings?.seeded === true);
  } catch {
    return false;
  }
}

function parseCards(raw) {
  try {
    const v = JSON.parse(raw ?? "null");
    const list = Array.isArray(v) ? v : Array.isArray(v?.cards) ? v.cards : [];
    return list.filter((c) => c && c.id && c.tab);
  } catch {
    return [];
  }
}

/** A small seeded random, so a profile gives the same log every run. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function build(name, cards) {
  const rand = rng(name.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const mondayBack = (today.getDay() + 6) % 7;
  const practised = (back) => {
    switch (name) {
      case "full":
        return back < SPAN;
      case "half":
        return back < SPAN && back % 2 === 0;
      case "steady":
        return back < SPAN && rand() < 0.72;
      case "holiday":
        return back >= 21 && back < SPAN && rand() < 0.72;
      case "beginner":
        return back < 10;
      case "week":
        return back <= mondayBack && back !== 1; // Monday to today, one day off
      default:
        return false;
    }
  };
  const byTab = (tab) => cards.filter((c) => c.tab === tab);
  const out = [];
  for (let back = SPAN + 30; back >= 0; back--) {
    if (!practised(back)) continue;
    const day = new Date(today);
    day.setDate(today.getDate() - back);
    // A morning practice: yoga most days, then pranayama, sometimes meditation.
    let t = new Date(day);
    t.setHours(6, Math.floor(rand() * 50), 0, 0);
    const plan = [];
    if (rand() < 0.8) plan.push(["yoga", 20 + Math.floor(rand() * 40)]);
    if (rand() < 0.7) plan.push(["breath", 6 + Math.floor(rand() * 12)]);
    if (rand() < 0.45 || plan.length === 0) plan.push(["meditation", 10 + Math.floor(rand() * 15)]);
    for (const [kind, min] of plan) {
      const tab = kind === "breath" ? "breath" : kind;
      const pool = byTab(tab);
      const card = pool.length && rand() < 0.7 ? pool[Math.floor(rand() * pool.length)] : null;
      out.push(session(kind, t, min * 60, card));
      t = new Date(t.getTime() + (min + 2) * 60_000);
    }
  }
  return out;
}

function session(kind, start, durationSec, card) {
  const pad = (n) => String(n).padStart(2, "0");
  const localDate = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
  const names = { yoga: "Hatha", breath: "Nadi Shodhana", meditation: "Vagus" };
  return {
    v: 1,
    id: `seed-${kind}-${start.getTime()}`,
    kind,
    name: card?.name ?? names[kind],
    startedAt: start.toISOString(),
    localDate,
    localTime: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
    utcOffsetMin: -start.getTimezoneOffset(),
    durationSec,
    plannedSec: kind === "yoga" ? null : durationSec,
    outcome: "completed",
    settings: { seeded: true },
    ...(card ? { sadhanaId: card.id, sadhanaName: card.name } : {}),
  };
}
