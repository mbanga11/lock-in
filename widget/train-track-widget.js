// Train & Track widget for Scriptable (iPhone).
// Shows today's calories left, protein, weight, workout progress and logging streak
// from the private lock-in-data repo. Tap the widget to open the app.
//
// First run: open this script inside Scriptable and paste a GitHub token when asked.
// The token is stored in the iOS Keychain, never in this file.
// To change the token later, run the script in Scriptable and pick "Change token".

const REPO = "mbanga11/lock-in-data";
const APP_URL = "https://mbanga11.github.io/lock-in/";
const TARGET = { cal: 2400, protein: 180 };
const KEY = "train_track_github_token";

const C = {
  bg: new Color("#0B1F3A"), card: new Color("#132D4E"), track: new Color("#1E3A5F"),
  mint: new Color("#7ED9A3"), white: Color.white(), mute: new Color("#7A90A8"),
  orange: new Color("#F5A85B"), blue: new Color("#6EA2FF"),
};

// ---------- token ----------
async function askToken() {
  const a = new Alert();
  a.title = "GitHub token";
  a.message = "Paste a fine-grained token with read access to " + REPO + ". It's saved in your iPhone Keychain.";
  a.addSecureTextField("github_pat_…", "");
  a.addAction("Save");
  a.addCancelAction("Cancel");
  if ((await a.present()) === -1) return null;
  const t = a.textFieldValue(0).replace(/[^\x21-\x7E]/g, "");
  if (t) Keychain.set(KEY, t);
  return t || null;
}

let preview = null;
if (config.runsInApp) {
  if (!Keychain.contains(KEY)) {
    await askToken();
  } else {
    const m = new Alert();
    m.title = "Train & Track widget";
    m.addAction("Preview medium");
    m.addAction("Preview small");
    m.addAction("Change token");
    m.addCancelAction("Close");
    const pick = await m.present();
    if (pick === 2) await askToken();
    if (pick === -1) { Script.complete(); return; }
    preview = pick === 1 ? "small" : "medium";
  }
}
const token = Keychain.contains(KEY) ? Keychain.get(KEY) : null;

// ---------- data ----------
async function gh(path, raw) {
  const r = new Request(`https://api.github.com/repos/${REPO}/contents/${path}?t=${Date.now()}`);
  r.headers = { Authorization: `Bearer ${token}`, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" };
  try {
    const j = await r.loadJSON();
    return r.response && r.response.statusCode === 200 ? j : { __status: r.response ? r.response.statusCode : 0 };
  } catch (e) { return { __status: -1 }; }
}
const fmtDate = d => { const f = new DateFormatter(); f.dateFormat = "yyyy-MM-dd"; return f.string(d); };
const shift = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const n = v => Math.round(v).toLocaleString();

let state = { error: null };
if (!token) state.error = "Open Scriptable and run this script to add your token.";
else {
  const today = new Date();
  const [day, dir] = await Promise.all([gh(`data/days/${fmtDate(today)}.json`, true), gh("data/days", false)]);
  if (dir.__status === 401) state.error = "Token rejected. Run the script in Scriptable → Change token.";
  else if (dir.__status === -1) state.error = "Offline. Showing nothing until it reconnects.";
  else {
    const d = day && !day.__status ? day : {};
    const food = d.food || [];
    const cal = food.reduce((s, f) => s + (+f.cal || 0), 0);
    const protein = food.reduce((s, f) => s + (+f.p || 0), 0);
    const sets = ((d.lift && d.lift.exercises) || []).flatMap(x => x.sets || []);
    const names = new Set(Array.isArray(dir) ? dir.map(f => f.name.replace(".json", "")) : []);
    let streak = 0, cur = names.has(fmtDate(today)) ? today : shift(today, -1);
    while (names.has(fmtDate(cur))) { streak++; cur = shift(cur, -1); }
    state = {
      cal, protein, left: TARGET.cal - cal,
      weight: d.weight, workout: d.lift && d.lift.workout,
      setsDone: sets.filter(s => s.d).length, setsTotal: sets.length,
      cardio: (d.cardio || []).length, streak,
    };
  }
}

// ---------- drawing ----------
function bar(w, h, frac, color) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h); ctx.opaque = false; ctx.respectScreenScale = true;
  const r = h / 2;
  const track = new Path(); track.addRoundedRect(new Rect(0, 0, w, h), r, r);
  ctx.addPath(track); ctx.setFillColor(C.track); ctx.fillPath();
  const fw = Math.max(h, Math.min(1, Math.max(0, frac)) * w);
  if (frac > 0) { const p = new Path(); p.addRoundedRect(new Rect(0, 0, fw, h), r, r); ctx.addPath(p); ctx.setFillColor(color); ctx.fillPath(); }
  return ctx.getImage();
}
function text(stack, str, size, color, weight) {
  const t = stack.addText(String(str));
  t.font = weight === "bold" ? Font.boldRoundedSystemFont(size) : weight === "heavy" ? Font.heavyRoundedSystemFont(size) : Font.semiboldRoundedSystemFont(size);
  t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = 0.6;
  return t;
}
function symbol(stack, name, size, color) {
  const s = stack.addImage(SFSymbol.named(name).image);
  s.imageSize = new Size(size, size); s.tintColor = color;
  return s;
}
function header(w) {
  const h = w.addStack(); h.centerAlignContent();
  text(h, "TRAIN & TRACK", 10, C.mint, "heavy");
  h.addSpacer();
  if (state.streak) { symbol(h, "flame.fill", 10, C.orange); h.addSpacer(2); text(h, state.streak, 10, C.white, "bold"); }
}
function calorieBlock(stack, big) {
  const over = state.left < 0;
  text(stack, n(Math.abs(state.left)), big ? 34 : 30, over ? C.orange : C.white, "heavy");
  text(stack, over ? "kcal over" : "kcal left", 11, C.mute);
  stack.addSpacer(6);
  stack.addImage(bar(big ? 130 : 120, 6, state.cal / TARGET.cal, over ? C.orange : C.mint));
  stack.addSpacer(8);
  const p = stack.addStack(); p.centerAlignContent();
  text(p, `${n(state.protein)}`, 13, C.white, "bold"); text(p, ` / ${TARGET.protein}g protein`, 11, C.mute);
  stack.addSpacer(4);
  stack.addImage(bar(big ? 130 : 120, 6, state.protein / TARGET.protein, C.blue));
}
function statRow(stack, sym, label, value, color) {
  const r = stack.addStack(); r.centerAlignContent();
  symbol(r, sym, 12, color); r.addSpacer(6);
  text(r, label, 11, C.mute); r.addSpacer();
  text(r, value, 13, C.white, "bold");
}

const family = config.widgetFamily || preview || "medium";
const w = new ListWidget();
w.url = APP_URL;
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

if (family === "accessoryRectangular" || family === "accessoryInline" || family === "accessoryCircular") {
  // Lock Screen
  if (state.error) text(w, "Train & Track: open Scriptable", 12, Color.white());
  else if (family === "accessoryCircular") {
    w.addSpacer(); const s = w.addStack(); s.addSpacer(); text(s, n(Math.max(0, state.left)), 14, Color.white(), "heavy"); s.addSpacer();
    const l = w.addStack(); l.addSpacer(); text(l, "left", 9, Color.white()); l.addSpacer(); w.addSpacer();
  } else if (family === "accessoryInline") {
    text(w, `${n(Math.max(0, state.left))} kcal left · ${n(state.protein)}g P`, 12, Color.white());
  } else {
    text(w, "TRAIN & TRACK", 10, Color.white(), "heavy");
    text(w, `${n(Math.max(0, state.left))} kcal left`, 15, Color.white(), "bold");
    text(w, `${n(state.protein)}/${TARGET.protein}g protein${state.weight != null ? " · " + state.weight + " lb" : ""}`, 11, Color.white());
  }
} else {
  w.backgroundColor = C.bg;
  w.setPadding(14, 14, 14, 14);
  header(w);
  w.addSpacer(8);
  if (state.error) {
    text(w, state.error, 12, C.mute).lineLimit = 4;
    w.addSpacer();
  } else if (family === "small") {
    calorieBlock(w, false);
    w.addSpacer();
  } else {
    const row = w.addStack();
    const left = row.addStack(); left.layoutVertically();
    calorieBlock(left, true);
    row.addSpacer(14);
    const right = row.addStack(); right.layoutVertically();
    right.backgroundColor = C.card; right.cornerRadius = 12; right.setPadding(10, 10, 10, 10);
    statRow(right, "scalemass.fill", "Weight", state.weight != null ? `${state.weight} lb` : "--", C.blue);
    right.addSpacer(8);
    statRow(right, "dumbbell.fill", state.workout || "Lift", state.setsTotal ? `${state.setsDone}/${state.setsTotal}` : "--", C.mint);
    right.addSpacer(8);
    statRow(right, "figure.run", "Cardio", `${state.cardio}`, C.orange);
    w.addSpacer();
  }
}

if (config.runsInWidget) Script.setWidget(w);
else if (family === "small") await w.presentSmall();
else await w.presentMedium();
Script.complete();
