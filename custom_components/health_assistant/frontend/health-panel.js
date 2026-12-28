/* Health Assistant — sidebar panel for Home Assistant.
 * Plain web component, no build step. Talks to the integration over websocket
 * (health_assistant/* commands). All data is stored metric; converted here for display.
 */
const DOMAIN = "health_assistant";
const LB = 2.2046226218;
const OZ_G = 28.349523125;
const MI_M = 1609.344;
/* Water glasses (12 oz each). Outlines use currentColor so they work in light and dark themes. */
const GLASS_EMPTY = `<svg class="glass" viewBox="0 0 74.71 122.88" aria-hidden="true"><path fill="currentColor" d="M0,14.82a2.62,2.62,0,0,1,0-.56q0-.3,0-.63C0,9.36,4.56,5.77,11.92,3.4,18.48,1.3,27.47,0,37.35,0S56.23,1.3,62.79,3.4c7.36,2.37,11.92,6,11.92,10.23a6.16,6.16,0,0,1-.34,2l-8.9,95.75a13.27,13.27,0,0,1-3.72,8.18h0a11.14,11.14,0,0,1-8,3.33H21.61a11.1,11.1,0,0,1-7.95-3.31A13.47,13.47,0,0,1,9.9,111.4L0,14.82Zm15.05,44a2.43,2.43,0,1,1,4.83-.5l1.25,12.24a2.43,2.43,0,1,1-4.83.49L15.08,58.8Zm2.14,21a2.43,2.43,0,1,1,4.83-.49l2.24,21.92a2.42,2.42,0,1,1-4.82.5L17.22,79.75ZM5.55,21.11l9.18,89.79a8.67,8.67,0,0,0,2.37,5.23A6.3,6.3,0,0,0,21.61,118H53.76a6.35,6.35,0,0,0,4.55-1.89h0a8.34,8.34,0,0,0,2.34-5.18L69,21.21a32,32,0,0,1-6.19,2.65C56.23,26,47.23,27.27,37.35,27.27S18.48,26,11.92,23.86a31.89,31.89,0,0,1-6.37-2.75ZM69.6,14.55l.05-.54a2.5,2.5,0,0,1,.16-.68c-.33-1.82-3.51-3.71-8.5-5.31-6.09-1.95-14.55-3.15-24-3.15S19.48,6.07,13.4,8c-5.27,1.7-8.53,3.7-8.53,5.61s3.26,3.92,8.53,5.61c6.08,2,14.55,3.16,24,3.16s17.87-1.21,24-3.16c4.43-1.42,7.44-3.06,8.29-4.69Z"/></svg>`;
const GLASS_FULL = `<svg class="glass" viewBox="0 0 74.06 122.88" aria-hidden="true"><path fill="#1f8fbf" d="M4.71,43.34c10.83,9.12,23.13,6.11,35.71,3,9.26-2.26,18.66-4.56,27.84-2.19l.39.1-5.09,65.47a11.18,11.18,0,0,1-3.16,7.06,9.46,9.46,0,0,1-6.74,2.81H21.08a9.25,9.25,0,0,1-6.64-2.77,11.93,11.93,0,0,1-3.27-7.09L3.78,42.56l.93.78Z"/><path fill="#48c1ec" fill-rule="evenodd" d="M4.4,45.8c19,16,42.17-4.62,63.74,1l-5.06,65.06c-.4,5.17-4.24,9.43-9.42,9.43H21.08c-5.18,0-8.86-4.28-9.42-9.43L4.4,45.8Z"/><path fill="currentColor" d="M0,14.11a1.47,1.47,0,0,1,0-.47A4.63,4.63,0,0,1,0,13c0-3.93,4.4-7.3,11.51-9.58C18.07,1.3,27.1,0,37,0S56,1.3,62.56,3.41c7.11,2.28,11.5,5.65,11.5,9.58a5.52,5.52,0,0,1-.32,1.84l-9,97.13a12.65,12.65,0,0,1-3.54,7.79h0a10.48,10.48,0,0,1-7.5,3.13H21.08a10.39,10.39,0,0,1-7.48-3.12A12.79,12.79,0,0,1,10,112L0,14.11ZM3.81,19l9.48,92.69a9.53,9.53,0,0,0,2.63,5.79,7.2,7.2,0,0,0,5.16,2.15H53.66a7.28,7.28,0,0,0,5.19-2.16,9.42,9.42,0,0,0,2.6-5.76l8.6-92.57a28.61,28.61,0,0,1-7.49,3.48C56,24.69,47,26,37,26s-19-1.3-25.52-3.41A28.08,28.08,0,0,1,3.81,19Zm66.7-4.86.07-.65a1.54,1.54,0,0,1,.19-.64c-.18-2.27-3.67-4.5-9.22-6.28C55.31,4.53,46.64,3.29,37,3.29S18.75,4.53,12.51,6.53C6.81,8.36,3.29,10.66,3.29,13s3.52,4.64,9.22,6.47c6.24,2,14.91,3.24,24.52,3.24s18.28-1.24,24.52-3.24c4.8-1.54,8-3.41,9-5.36Z"/><path fill="#fff" d="M14.46,62.79a1.64,1.64,0,1,1,3.27-.33L19,74.86a1.64,1.64,0,1,1-3.26.33l-1.27-12.4ZM16.63,84a1.64,1.64,0,0,1,3.27-.34l2.27,22.22a1.65,1.65,0,0,1-1.47,1.8,1.63,1.63,0,0,1-1.79-1.46L16.63,84Z"/></svg>`;

const MEALS = ["breakfast", "lunch", "dinner", "snack"];
/** Meal to suggest from the time of day. */
const mealForNow = (h = new Date().getHours() + new Date().getMinutes() / 60) =>
  h >= 4 && h < 10.5 ? "breakfast" : h >= 10.5 && h < 14.5 ? "lunch" : h >= 16.5 && h < 21 ? "dinner" : "snack";
const TABS = [
  { id: "learn", label: "Learn", icon: "mdi:lightbulb-on-outline", title: "Learn" },
  { id: "workout", label: "Workout", icon: "mdi:dumbbell", title: "Workout" },
  { id: "nutrition", label: "Nutrition", icon: "mdi:silverware-fork-knife", title: "Nutrition" },
  { id: "profile", label: "Profile", icon: "mdi:account-circle", title: "Profile" },
];
const SET_TYPES = {
  working: { label: "Working set", short: null, cls: "work" },
  warmup: { label: "Warm-up", short: "W", cls: "warm" },
  drop: { label: "Drop set", short: "D", cls: "drop" },
  failure: { label: "Failure", short: "F", cls: "fail" },
  negative: { label: "Negatives", short: "N", cls: "neg" },
};
const EFFORT = [
  [10, "Maximum effort", "Couldn't have done another rep"],
  [9, "Very hard", "Could have done 1 more rep"],
  [8, "Hard", "Could have done 2 more reps"],
  [7, "Moderate", "Could have done 3 more reps"],
  [6, "Easy", "No real effort, 4+ reps left"],
];
const MAX_SAFE_DEFICIT = 600;
const HARD_SET_REST_S = 180; // rest after an effort-10 or failure set
const DEFICIT_WARNING = "Modern research suggests that a caloric deficit of more than 500-600 calories per day can be dangerous, and cause you to lose fat and muscle, even with high protein intake. We suggest a smaller deficit.";
const REST_OPTIONS = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];
const VITALS = {
  weight: { label: "Weight", icon: "mdi:scale-bathroom" },
  body_fat: { label: "Body fat", icon: "mdi:percent", unit: "%" },
  blood_pressure: { label: "Blood pressure", icon: "mdi:heart", unit: "mmHg" },
  heart_rate: { label: "Heart rate", icon: "mdi:heart-pulse", unit: "bpm" },
  hrv: { label: "HRV", icon: "mdi:pulse", unit: "ms" },
  spo2: { label: "Blood oxygen", icon: "mdi:water-percent", unit: "%" },
  respiration: { label: "Respiration", icon: "mdi:lungs", unit: "br/min" },
  height: { label: "Height", icon: "mdi:human-male-height" },
};
const PR_LABELS = {
  max_weight: "Heaviest weight", max_e1rm: "Best est. 1RM",
  max_reps: "Most reps", max_volume_set: "Best set volume",
  max_count: "New best", min_assist: "Least assistance",
};

/* ---------------------------------------------------------------- helpers */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* --- Markdown for Learn lessons (data/lessons/*.md). Small and safe: everything is escaped
   first, then a known set of formatting is added back. Links may only be http(s), mailto or
   relative (relative ones point into the lessons folder). */
function mdToHtml(src, base = "") {
  const safeUrl = (u) => {
    u = u.trim();
    if (/^(https?:|mailto:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith("//")) return "#";
    return u.startsWith("/") ? u : `${base}/${u.replace(/^\.\//, "")}`;
  };
  const inline = (t) => {
    const codes = [];
    t = esc(t).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
    t = t
      .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, a, u, ti) => `<img src="${safeUrl(u)}" alt="${a}"${ti ? ` title="${ti}"` : ""} loading="lazy">`)
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, l, u) => { const h = safeUrl(u); return `<a href="${h}"${/^https?:/i.test(h) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${l}</a>`; })
      .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<strong>${a || b}</strong>`)
      .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\*)/g, "$1<em>$2</em>")
      .replace(/(^|[^_\w])_([^_\s][^_]*)_(?![_\w])/g, "$1<em>$2</em>")
      .replace(/~~([^~]+)~~/g, "<del>$1</del>");
    return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
  };
  const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;
  const isBlockStart = (l) => /^(#{1,6}\s|>|```|\s*([-*+]|\d+[.)])\s|\s*(-{3,}|\*{3,}|_{3,})\s*$|\|)/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^```\s*(\S*)/))) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`); continue;
    }
    if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) { const n = m[1].length; out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    if (/^>/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      out.push(`<blockquote>${mdToHtml(buf.join("\n"), base)}</blockquote>`); continue;
    }
    if (/^\|/.test(l) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const cells = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = cells(l); i += 2;
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(`<div class="mdtable"><table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if ((m = l.match(/^\s*([-*+]|\d+[.)])\s+/))) {
      const ordered = /\d/.test(m[1]);
      const items = [];
      while (i < lines.length && (m = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)/)) && /\d/.test(m[1]) === ordered) {
        let text = m[2]; i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s/.test(lines[i])) text += " " + lines[i++].trim();
        const task = text.match(/^\[([ xX])\]\s+(.*)/);
        items.push(task ? `<li class="task">${task[1] === " " ? "☐" : "☑"} ${inline(task[2])}</li>` : `<li>${inline(text)}</li>`);
      }
      out.push(ordered ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`); continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) buf.push(lines[i++].trim());
    if (!buf.length) { buf.push(lines[i++].trim()); }
    out.push(`<p>${buf.map(inline).join(" ")}</p>`);
  }
  return out.join("\n");
}
const r0 = (n) => (n == null || isNaN(n) ? "–" : Math.round(n).toLocaleString());
const r1 = (n) => (n == null || isNaN(n) ? "–" : (Math.round(n * 10) / 10).toLocaleString());
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pad = (n) => String(n).padStart(2, "0");
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return localDate(d); };
const fmtDur = (s) => { if (s == null) return "–"; s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
/** Time typed into a set: "1:05:30" or "25:00", or digits filled from the right like a
    stopwatch ("130" = 1:30, "13000" = 1:30:00), so the number pad works without a colon key. */
const parseTime = (v) => {
  v = String(v ?? "").trim();
  if (!v) return null;
  const parts = v.includes(":") ? v.split(":").map((x) => Number(x || 0))
    : (() => { const d = v.replace(/\D/g, "").slice(-6).padStart(6, "0"); return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].map(Number); })();
  if (parts.some((n) => isNaN(n))) return null;
  return parts.reduce((t, n) => t * 60 + n, 0);
};
/* The one "Type" menu when adding an exercise mid-workout: [label, kind, equipment]. */
const QUICK_TYPES = [["Machine", "weight_reps", "Machine"], ["Barbell", "weight_reps", "Barbell"], ["Dumbbell", "weight_reps", "Dumbbell"],
  ["Cable", "weight_reps", "Cable"], ["Kettlebell", "weight_reps", "Kettlebell"], ["Band", "weight_reps", "Band"],
  ["Bodyweight", "bodyweight_reps", "Bodyweight"], ["Assisted machine", "assisted_reps", "Machine"],
  ["Timed hold (plank, hang)", "duration", "Bodyweight"], ["Cardio", "cardio", "Machine"], ["Other", "weight_reps", "Other"]];
/* Sets that take a number in the set list. A failure set is still a working set, so it
   uses up its number (1 · F · 3); warm-ups, drops and negatives don't. */
const numbered = (type) => type === "working" || type === "failure";
const isCardio = (kind) => kind === "cardio" || kind === "distance";
const fmtNum = (v) => (v == null ? "–" : Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }));
const fmtRest = (s) => (!s ? "Off" : s % 60 ? fmtDur(s) : `${s / 60} min`);
const fmtDate = (iso, opts = { weekday: "short", month: "short", day: "numeric" }) => new Date(iso).toLocaleDateString(undefined, opts);
const fmtTime = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const num = (v) => (v === "" || v == null ? null : Number(v));
const toLocalInput = (d = new Date()) => `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const icon = (name, cls = "") => `<ha-icon class="${cls}" icon="${name}"></ha-icon>`;
const now = () => Date.now() / 1000;
const rid = () => Math.random().toString(16).slice(2, 14);

class Units {
  constructor(system) { this.imp = system === "imperial"; }
  get w() { return this.imp ? "lb" : "kg"; }
  get wCol() { return this.imp ? "lbs" : "kg"; }
  wOut(kg, digits = 1) { if (kg == null || isNaN(kg)) return null; const v = this.imp ? kg * LB : kg; const f = 10 ** digits; return Math.round(v * f) / f; }
  wIn(v) { return v == null || v === "" ? null : (this.imp ? Number(v) / LB : Number(v)); }
  h(cm) { if (cm == null) return "–"; if (!this.imp) return `${r0(cm)} cm`; const t = cm / 2.54; let ft = Math.floor(t / 12), inch = Math.round(t - ft * 12); if (inch === 12) { ft++; inch = 0; } return `${ft}′ ${inch}″`; }
  get d() { return this.imp ? "mi" : "km"; }
  dOut(m) { return m == null ? null : Math.round((this.imp ? m / MI_M : m / 1000) * 100) / 100; }
  dIn(v) { return v == null || v === "" ? null : Number(v) * (this.imp ? MI_M : 1000); }
  /** How a cardio exercise is measured: { type: "distance" | "count" | "none", unit, out, in }.
      Distances are stored in meters and shown in the exercise's unit. */
  measure(ex) {
    const m = ex?.measure || (ex?.kind === "distance" ? "auto" : "none");
    const id = m === "auto" ? (this.imp ? "mi" : "km") : m === "auto_short" ? (this.imp ? "yd" : "m") : m;
    const f = { mi: MI_M, km: 1000, yd: 0.9144, m: 1 }[id];
    if (f) {
      const dp = f >= 1000 ? 100 : 1; // miles and km to 2 decimals, yards and meters whole
      return { type: "distance", unit: id, out: (v) => (v == null ? null : Math.round((v / f) * dp) / dp), in: (v) => (v === "" || v == null ? null : Number(v) * f) };
    }
    if (id === "none") return { type: "none", unit: "" };
    return { type: "count", unit: id, out: (v) => v, in: (v) => (v === "" || v == null ? null : Math.round(Number(v))) };
  }
}

/* Nutrient maths for a food + portion. */
function portion(food, amount, unit) {
  amount = Number(amount) || 0;
  const keys = ["kcal", "protein", "fat", "carbs", "fiber"];
  const out = { grams: null };
  if (food.per_100g) {
    const sg = food.serving_g || 100;
    const grams = unit === "g" ? amount : unit === "oz" ? amount * OZ_G : amount * sg;
    out.grams = Math.round(grams * 10) / 10;
    keys.forEach((k) => (out[k] = ((food.per_100g[k] || 0) * grams) / 100));
  } else if (food.per_serving) {
    let servings = amount;
    if (unit === "g" && food.serving_g) servings = amount / food.serving_g;
    if (unit === "oz" && food.serving_g) servings = (amount * OZ_G) / food.serving_g;
    if (food.serving_g) out.grams = Math.round(servings * food.serving_g * 10) / 10;
    keys.forEach((k) => (out[k] = (food.per_serving[k] || 0) * servings));
  }
  keys.forEach((k) => (out[k] = Math.round((out[k] || 0) * 10) / 10));
  return out;
}
function servingLabel(food) {
  const parts = [];
  if (food.serving_qty && food.serving_unit) parts.push(`${r1(food.serving_qty)} ${food.serving_unit}`);
  if (food.serving_g && food.serving_unit !== "g") parts.push(`${r0(food.serving_g)} g`);
  if (!parts.length) return food.per_100g ? "100 g" : "serving";
  return parts.join(" · ");
}

/* Last time's set of the same kind: nth warm-up ↔ nth warm-up, nth work set ↔ nth work set. */
function prevFor(last, sets, i) {
  const list = last?.sets;
  if (!list || !list.length) return null;
  const warm = (x) => x.type === "warmup";
  const isWarm = warm(sets[i]);
  const n = sets.slice(0, i).filter((x) => warm(x) === isWarm).length;
  return list.filter((x) => warm(x) === isWarm)[n] || null;
}
/** What to aim for in a set: last time's numbers, stepped up when last time felt easy (see
    progression() in model.py). Only working sets are stepped up; warm-ups stay as they were. */
function targetFor(last, sets, i) {
  const prev = prevFor(last, sets, i);
  const sug = last?.suggest;
  if (!prev || !sug?.targets?.length || sets[i].type !== "working") return prev;
  const n = sets.slice(0, i).filter((x) => x.type === "working").length;
  const t = sug.targets[Math.min(n, sug.targets.length - 1)];
  return { ...prev, weight: t.weight ?? prev.weight, reps: t.reps ?? prev.reps, suggested: true };
}
/** Workouts per week as bars, with the weekly goal as a dashed line. Shared look with the
    dashboard card (health-cards.js has a copy). data: workout/weeks result. */
function weeklyBarsHtml(data) {
  const weeks = data?.weeks || [];
  if (!weeks.length) return "";
  const target = data.target || 0;
  const top = Math.max(target, ...weeks.map((w) => w.count), 1);
  const max = Math.ceil(top * 1.2) || 1;
  const fmt = (iso) => new Date(iso + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const cols = weeks.map((w) => {
    const met = target && w.count >= target;
    const cls = `wbar ${met ? "met" : ""} ${w.current ? "cur" : ""}`;
    const tip = `${w.current ? "This week" : `Week of ${fmt(w.start)}`}: ${w.count} workout${w.count === 1 ? "" : "s"}`;
    return `<div class="wcol" title="${tip}"><span class="wval">${w.count}</span><div class="${cls}" style="height:${(w.count / max) * 100}%"></div>
      <span class="wlbl ${w.current ? "now" : ""}">${w.current ? "This wk" : fmt(w.start)}</span></div>`;
  }).join("");
  const line = target ? `<div class="wtarget" style="bottom:${(target / max) * 100}%"></div>` : "";
  // The goal is named in a small key above the bars, so it never covers a bar's number.
  const key = target ? `<div class="wkey"><i></i>Goal: ${Math.round(target * 10) / 10} a week</div>` : "";
  // With a goal set, the bars and line say it all. Without one, point to where it's set.
  const foot = target ? "" : `<div class="wfoot">Set a weekly goal in Profile → Body & goal to see a target line.</div>`;
  return `${key}<div class="wbars"><div class="wplot">${line}${cols}</div></div>${foot}`;
}

/* ---- Muscle map: frontend/muscles.svg, each muscle shaded by working sets this week.
   The graphic carries data-muscle="<tag>" on each muscle group; the colours come from CSS.
   health-cards.js has a copy of these two helpers. */
let musclesSvg;
const loadMusclesSvg = () => (musclesSvg ||= fetch("/health_assistant_static/muscles.svg")
  .then((r) => (r.ok ? r.text() : "")).catch(() => ""));
function muscleMapHtml(svg, data, { tap = false, sel = null } = {}) {
  if (!svg) return "";
  const by = Object.fromEntries((data?.muscles || []).map((m) => [m.id, m]));
  return svg.replace(/<\?xml[^>]*>/, "")
    .replace("<svg ", `<svg class="musclemap" role="img" aria-label="Muscles worked" `)
    .replace(/data-muscle="([a-z_]+)"([^>]*)>\s*(?:<title>[^<]*<\/title>)?/g, (_, id, rest) => {
      const m = by[id];
      const tip = m ? `${m.label}: ${m.sets} set${m.sets === 1 ? "" : "s"}` : id;
      return `data-muscle="${id}" data-level="${m?.level ?? 0}"${id === sel ? ' class="sel"' : ""}${tap ? ` data-action="muscleTap" data-m="${id}"` : ""}${rest}><title>${tip}</title>`;
    });
}
const MUSCLE_KEY = `<div class="mkey" aria-hidden="true"><span>1</span><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><span>10+ sets</span></div>`;

const prCount = (w) => new Set((w.prs || []).map((p) => p.exercise_id)).size;
function blankSet(type = "working", prev) {
  return { id: rid(), type, weight: prev?.weight ?? null, reps: prev?.reps ?? null, rpe: null,
    duration_s: prev?.duration_s ?? null, distance_m: prev?.distance_m ?? null, count: prev?.count ?? null, completed: false };
}

/* ================================================================== panel */
class HealthAssistantPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._s = {
      tab: ({ history: "workout" })[localStorage.getItem("ha-health-tab")] || localStorage.getItem("ha-health-tab") || "workout",
      profiles: [], profileId: null, overview: null, loading: true, error: null,
      historyMode: "templates", workouts: null, learn: null, lessons: null, lesson: null, workoutsTotal: 0, records: null,
      templates: null, exercises: [], active: null, last: {},
      day: localDate(), food: null, stats: null, vitals: {}, sheets: [],
    };
    this._saveTimer = null;
  }

  set hass(h) { const first = !this._hass; this._hass = h; if (first) this._boot(); }
  get hass() { return this._hass; }
  set narrow(n) { const changed = this._narrow !== n; this._narrow = n; if (changed && this._booted) this._renderShell(); }
  set panel(p) { this._panel = p; }

  connectedCallback() {
    this._tick = setInterval(() => this._onTick(), 1000);
    this._vv = () => this._syncViewport();
    window.visualViewport?.addEventListener("resize", this._vv);
    window.visualViewport?.addEventListener("scroll", this._vv);
    window.addEventListener("resize", this._vv);
    this._syncViewport();
    this._vis = () => { if (document.visibilityState === "hidden") this._flushWorkout(); else if (this._booted) this._refreshActive(); };
    document.addEventListener("visibilitychange", this._vis);
  }
  disconnectedCallback() {
    clearInterval(this._tick);
    document.removeEventListener("visibilitychange", this._vis);
    window.visualViewport?.removeEventListener("resize", this._vv);
    window.visualViewport?.removeEventListener("scroll", this._vv);
    window.removeEventListener("resize", this._vv);
    this._flushWorkout();
  }

  /* On phones the panel is pinned to the *visible* part of the screen. When the
   * iOS keyboard opens, the visible area shrinks, so the panel and any open sheet
   * shrink with it instead of being covered, and the tab bar hides until it closes. */
  _syncViewport() {
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    const top = vv ? vv.offsetTop : 0;
    const kb = Math.max(0, window.innerHeight - h - top);
    this.style.setProperty("--vvh", `${h}px`);
    this.style.setProperty("--vvtop", `${top}px`);
    this.shadowRoot.querySelector(".app")?.classList.toggle("kb", kb > 80);
  }

  /* ------------------------------------------------------------- data I/O */
  async ws(cmd, data = {}) {
    const msg = { type: `${DOMAIN}/${cmd}`, ...data };
    if (this._s.profileId && !["profiles", "users", "profile/link"].includes(cmd)) msg.profile_id = this._s.profileId;
    return this._hass.callWS(msg);
  }

  async _boot() {
    this._booted = true;
    this._renderShell();
    try {
      const profiles = await this.ws("profiles");
      this._s.profiles = profiles;
      if (!profiles.length) { this._s.loading = false; this._s.error = "noprofile"; return this._render(); }
      // Open on your own profile. An admin who switches to someone else's stays there only for
      // this browser tab (sessionStorage), so the next visit starts on their own again.
      let saved = null;
      try { saved = sessionStorage.getItem("ha-health-profile"); localStorage.removeItem("ha-health-profile"); } catch (_) { /* storage off */ }
      this._s.profileId = (profiles.find((p) => p.id === saved) || profiles.find((p) => p.mine) || profiles[0]).id;
      await this._loadAll();
    } catch (e) {
      this._s.error = e.message || String(e);
    }
    this._s.loading = false;
    this._render();
  }

  async _loadAll() {
    const [overview, exercises, templates, active, schema] = await Promise.all([
      this.ws("overview", { date: this._s.day }), this.ws("exercises/list"),
      this.ws("templates/list"), this.ws("workout/active"), this.ws("exercises/schema"),
    ]);
    Object.assign(this._s, { overview, exercises, templates, active, schema, food: overview.today });
    this._exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));
    this._units = new Units(overview.profile.units);
    if (active) await this._loadLast(active.exercises.map((e) => e.exercise_id));
    await this._loadTab();
  }

  async _loadTab() {
    const s = this._s;
    if (s.tab === "learn") [s.learn, s.lessons] = await Promise.all([this.ws("learn"), this.ws("lessons/list")]);
    if (s.tab === "workout" && !s.active) {
      s.program = await this.ws("program/next");
      if (s.historyMode === "workouts") {
        [s.weeks, s.muscles, s.musclesSvg] = await Promise.all([this.ws("workout/weeks", { weeks: 6 }), this.ws("workout/muscles"), loadMusclesSvg()]);
      }
      if (s.historyMode === "workouts" && !s.workouts) {
        const res = await this.ws("workout/list", { offset: 0, limit: 20 });
        s.workouts = res.items; s.workoutsTotal = res.total;
      }
      if (s.historyMode === "records" && !s.records) s.records = await this.ws("records");
    }
    if (s.tab === "nutrition") {
      [s.food, s.stats] = await Promise.all([this.ws("food/day", { date: s.day }), this.ws("food/stats")]);
    }
    if (s.tab === "profile") s.program = await this.ws("program/next");
    if (s.tab === "profile") {
      const [overview, weights] = await Promise.all([this.ws("overview", { date: localDate() }), this.ws("vitals/list", { vital_type: "weight", limit: 365 })]);
      s.overview = overview; s.vitals.weight = weights;
    }
  }

  async _reloadFood() {
    [this._s.food, this._s.stats] = await Promise.all([this.ws("food/day", { date: this._s.day }), this.ws("food/stats")]);
  }
  async _refreshOverview() { this._s.overview = await this.ws("overview", { date: localDate() }); }
  async _refreshActive() {
    try {
      const a = await this.ws("workout/active");
      if (!this._saveTimer && JSON.stringify(a) !== JSON.stringify(this._s.active)) {
        this._s.active = a;
        if (a) await this._loadLast(a.exercises.map((e) => e.exercise_id));
        if (this._s.tab === "workout") this._render(); else this._renderNav();
      }
    } catch (_) { /* offline: keep local state */ }
  }

  async _loadLast(ids) {
    const need = [...new Set(ids)].filter((id) => !(id in this._s.last));
    if (!need.length) return;
    Object.assign(this._s.last, await this.ws("exercises/last", { exercise_ids: need }));
  }

  _queueWorkoutSave() {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this._flushWorkout(), 600);
  }
  async _flushWorkout() {
    if (!this._saveTimer) return;
    clearTimeout(this._saveTimer); this._saveTimer = null;
    if (!this._s.active) return;
    try { await this.ws("workout/update", { workout: this._s.active }); } catch (e) { this._toast(e.message, true); }
    this._refreshNext();
  }

  /** Mid-rest edits (weights, reps, a set added or removed) change what's next. Keep the rest
      bar and the iPhone Live Activity in step, with the countdown left as it is. */
  _refreshNext() {
    const r = this._s.active?.rest;
    if (!r || r.ends_at <= now() || !this._s.active.exercises.length) return;
    const nx = this._nextSet(Math.min(r.from_ei ?? 0, this._s.active.exercises.length - 1));
    const label = nx?.label ?? null;
    if (label !== (r.next ?? null)) this._setRest({ ...r, next: label, exercise_id: nx?.exercise_id ?? r.exercise_id }, true);
  }

  /* ------------------------------------------------------------- shell */
  _renderShell() {
    const root = this.shadowRoot;
    root.innerHTML = `<style>${STYLES}</style>
      <div class="app ${this._narrow ? "narrow" : "wide"}">
        <header class="top">
          <div class="title">${icon("mdi:food-apple", "brand")}<span>Health</span></div>
          <div class="spacer"></div>
          <div id="profilepick"></div>
          <nav class="topnav" id="topnav"></nav>
        </header>
        <main id="content"></main>
        <div id="rest"></div>
        <nav class="bottomnav" id="bottomnav"></nav>
        <div id="sheet"></div>
        <div id="toast"></div>
      </div>`;
    if (!this._wired) {
      root.addEventListener("click", (e) => this._onClick(e));
      root.addEventListener("input", (e) => this._onInput(e));
      root.addEventListener("change", (e) => this._onChange(e));
      root.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.enter) { e.preventDefault(); this._act(e.target.dataset.enter, e.target, e); } });
      root.addEventListener("focusin", (e) => {
        // Grab the field now: the browser clears e.target once the event has finished.
        const field = e.target;
        // Set boxes and the food amount: empty the box on tap so a new number doesn't need
        // deleting first. The old number stays as a hint and comes back if nothing is typed.
        if (field?.matches?.("input.cell[data-set], input.amount[data-input=portionAmount]") && field.value !== "" && field.dataset.stash === undefined) {
          field.dataset.stash = field.value; field.dataset.ph = field.placeholder;
          field.placeholder = field.value; field.value = "";
        }
        if (!this._narrow || !field?.matches?.("input,textarea")) return;
        setTimeout(() => {
          this._syncViewport();
          if (field.isConnected) field.scrollIntoView({ block: "center", behavior: "smooth" });
        }, 350);
      });
      root.addEventListener("focusout", (e) => {
        const field = e.target;
        if (field?.dataset?.stash !== undefined) {
          const keep = field.value === "";
          if (keep) field.value = field.dataset.stash;
          field.placeholder = field.dataset.ph || "";
          delete field.dataset.stash; delete field.dataset.ph;
          // Typed then erased: put the old number back too, without filling it down again.
          if (keep) { field.dataset.restore = "1"; field.dispatchEvent(new Event("input", { bubbles: true, composed: true })); }
        }
        // Times typed as digits ("130") read back as a clock ("1:30") once you leave the box.
        if (field?.matches?.('input.cell[data-set="time"]') && field.value !== "") {
          const t = parseTime(field.value);
          if (t != null) field.value = fmtDur(t);
        }
        setTimeout(() => this._syncViewport(), 100);
      });
      root.addEventListener("pointerdown", () => this._unlockAudio());
      root.addEventListener("touchstart", (e) => this._dragStart(e), { passive: true });
      root.addEventListener("touchmove", (e) => this._dragMove(e), { passive: false });
      root.addEventListener("touchend", () => this._dragEnd());
      this._wired = true;
    }
    this._syncViewport();
    this._render();
  }

  _linkedName() {
    const p = this._s.profiles.find((x) => x.id === this._s.profileId);
    if (!p?.user_id) return "Not linked";
    return this._hass?.user?.id === p.user_id ? `${p.user_name || "You"} (you)` : p.user_name || "Linked";
  }

  _profileSelect() {
    return this._s.profiles.length > 1
      ? `<select class="profilesel" data-change="profile" aria-label="Profile">${this._s.profiles.map((p) => `<option value="${p.id}" ${p.id === this._s.profileId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>` : "";
  }

  _renderNav() {
    const root = this.shadowRoot;
    const s = this._s;
    const btn = (t, bottom = false) => {
      const on = s.tab === t.id;
      const isW = t.id === "workout";
      // While a workout is running, the centre button shows the rest countdown when resting
      // (and nothing ticking otherwise) — the workout clock lives in the workout header.
      const rest = s.active?.rest;
      const label = isW && s.active ? (rest ? `Rest <span data-restnav>${fmtDur(Math.max(0, rest.ends_at - now()))}</span>` : "Workout") : t.label;
      return `<button class="navbtn ${on ? "on" : ""} ${isW ? "center" : ""}" data-action="tab" data-tab="${t.id}">
        <span class="navicon">${icon(isW && s.active ? "mdi:dumbbell" : t.icon)}</span><span class="navlabel">${label}</span></button>`;
    };
    const [learn, work, nut, prof] = TABS;
    root.getElementById("bottomnav").innerHTML =
      `<button class="navbtn" data-action="menu" aria-label="Home Assistant menu"><span class="navicon">${icon("mdi:menu")}</span><span class="navlabel">Menu</span></button>` +
      btn(learn) + btn(work, true) + btn(nut) + btn(prof);
    // Desktop header: right-aligned, with Workout furthest right.
    root.getElementById("topnav").innerHTML = btn(learn) + btn(nut) + btn(prof) + btn(work);
    root.getElementById("profilepick").innerHTML = this._profileSelect();
  }

  _render() {
    const root = this.shadowRoot;
    const content = root.getElementById("content");
    if (!content) return;
    this._renderNav();
    const scroll = content.scrollTop;
    const wide = !this._narrow && this._s.tab === "nutrition";
    content.innerHTML = `<div class="wrap ${wide ? "widewrap" : ""}">${this._view()}</div>`;
    content.scrollTop = scroll;
    this._hydrateCharts(content);
    this._wireCarousels(content);
    this._renderSheet();
    this._renderRest();
  }

  /** Draw chart placeholders at their real width, and again whenever they resize. */
  _hydrateCharts(root) {
    if (!root) return;
    this._chartRO ||= new ResizeObserver((entries) => entries.forEach((en) => this._drawChart(en.target)));
    this._chartEls ||= new Set();
    for (const el of [...this._chartEls]) if (!el.isConnected) { this._chartRO.unobserve(el); this._chartEls.delete(el); }
    root.querySelectorAll(".chartbox[data-chart]").forEach((el) => {
      const spec = CHART_SPECS.get(el.dataset.chart);
      if (!spec) return;
      CHART_SPECS.delete(el.dataset.chart);
      el._spec = spec; el.removeAttribute("data-chart");
      this._chartEls.add(el); this._chartRO.observe(el);
      this._drawChart(el);
    });
  }
  _drawChart(el) {
    const w = Math.floor(el.clientWidth);
    if (!el._spec || !w || w === el._w) return;
    el._w = w; el.innerHTML = svgLineChart(el._spec, w);
  }

  _head(title, right = "") {
    // Large iOS-style title; only shown on phones (desktop has the header bar).
    return `<div class="pagehead"><h1>${esc(title)}</h1><div class="row">${right}</div></div>`;
  }

  _view() {
    const s = this._s;
    if (s.loading) return `<div class="empty">Loading…</div>`;
    if (s.error === "noprofile") return this._hass?.user?.is_admin
      ? `<div class="card empty"><h2>No profile yet</h2><p>Add the <b>Health Assistant</b> integration in Settings → Devices & services to create a profile, and link it to your Home Assistant user.</p></div>`
      : `<div class="card empty"><h2>No profile for you yet</h2><p>Ask a Home Assistant admin to add a Health Assistant profile and link it to your user (<b>${esc(this._hass?.user?.name || "you")}</b>).</p></div>`;
    if (s.error) return `<div class="card empty"><h2>Something went wrong</h2><p>${esc(s.error)}</p></div>`;
    switch (s.tab) {
      case "learn": return this._viewLearn();
      case "workout": return this._viewWorkout();
      case "nutrition": return this._viewNutrition();
      case "profile": return this._viewProfile();
    }
    return "";
  }

  /* ============================================================ HISTORY */
  _viewHistory() {
    const s = this._s;
    const head = s.workoutsTotal || s.weeks?.total ? this._workoutCarousel() : "";
    if (!s.workouts) return head + `<div class="empty">Loading…</div>`;
    if (!s.workouts.length) return head + `<div class="card empty">${icon("mdi:dumbbell", "bigicon")}<h2>No workouts yet</h2><p>Finished workouts show up here.</p></div>`;
    let month = "";
    const items = s.workouts.map((w) => {
      const m = fmtDate(w.started_at, { month: "long", year: "numeric" });
      const mh = m !== month ? `<h3 class="month">${m}</h3>` : "";
      month = m;
      const sm = w.summary || {};
      const lines = w.exercises.slice(0, 4).map((e) => `<div class="exline"><span>${e.sets.length} × ${esc(this._exName(e.exercise_id))}</span><span class="muted">${this._bestSetText(e)}</span></div>`).join("");
      const more = w.exercises.length > 4 ? `<div class="muted small">+${w.exercises.length - 4} more</div>` : "";
      const pc = prCount(w);
      return `${mh}<button class="card workout" data-action="openWorkout" data-id="${w.id}">
        <div class="row between"><b>${esc(w.name)}</b><span class="row">${w.apple_health_saved ? `<span class="badge health" title="Saved to Apple Health">${icon("mdi:heart")} Health</span>` : ""}${pc ? `<span class="badge gold">${icon("mdi:trophy")} ${pc} PR${pc > 1 ? "s" : ""}</span>` : ""}</span></div>
        <div class="muted small">${fmtDate(w.started_at)} · ${fmtTime(w.started_at)}</div>
        <div class="stats">
          <span>${icon("mdi:timer-outline")} ${fmtDur(sm.duration_s)}</span>
          <span>${icon("mdi:weight")} ${r0(this._units.wOut(sm.volume_kg, 0))} ${this._units.w}</span>
          <span>${icon("mdi:format-list-numbered")} ${sm.sets} sets</span>
          ${sm.kcal_active != null ? `<span>${icon("mdi:fire")} ${r0(sm.kcal_active)} kcal</span>` : ""}
        </div>${lines}${more}</button>`;
    }).join("");
    const loadMore = s.workouts.length < s.workoutsTotal ? `<button class="btn ghost full" data-action="moreWorkouts">Load more</button>` : "";
    return head + items + loadMore;
  }

  /** Swipeable card: all-time total, then workouts per week against your goal. */
  _workoutCarousel() {
    const s = this._s, wk = s.weeks || {};
    const total = wk.total ?? s.workoutsTotal ?? 0;
    const slides = [
      `<section class="cslide totalslide" aria-label="Total workouts">${icon("mdi:trophy-outline")}
        <div class="totalbig">${r0(total)}</div><div class="muted">workout${total === 1 ? "" : "s"} all time</div></section>`,
      `<section class="cslide weekslide" aria-label="Workouts per week"><h3>Workouts per week</h3>${weeklyBarsHtml(wk)}</section>`,
    ];
    if (s.musclesSvg && s.muscles) {
      const m = s.muscles.muscles.find((x) => x.id === s.muscleSel);
      const line = m ? `<b>${esc(m.label)}</b> · ${m.sets} set${m.sets === 1 ? "" : "s"}${m.exercises.length ? `: ${esc(m.exercises.map((e) => e.name).join(", "))}` : ""}` : "";
      slides.push(`<section class="cslide muscleslide" aria-label="Muscles worked this week"><div class="row between"><h3>Muscles this week</h3>${MUSCLE_KEY}</div>
        ${muscleMapHtml(s.musclesSvg, s.muscles, { tap: true, sel: s.muscleSel })}<div class="mapsel small">${line}</div></section>`);
    }
    const idx = s.carouselIdx || 0;
    return `<div class="card carousel" data-carousel>
      <div class="ctrack">${slides.join("")}</div>
      <div class="cdots">${slides.map((_, i) => `<button class="${i === idx ? "on" : ""}" data-action="carouselGo" data-i="${i}" aria-label="Show card ${i + 1} of ${slides.length}"></button>`).join("")}</div></div>`;
  }

  /** Keep the carousel on the same card across redraws, and keep its dots in step. */
  _wireCarousels(root) {
    root?.querySelectorAll("[data-carousel] .ctrack").forEach((track) => {
      const dots = track.parentElement.querySelectorAll(".cdots button");
      track.scrollLeft = (this._s.carouselIdx || 0) * track.clientWidth;
      track.addEventListener("scroll", () => {
        const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        if (i === this._s.carouselIdx) return;
        this._s.carouselIdx = i;
        dots.forEach((d, j) => d.classList.toggle("on", j === i));
      }, { passive: true });
    });
  }

  _bestSetText(ex) {
    const info = this._exMap[ex.exercise_id];
    const kind = info?.kind;
    const counted = ex.sets.filter((x) => x.type !== "warmup");
    if (!counted.length) return "";
    if (kind === "duration") return fmtDur(Math.max(...counted.map((x) => x.duration_s || 0)));
    if (isCardio(kind)) {
      const ms = this._units.measure(info);
      const val = (x) => (ms.type === "distance" ? x.distance_m : ms.type === "count" ? x.count : x.duration_s) || 0;
      return this._cardioText(info, counted.reduce((a, b) => (val(b) > val(a) ? b : a)));
    }
    if (kind === "assisted_reps") return this._setText(ex.exercise_id, counted.reduce((a, b) => ((b.weight ?? 0) < (a.weight ?? 0) ? b : a)));
    const score = (x) => (x.weight || 0) * (1 + (x.reps || 0) / 30);
    const best = counted.reduce((a, b) => (score(b) > score(a) ? b : a));
    return best.weight ? `${r1(this._units.wOut(best.weight))} ${this._units.w} × ${best.reps ?? "–"}` : `${best.reps ?? "–"} reps`;
  }

  _viewRecords() {
    const recs = this._s.records;
    if (!recs) return `<div class="empty">Loading…</div>`;
    if (!recs.length) return `<div class="card empty">${icon("mdi:trophy", "bigicon")}<h2>No records yet</h2><p>Complete a workout to start setting records.</p></div>`;
    return `<div class="searchbox">${icon("mdi:magnify")}<input type="search" placeholder="Search records" value="${esc(this._s.recQuery || "")}" data-input="recSearch" autocomplete="off"></div>
      <div id="reclist">${this._recordList()}</div>`;
  }

  /** Records grouped by what they track, each group sorted by its headline number:
      heaviest weight, most reps, least assistance, longest time, or farthest / most. */
  _recordList() {
    const u = this._units;
    const words = (this._s.recQuery || "").toLowerCase().split(/\s+/).filter(Boolean);
    const recs = this._s.records.filter((r) => words.every((w) => `${r.exercise.name} ${r.exercise.muscle || ""}`.toLowerCase().includes(w)));
    if (!recs.length) return `<p class="muted center">No matches.</p>`;
    const v = (x) => x?.value ?? 0;
    const groupOf = (k) => (k === "bodyweight_reps" ? "bw" : k === "assisted_reps" ? "assist" : k === "duration" ? "time" : isCardio(k) ? "cardio" : "weight");
    const GROUPS = [
      ["weight", "Weights", (r) => -v(r.max_weight)],
      ["bw", "Bodyweight", (r) => -v(r.max_reps)],
      ["assist", "Assisted", (r) => (r.min_assist ? r.min_assist.value : Infinity)],
      ["time", "Timed", (r) => -v(r.max_duration_s)],
      ["cardio", "Cardio", (r) => -(v(r.max_distance_m) || v(r.max_count) || v(r.max_duration_s))],
    ];
    const present = GROUPS.filter(([g]) => recs.some((r) => groupOf(r.exercise.kind) === g));
    return present.map(([g, label, key]) => {
      const list = recs.filter((r) => groupOf(r.exercise.kind) === g).sort((a, b) => key(a) - key(b) || a.exercise.name.localeCompare(b.exercise.name));
      return `${present.length > 1 ? `<h3 class="section">${label}</h3>` : ""}${list.map((r) => this._recordCard(r, u)).join("")}`;
    }).join("");
  }

  _recordCard(r, u) {
    {
      const kind = r.exercise.kind;
      const ms = u.measure(r.exercise);
      let cells;
      if (kind === "duration") cells = [["Longest", fmtDur(r.max_duration_s?.value)]];
      else if (isCardio(kind)) cells = [
        ...(ms.type === "distance" ? [["Farthest", r.max_distance_m ? `${fmtNum(ms.out(r.max_distance_m.value))} ${ms.unit}` : "–"]]
          : ms.type === "count" ? [[`Most ${ms.unit}`, fmtNum(r.max_count?.value)]] : []),
        ["Longest", fmtDur(r.max_duration_s?.value)]];
      else if (kind === "assisted_reps") cells = [
        ["Least help", r.min_assist ? (r.min_assist.value ? `−${r1(u.wOut(r.min_assist.value))} ${u.w}` : "None") : "–"],
        ["Most reps", r.max_reps?.value ?? "–"],
        ["Est. 1RM", r.max_e1rm ? `${r1(u.wOut(r.max_e1rm.value))} ${u.w}` : "–"]];
      else if (kind === "bodyweight_reps") cells = [["Most reps", r.max_reps?.value ?? "–"], ["Heaviest", r.max_weight ? `${r1(u.wOut(r.max_weight.value))} ${u.w}` : "–"]];
      else cells = [
        ["Heaviest", r.max_weight ? `${r1(u.wOut(r.max_weight.value))} ${u.w}` : "–"],
        ["Est. 1RM", r.max_e1rm ? `${r1(u.wOut(r.max_e1rm.value))} ${u.w}` : "–"],
        ["Best set", r.max_volume_set ? `${r1(u.wOut(r.max_volume_set.weight))} × ${r.max_volume_set.reps}` : "–"],
      ];
      return `<button class="card record" data-action="openExercise" data-id="${r.exercise.id}">
        <div class="row between"><b>${esc(r.exercise.name)}</b><span class="muted small">${esc(r.exercise.muscle || "")}</span></div>
        <div class="recgrid">${cells.map(([k, v]) => `<div><div class="muted small">${k}</div><div class="recval">${v}</div></div>`).join("")}</div></button>`;
    }
  }

  _sheetWorkout(w) {
    const u = this._units;
    const sm = w.summary || {};
    const byEx = {};
    (w.prs || []).forEach((p) => (byEx[p.exercise_id] = [...(byEx[p.exercise_id] || []), PR_LABELS[p.kind] || p.kind]));
    const prs = Object.entries(byEx).map(([id, kinds]) => `<div class="pr">${icon("mdi:trophy")} <b>${esc(this._exName(id))}</b>: ${kinds.join(", ")}</div>`).join("");
    const exs = w.exercises.map((e) => {
      let n = 0;
      const rows = e.sets.map((x) => {
        if (numbered(x.type)) n++;
        return `<tr><td>${this._setBadge(x.type, n)}</td><td>${this._setText(e.exercise_id, x)}</td><td class="muted right">${x.rpe ? `Effort ${x.rpe}` : ""}</td></tr>`;
      }).join("");
      return `<div class="detailex"><b>${esc(this._exName(e.exercise_id))}</b>${e.notes ? `<div class="muted small exnote-view">${esc(e.notes)}</div>` : ""}<table class="settable">${rows}</table></div>`;
    }).join("");
    return `<h2>${esc(w.name)}</h2>
      <div class="muted">${fmtDate(w.started_at, { weekday: "long", month: "long", day: "numeric", year: "numeric" })} · ${fmtTime(w.started_at)}</div>
      <div class="stats big"><span>${icon("mdi:timer-outline")} ${fmtDur(sm.duration_s)}</span><span>${icon("mdi:weight")} ${r0(u.wOut(sm.volume_kg, 0))} ${u.w}</span><span>${icon("mdi:format-list-numbered")} ${sm.sets} sets</span></div>
      ${sm.kcal_active != null ? `<div class="kcalbox">
        <div><div class="big">${r0(sm.kcal_active)}</div><div class="muted xsmall">active kcal</div></div>
        <div><div class="big">${r0(sm.kcal_total)}</div><div class="muted xsmall">total kcal</div></div>
        <div class="muted xsmall kcalsplit">${r0(sm.active_min)} min lifting · ${r0(sm.rest_min)} min rest & moving${sm.idle_min >= 1 ? ` · ${r0(sm.idle_min)} min idle` : ""}${sm.timed === false ? "<br>Estimated from your planned rest times (older workout)" : ""}</div>
      </div>` : ""}
      ${prs ? `<div class="prs">${prs}</div>` : ""}
      ${w.notes ? `<p>${esc(w.notes)}</p>` : ""}
      ${exs}
      <div class="actions">
        <button class="btn" data-action="templateFromWorkout" data-id="${w.id}">${icon("mdi:content-save-outline")} Save as template</button>
        <button class="btn danger" data-action="deleteWorkout" data-id="${w.id}">${icon("mdi:delete-outline")} Delete</button>
      </div>`;
  }

  _setText(exId, x) {
    const ex = this._exMap[exId];
    const kind = ex?.kind;
    const u = this._units;
    if (kind === "duration") return fmtDur(x.duration_s);
    if (isCardio(kind)) return this._cardioText(ex, x);
    if (kind === "bodyweight_reps") return `${x.weight ? `+${r1(u.wOut(x.weight))} ${u.w} × ` : ""}${x.reps ?? "–"} reps`;
    if (kind === "assisted_reps") return `${x.weight ? `−${r1(u.wOut(x.weight))} ${u.w}` : "No help"} × ${x.reps ?? "–"}`;
    return `${r1(u.wOut(x.weight))} ${u.w} × ${x.reps ?? "–"}`;
  }

  /** "2,000 m · 7:45", "80 floors · 15:00" or just the time. */
  _cardioText(ex, x) {
    const ms = this._units.measure(ex);
    const v = ms.type === "distance" ? ms.out(x.distance_m) : ms.type === "count" ? x.count : null;
    return [v != null ? `${fmtNum(v)} ${ms.unit}` : "", x.duration_s ? fmtDur(x.duration_s) : ""].filter(Boolean).join(" · ") || "–";
  }

  _prevText(ex, x) {
    const u = this._units;
    const kind = ex?.kind;
    if (!x) return "–";
    if (kind === "duration") return fmtDur(x.duration_s);
    if (isCardio(kind)) return this._cardioText(ex, x);
    if (kind === "bodyweight_reps") return `${x.weight ? `+${r1(u.wOut(x.weight))} × ` : ""}${x.reps ?? "–"}`;
    if (kind === "assisted_reps") return `${x.weight ? `−${r1(u.wOut(x.weight))}` : "0"} × ${x.reps ?? "–"}`;
    if (x.weight == null && x.reps == null) return "–";
    return `${r1(u.wOut(x.weight))} × ${x.reps ?? "–"}`;
  }

  _setBadge(type, n) {
    const t = SET_TYPES[type] || SET_TYPES.working;
    return `<span class="setbadge ${t.cls}">${t.short || n}</span>`;
  }

  async _sheetExerciseHtml(id) {
    const ex = this._exMap[id] || { name: id };
    const hist = await this.ws("exercises/history", { exercise_id: id });
    const pts = hist.filter((h) => h.best_e1rm).map((h) => ({ x: new Date(h.date).getTime(), y: this._units.wOut(h.best_e1rm) })).reverse();
    const rows = hist.slice(0, 15).map((h) => `<div class="histrow"><div class="muted small">${fmtDate(h.date)}</div><div>${h.sets.filter((x) => x.type !== "warmup").map((x) => this._setText(id, x)).join(", ")}</div></div>`).join("");
    const muscles = (ex.muscles || []).map((m) => this._muscleName(m)).join(", ") || ex.muscle || "";
    const ms = isCardio(ex.kind) ? this._units.measure(ex) : null;
    const edit = ex.custom ? `<button class="btn soft sm" data-action="editExercise" data-id="${esc(id)}">${icon("mdi:pencil")} Edit</button>`
      : ms ? `<button class="btn soft sm" data-action="exerciseUnit" data-id="${esc(id)}">${icon("mdi:ruler")} ${esc(this._measureLabel(ex.measure))}</button>` : "";
    return `<h2>${esc(ex.name)}</h2><div class="muted">${esc(muscles)}${ex.equipment ? ` · ${esc(ex.equipment)}` : ""}</div>
      ${edit ? `<div class="exactions">${edit}</div>` : ""}

      ${ex.demo_url ? `<img class="demo" src="${esc(ex.demo_url)}" alt="${esc(ex.name)} demonstration" loading="lazy">` : ""}
      ${ex.instructions?.length ? `<h3>How to</h3><ol class="steps">${ex.instructions.map((i) => `<li>${esc(i)}</li>`).join("")}</ol>` : ""}
      ${ex.tips?.length ? `<h3>Tips</h3><ul class="steps">${ex.tips.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
      ${pts.length > 1 ? `<h3>Estimated 1RM</h3>${lineChart(pts.map((q) => ({ ...q, tip: `${fmtDate(new Date(q.x).toISOString())}: ${r1(q.y)} ${this._units.w}` })), { height: 150, best: true, fmt: (v) => `${r1(v)} ${this._units.w}` })}` : ""}
      <h3>History</h3>${rows || `<p class="muted">No sets logged yet.</p>`}`;
  }

  /* ============================================================== LEARN */
  _viewLearn() {
    const s = this._s;
    if (s.lesson) return this._viewLesson();
    const L = s.learn;
    const head = this._head("Learn");
    if (!L) return head + `<div class="empty">Loading…</div>`;
    const lvl = (r) => (r.level ? `${r.level.toLowerCase()} training` : "your training level");
    const text = (r) => r.kind === "fiber_low"
      ? `Over the past week you've averaged ${r1(r.avg)} g of fiber a day, below the USDA's ${r0(r.goal)} g.`
      : r.kind === "carbs_low"
        ? `Over the past 7 days, you've averaged ${r0(r.avg)} g of carbs a day, well below your target of ${r0(r.goal)} g. Carbs are your body's main fuel; for ${lvl(r)} the recommended range is ${r0(r.low)}–${r0(r.high)} g.`
      : r.kind === "carbs_high"
        ? `Over the past 7 days, you've averaged ${r0(r.avg)} g of carbs a day, above your target of ${r0(r.goal)} g and the ${r0(r.low)}–${r0(r.high)} g range for ${lvl(r)}.`
      : r.kind === "fat_low"
        ? `Over the past 7 days, fat made up ${r.pct}% of your calories (${r0(r.avg)} g a day), below the recommended ${r.pct_low}–${r.pct_high}%. Fat helps your body make hormones and absorb vitamins A, D, E and K.`
      : r.kind === "fat_high"
        ? `Over the past 7 days, fat made up ${r.pct}% of your calories (${r0(r.avg)} g a day), above the recommended ${r.pct_low}–${r.pct_high}%.`
      : r.kind === "kcal_high"
        ? `Over the past 7 days, you've averaged ${r0(r.avg)} calories, above your maintenance amount of ${r0(r.maintenance)}.`
        : `Over the past 7 days, you've averaged ${r0(r.avg)} calories, more than 750 below your maintenance amount of ${r0(r.maintenance)}.`;
    let diet;
    if (L.days_logged < L.min_days) {
      diet = `<p class="muted">Log food on at least ${L.min_days} of the last 7 days to get recommendations. You've logged ${L.days_logged} so far.</p>`;
    } else if (!L.recommendations.length) {
      diet = `<div class="learnrow ok">${icon("mdi:check-circle-outline")}<div><b>Looking good.</b><div class="muted small">Your calories and macros this week are looking good!</div></div></div>`;
    } else {
      diet = L.recommendations.map((r) => `<div class="learnrow ${r.kind}">${icon(r.icon)}<div><b>${esc(r.title)}</b><div class="muted small">${esc(text(r))}</div></div></div>`).join("");
    }
    const c = L.cut_back;
    const cut = c ? `<div class="card"><h3>${icon("mdi:food-off-outline")} Calories to Review:</h3>
        <div class="learnrow"><div><b>${esc(c.name)}</b>${c.brand ? ` <span class="muted small">${esc(c.brand)}</span>` : ""}
        <div class="muted small">Your highest-calorie regular this week: logged ${c.count} times at about ${r0(c.kcal_each)} kcal each (${r0(c.kcal_week)} kcal${c.share != null ? `, ${c.share}% of what you ate` : ""}).</div></div></div></div>` : "";
    return head + `<div class="card"><h3>${icon("mdi:food-apple-outline")} Dietary recommendations</h3>${diet}
      </div>${this._observedHtml(L.observed)}${cut}${this._lessonsHtml()}`;
  }

  /** Maintenance calories worked out from a month of food logs and weigh-ins. */
  _observedHtml(o) {
    if (!o) return "";
    const metric = o.units === "metric";
    const amt = metric ? Math.abs(o.change_kg) : Math.abs(o.change_lb);
    const unit = metric ? (amt === 1 ? "kilogram" : "kilograms") : (amt === 1 ? "pound" : "pounds");
    const moved = o.direction === "steady"
      ? `your weight trend held steady (${r1(amt)} ${unit} ${o.change_lb >= 0 ? "up" : "down"})`
      : `your weight trend went ${o.direction === "gain" ? "up" : "down"} ${r1(amt)} ${unit}`;
    const m = o.maintenance, kc = (n) => `${r0(n)} calories`;
    const notes = {
      "lose:loss": ["On track", "You're losing at a steady pace. Keep eating around your current average and it should continue."],
      "lose:gain": ["Check-in", `Your goal is to lose weight, but the scale went up a little. Eating closer to ${kc(m - 500)} a day would put you on pace for about 1 lb a week. If you've recently started lifting, some of this may be muscle or water rather than fat.`],
      "lose:steady": ["Check-in", `Your weight has held about steady. To start losing, aim a little under your maintenance: about ${kc(m - 500)} a day for roughly 1 lb a week.`],
      "gain:gain": ["On track", "You're gaining toward your goal. If you're lifting, some of this gain is likely muscle, which takes fewer calories per pound to build than fat. That means your true maintenance may be a little higher than this estimate."],
      "gain:loss": ["Check-in", `You're aiming to gain, but your weight went down. Eating a few hundred calories above ${kc(m)} a day should get the scale moving the right way.`],
      "gain:steady": ["Check-in", `Your weight has held about steady. To start gaining, aim a little above your maintenance, around ${kc(m + 250)} to ${kc(m + 500)} a day.`],
      "maintain:steady": ["On track", "Right where you want to be: you're holding steady."],
      "maintain:gain": ["Check-in", `Your weight crept up a little. Eating closer to ${kc(m)} a day should keep it steady.`],
      "maintain:loss": ["Check-in", `Your weight dipped a little. Eating closer to ${kc(m)} a day should keep it steady.`],
    };
    const [chip, note] = notes[`${o.goal}:${o.direction}`] || notes[`maintain:${o.direction}`];
    // When the profile's formula disagrees, list the usual reasons instead of picking one.
    const lo = o.maintenance_low ?? m, hi = o.maintenance_high ?? m, f = o.formula_maintenance;
    let formula = "";
    if (f && (f < lo - 100 || f > hi + 100)) {
      formula = hi < f
        ? ` Your profile's calculation says ${kc(f)}. The gap could mean your body burns less than the formula expects, some portions were logged bigger than you ate them, or you're holding extra water (a new training block, more salt or more carbs can do that).`
        : ` Your profile's calculation says ${kc(f)}. The gap could mean your body burns more than the formula expects, some food didn't get logged, or part of the loss was water rather than fat.`;
      formula += " Treat both numbers as estimates.";
    }
    const range = lo === hi ? `about ${r0(lo)} calories a day` : `about ${r0(lo)}–${r0(hi)} calories a day`;
    const pct = Math.round((o.fat_share_low ?? 0.75) * 100);
    return `<div class="card observed ${o.tone}"><div class="row between"><h3>${icon("mdi:scale-bathroom")} Maintenance Calories</h3><span class="pill ${o.tone}">${chip}</span></div>
      <p>Based on your weight trend and food logs over the past ${o.days} days, your maintenance is probably <b>${range}</b>. You ate an average of ${r0(o.avg_kcal)} calories a day, and ${moved}.</p>
      <p class="muted small">${esc(note)}${esc(formula)}</p>
      <div class="muted xsmall">From a trend line through ${o.weigh_ins} weigh-ins over ${o.weigh_in_days} days. The range assumes ${pct}–100% of the change was fat, at 3,600 calories per lb.</div></div>`;
  }

  _lessonsHtml() {
    const list = this._s.lessons;
    if (!list?.length) return "";
    return `<div class="row between section"><h3>Lessons</h3></div>
      <div class="lessons">${list.map((l) => `<button class="card lesson" data-action="openLesson" data-slug="${esc(l.slug)}">
        <div class="lmain"><b>${esc(l.title)}</b>${l.summary ? `<div class="muted small">${esc(l.summary)}</div>` : ""}<div class="muted xsmall">${l.minutes} min read</div></div>
        ${icon("mdi:chevron-right", "muted")}</button>`).join("")}</div>`;
  }

  _viewLesson() {
    const l = this._s.lesson;
    const back = `<button class="btn ghost backlink" data-action="closeLesson">${icon("mdi:chevron-left")} Learn</button>`;
    if (l.loading) return back + `<div class="empty">Loading…</div>`;
    // A lesson that starts with its own "# Title" uses that instead of the file-name title.
    const own = /^\s*#\s+/.test(l.markdown);
    return back + `<article class="card article">${own ? "" : `<h1>${esc(l.title)}</h1>`}${mdToHtml(l.markdown, l.base_url)}</article>`;
  }

  /* ============================================================ WORKOUT */
  _viewWorkout() {
    const s = this._s;
    if (s.active) return this._viewActive();
    const nextId = s.program?.next?.id;
    const tpls = (s.templates || []).map((t) => `<div class="card tpl">
        <div class="tplinfo"><span class="tplname"><b>${esc(t.name)}</b>${t.program ? `<span class="pill">${esc(t.program)}</span>` : ""}${t.id === nextId ? `<span class="pill positive">Up next</span>` : ""}</span>
          <div class="muted small">${t.exercises.map((e) => `${e.sets.length} × ${esc(this._exName(e.exercise_id))}`).join(" · ") || "No exercises"}</div></div>
        <div class="tplacts"><button class="btn soft sm tint" data-action="startWorkout" data-template="${t.id}">${icon("mdi:play")} Start</button>
          <button class="iconbtn sm" data-action="tplMenu" data-id="${t.id}" aria-label="More for ${esc(t.name)}">${icon("mdi:dots-horizontal")}</button></div></div>`).join("");
    const mode = s.historyMode;
    const seg = `<div class="seg">${[["templates", "Templates"], ["workouts", "Workouts"], ["records", "Records"]]
      .map(([m, l]) => `<button class="${mode === m ? "on" : ""}" data-action="historyMode" data-mode="${m}">${l}</button>`).join("")}</div>`;
    const body = mode === "workouts" ? this._viewHistory() : mode === "records" ? this._viewRecords()
      : `<div class="row between section"><h3>Templates</h3><button class="btn ghost" data-action="newTemplate">${icon("mdi:plus")} New template</button></div>
      ${tpls || `<div class="card empty small"><p>Save a workout as a template, or create one to start faster next time.</p></div>`}`;
    return this._head("Workout") + `<div class="card hero">
        ${icon("mdi:dumbbell", "bigicon")}
        <h2>Ready to train?</h2>
        ${s.program?.next ? `
        <button class="btn primary big full" data-action="startWorkout" data-template="${esc(s.program.next.id)}">${icon("mdi:play")} Start ${esc(s.program.next.name)}</button>
        <button class="linklike small" data-action="startWorkout">Start an empty workout instead</button>`
        : `<button class="btn primary big full" data-action="startWorkout">${icon("mdi:plus")} Start empty workout</button>`}
      </div>${this._reviewBanner()}${seg}${body}`;
  }

  /** After the 1.4.5 update: custom exercises whose muscles couldn't be worked out. */
  _reviewBanner() {
    const todo = (this._s.exercises || []).filter((e) => e.custom && e.needs_review);
    if (!todo.length) return "";
    const merge = todo.filter((e) => e.orphaned).length;
    const title = merge === todo.length ? `${merge} exercise${merge === 1 ? "" : "s"} to merge` : `${todo.length} exercise${todo.length === 1 ? "" : "s"} to set up`;
    return `<button class="card notice-card" data-action="myExercises">${icon(merge ? "mdi:call-merge" : "mdi:tag-multiple-outline")}
      <span><b>${title}</b></span>${icon("mdi:chevron-right", "muted")}</button>`;
  }

  _muscleName(id) { return this._s.schema?.muscles?.find((m) => m.id === id)?.label || id.replace(/_/g, " "); }
  _measureLabel(id) { return this._s.schema?.measures?.find((m) => m.id === (id || "auto"))?.label || id || ""; }

  /* ===================================================== EXERCISE EDITOR */
  /** Settings → Exercises: your own exercises, the ones still missing muscles first. */
  _sheetMyExercises() {
    const use = this._s.exUsage || {};
    const list = (this._s.exercises || []).filter((e) => e.custom)
      .sort((a, b) => (b.orphaned ? 2 : b.needs_review ? 1 : 0) - (a.orphaned ? 2 : a.needs_review ? 1 : 0) || a.name.localeCompare(b.name));
    const used = (id) => { const n = use[id]?.workouts || 0; return n ? `${n} workout${n === 1 ? "" : "s"}` : "Not used yet"; };
    const rows = list.map((e) => `<button class="listrow" data-action="editExercise" data-id="${esc(e.id)}">${icon(e.needs_review ? "mdi:tag-outline" : "mdi:dumbbell", e.needs_review ? "accent" : "muted")}
      <span>${esc(e.name)}<span class="muted small block">${e.muscles?.length ? esc(e.muscles.map((m) => this._muscleName(m)).join(", ")) : "No muscles yet"} · ${used(e.id)}</span></span>
      ${e.orphaned ? `<span class="pill warn">Merge</span>` : e.needs_review ? `<span class="pill warn">${e.muscles?.length ? "Check" : "Needs muscles"}</span>` : "<span></span>"}${icon("mdi:chevron-right", "muted")}</button>`).join("");
    return `<h2>Exercises</h2>
      <div class="card list">${rows || `<p class="muted center">You haven't made any exercises yet.</p>`}</div>
      <button class="btn ghost full" data-action="newExercise">${icon("mdi:plus")} New exercise</button>`;
  }

  /** Create or edit an exercise. sh.ex is the draft; sh.onSave(exercise) runs after saving. */
  _sheetExerciseForm(sh) {
    const x = sh.ex, sc = this._s.schema || { muscles: [], kinds: [], measures: [] };
    if (sh.quick) {
      // Mid-workout: just a name and what it is. Muscles and the rest can wait for Settings.
      return `<h2>New exercise</h2><div class="form">
        <label>Name<input data-nx="name" value="${esc(x.name || "")}" autocomplete="off" placeholder="e.g. Machine Row"></label>
        <label>Type<select data-nx="qt">${QUICK_TYPES.map(([l], i) => `<option value="${i}" ${i === Number(x.qt || 0) ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        ${sh.error ? `<p class="error small">${esc(sh.error)}</p>` : ""}
        <button class="btn primary full" data-action="saveExercise">${esc(sh.saveLabel || "Create")}</button></div>`;
    }
    const cardio = isCardio(x.kind);
    const strength = ["weight_reps", "bodyweight_reps", "assisted_reps"].includes(x.kind);
    const regions = [...new Set(sc.muscles.map((m) => m.region))];
    const chips = regions.map((r) => `<div class="mgroup"><div class="muted xsmall">${esc(r)}</div><div class="chips">${sc.muscles.filter((m) => m.region === r)
      .map((m) => `<button class="chip ${x.muscles.includes(m.id) ? "on" : ""}" data-action="nxMuscle" data-m="${m.id}" aria-pressed="${x.muscles.includes(m.id)}">${esc(m.label)}</button>`).join("")}</div></div>`).join("");
    const equip = [...new Set(["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight", "Kettlebell", "Band", ...(this._s.exercises || []).map((e) => e.equipment), x.equipment].filter((e) => e && e !== "None" && e !== "Other")), "Other"];
    const tracks = { weight_reps: "Weight & reps", bodyweight_reps: "Bodyweight & reps", assisted_reps: "Assisted (machine helps you)", duration: "Time only (planks, holds)", cardio: "Cardio" };
    return `<h2>${x.id ? "Edit exercise" : "New exercise"}</h2>
      ${x.orphaned ? `<p class="notice small">${icon("mdi:call-merge")} This built-in exercise was renamed or removed. Merge it into its replacement below.</p>` : ""}<div class="form">
      <label>Name<input data-nx="name" value="${esc(x.name || "")}" autocomplete="off"></label>
      <label>Tracks<select data-nx="kind">${Object.entries(tracks).map(([k, l]) => `<option value="${k}" ${k === (isCardio(x.kind) ? "cardio" : x.kind) ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      ${cardio ? `<label>Measured in<select data-nx="measure">${sc.measures.map((m) => `<option value="${m.id}" ${m.id === (x.measure || "auto") ? "selected" : ""}>${esc(m.label)}</option>`).join("")}</select></label>` : ""}
      <div class="grid2"><label>Equipment<select data-nx="equipment">${equip.map((e) => `<option ${e === (x.equipment || "Other") ? "selected" : ""}>${esc(e)}</option>`).join("")}</select></label>
      ${strength ? `<label>Type (for calories)<select data-nx="tier">${[[1, "Heavy full-body"], [2, "Compound"], [3, "Machine"], [4, "Isolation"]].map(([v, l]) => `<option value="${v}" ${v === Number(x.tier || 3) ? "selected" : ""}>${l}</option>`).join("")}</select></label>` : "<span></span>"}</div>
      <div class="fieldlabel">Muscles worked${strength ? "" : " (optional)"}</div>
      ${x.muscles.length ? `<div class="muted small">${esc(x.muscles.map((m) => this._muscleName(m)).join(", "))}</div>` : ""}
      ${chips}
      ${sh.error ? `<p class="error small">${esc(sh.error)}</p>` : ""}
      <button class="btn primary full" data-action="saveExercise" ${strength && !x.muscles.length ? "disabled" : ""}>${esc(sh.saveLabel || "Save")}</button></div>
      ${x.id && x.custom ? `<div class="card list manage">
        <button class="listrow" data-action="mergeExercise" data-id="${esc(x.id)}">${icon("mdi:call-merge")}<span>Merge into another exercise</span><span></span>${icon("mdi:chevron-right", "muted")}</button>
        <button class="listrow danger" data-action="deleteExercise" data-id="${esc(x.id)}">${icon("mdi:delete-outline")}<span>Delete exercise</span><span></span><span></span></button>
      </div>` : ""}`;
  }

  /** After a merge or delete: drop it here and reload what may have pointed at it. */
  async _exerciseRemoved(id) {
    const s = this._s;
    s.exercises = s.exercises.filter((e) => e.id !== id);
    delete this._exMap[id];
    const [templates, active, usage] = await Promise.all([this.ws("templates/list"), this.ws("workout/active"), this.ws("exercises/usage")]);
    Object.assign(s, { templates, active, exUsage: usage, workouts: null, records: null });
    if (s.sheets.at(-1)?.kind === "exerciseForm") s.sheets.pop();
    this._renderSheet(); await this._loadTab(); this._render();
  }

  _openExerciseForm(ex, onSave, saveLabel, quick = false) {
    const draft = ex ? { ...ex, muscles: [...(ex.muscles || [])] } : { name: "", kind: "weight_reps", measure: null, equipment: "Other", tier: 3, muscles: [], qt: 0 };
    this._openSheet({ kind: "exerciseForm", ex: draft, onSave, saveLabel, quick });
  }

  /** Keep the panel's copy of an exercise in step after an edit. */
  _storeExercise(ex) {
    const s = this._s, i = s.exercises.findIndex((e) => e.id === ex.id);
    if (i === -1) s.exercises.push(ex); else s.exercises[i] = ex;
    this._exMap[ex.id] = ex;
  }

  /** Pick the unit a cardio exercise is measured in (kept per exercise). */
  _unitMenu(id, after) {
    const ex = this._exMap[id];
    const items = (this._s.schema?.measures || []).map((m) => ({
      label: m.label, on: (ex.measure || "auto") === m.id,
      run: async () => {
        const res = await this.ws("exercises/update", { exercise_id: id, changes: { measure: m.id } });
        this._storeExercise(res); this._render(); after?.();
      },
    }));
    this._actionSheet("Measured in", items);
  }

  /** "↑ 236 lb" / "↑ 13 reps" beside the rest time when last session felt easy. */
  _progressNote(last) {
    const g = last?.suggest;
    if (!g?.to) return "";
    const u = this._units;
    const text = g.mode === "weight" ? `${r1(u.wOut(g.to.weight))} ${u.w}`
      : g.mode === "assist" ? `${r1(u.wOut(g.to.weight))} ${u.w} assist`
      : `${g.to.reps} reps`;
    const why = `Every set felt easy last time (effort ${g.max_rpe} or less), so the numbers are stepped up: ${
      g.mode === "weight" ? "5% more weight" : g.mode === "assist" ? "5% less assistance" : "more reps"}.`;
    return `<button class="upnote" data-action="progressInfo" data-why="${esc(why)}" aria-label="${esc(why)}">${icon("mdi:arrow-up-bold")} ${esc(text)}</button>`;
  }

  _supersetLabels() {
    const map = {};
    let i = 0;
    for (const e of this._s.active.exercises) if (e.superset && !(e.superset in map)) map[e.superset] = String.fromCharCode(65 + i++);
    return map;
  }

  _viewActive() {
    const w = this._s.active;
    const u = this._units;
    const ssl = this._supersetLabels();
    const exs = w.exercises.map((e, ei) => {
      const ex = this._exMap[e.exercise_id] || { name: e.exercise_id, kind: "weight_reps" };
      const last = this._s.last[e.exercise_id];
      const kind = ex.kind;
      const ms = isCardio(kind) ? u.measure(ex) : null;
      const cols = kind === "duration" || ms?.type === "none" ? ["Time"] : ms ? [cap(ms.unit), "Time"]
        : kind === "bodyweight_reps" ? [`+${u.wCol}`, "Reps"] : kind === "assisted_reps" ? [`−${u.wCol}`, "Reps"] : [u.wCol, "Reps"];
      // Grid layout: one wide time box, cardio (amount + time), or weight + reps.
      const layout = cols.length === 1 ? "k-duration" : ms ? "k-cardio" : `k-${kind}`;
      let n = 0;
      const rows = e.sets.map((x, si) => {
        if (numbered(x.type)) n++;
        const prev = prevFor(last, e.sets, si);
        const tgt = targetFor(last, e.sets, si);
        const up = tgt?.suggested ? " up" : "";
        const ph = (v) => (v == null ? "" : v);
        let inputs;
        const time = `<input class="cell${cols.length === 1 ? " wide" : ""}" inputmode="numeric" data-set="time" data-e="${ei}" data-s="${si}" value="${x.duration_s != null ? fmtDur(x.duration_s) : ""}" placeholder="${prev?.duration_s != null ? fmtDur(prev.duration_s) : "0:00"}" aria-label="Time, hours minutes seconds">`;
        if (cols.length === 1) inputs = time;
        else if (ms) {
          const cur = ms.type === "distance" ? ms.out(x.distance_m) : x.count;
          const was = ms.type === "distance" ? ms.out(prev?.distance_m) : prev?.count;
          inputs = `<input class="cell" inputmode="${ms.type === "distance" && ms.unit !== "m" && ms.unit !== "yd" ? "decimal" : "numeric"}" data-set="measure" data-e="${ei}" data-s="${si}" value="${ph(cur)}" placeholder="${ph(was)}" aria-label="${esc(cap(ms.unit))}">${time}`;
        }
        else inputs = `<input class="cell${tgt?.weight !== prev?.weight ? up : ""}" inputmode="decimal" data-set="weight" data-e="${ei}" data-s="${si}" value="${x.weight != null ? u.wOut(x.weight) : ""}" placeholder="${tgt?.weight != null ? u.wOut(tgt.weight) : ""}" aria-label="${u.wCol}">
            <input class="cell${tgt?.reps !== prev?.reps ? up : ""}" inputmode="numeric" data-set="reps" data-e="${ei}" data-s="${si}" value="${ph(x.reps)}" placeholder="${ph(tgt?.reps)}" aria-label="Reps">`;
        return `<div class="setrow ${x.completed ? "done" : ""} ${layout}">
          <button class="setbtn" data-action="setMenu" data-e="${ei}" data-s="${si}" aria-label="Set type">${this._setBadge(x.type, n)}</button>
          <button class="prev" data-action="usePrev" data-e="${ei}" data-s="${si}">${esc(this._prevText(ex, prev))}</button>
          ${inputs}
          <button class="check ${x.completed ? "on" : ""}" data-action="toggleSet" data-e="${ei}" data-s="${si}" aria-label="Complete set">${icon("mdi:check")}${x.completed && x.rpe ? `<span class="rpe">${x.rpe}</span>` : ""}</button>
        </div>`;
      }).join("");
      const ss = e.superset ? `<span class="sstag">Superset ${ssl[e.superset]}</span>` : "";
      return `<div class="card exercise ${e.superset ? `ss ss${(ssl[e.superset].charCodeAt(0) - 65) % 4}` : ""}">
        <div class="exhead">
          <button class="extitle" data-action="openExercise" data-id="${e.exercise_id}">${esc(ex.name)}</button>
          <button class="iconbtn" data-action="exMenu" data-e="${ei}" aria-label="Exercise options">${icon("mdi:dots-horizontal")}</button>
        </div>
        <div class="exmeta">${ss}<span>${icon("mdi:timer-outline")} ${fmtRest(e.rest_s ?? 120)}</span>${this._progressNote(last)}</div>
        ${e.notes || this._noteOpen?.has(e.id) ? `<textarea class="exnote" data-exnote="${ei}" rows="2" placeholder="Note for this exercise (seat height, grip, how it felt…)">${esc(e.notes || "")}</textarea>` : ""}
        ${!e.notes && last?.note ? `<div class="lastnote">${icon("mdi:note-text-outline")} <span><b>${esc(fmtDate(last.note.date, { month: "short", day: "numeric" }))}:</b> ${esc(last.note.text)}</span></div>` : ""}
        <div class="sethead ${layout}"><span>Set</span><span>Previous</span>${cols.map((h) => `<span>${h}</span>`).join("")}<span>${icon("mdi:check")}</span></div>
        ${rows}
        <button class="btn soft full" data-action="addSet" data-e="${ei}">${icon("mdi:plus")} Add set</button>
      </div>`;
    }).join("");
    return `<div class="activehead">
        <input class="wname" data-wfield="name" value="${esc(w.name)}" aria-label="Workout name">
        <div class="row between"><span class="timer">${icon("mdi:timer-outline")} <span data-elapsed>${fmtDur(this._elapsed())}</span></span>
          <button class="btn primary" data-action="finishWorkout">Finish</button></div>
      </div>
      ${exs}
      <button class="btn primary full big" data-action="addExercise">${icon("mdi:plus")} Add exercise</button>
      <textarea class="wnotes" data-wfield="notes" placeholder="Workout notes">${esc(w.notes || "")}</textarea>
      <button class="btn danger ghost full" data-action="discardWorkout">Discard workout</button>`;
  }

  _elapsed() { const a = this._s.active; return a ? now() - new Date(a.started_at).getTime() / 1000 : 0; }

  _onTick() {
    if (this._s.active) this.shadowRoot.querySelectorAll("[data-elapsed]").forEach((el) => (el.textContent = fmtDur(this._elapsed())));
    const rest = this._s.active?.rest;
    if (rest) {
      const left = rest.ends_at - now();
      if (left <= 0) {
        // Only chime if we noticed on time (not when coming back to a tab that slept through it).
        const fresh = left > -10;
        const next = rest.next;
        this._setRest(null, true);
        if (fresh) this._restDone(next);
      } else {
        this._renderRest();
        this.shadowRoot.querySelectorAll("[data-restnav]").forEach((el) => (el.textContent = fmtDur(left)));
      }
    }
  }
  _restDone(next) {
    // In the iPhone app with a rest sound on, the rest-over notification already plays it.
    const prof = this._s.overview?.profile || {};
    const phoneSounds = /Home Assistant\//.test(navigator.userAgent) && prof.live_activity_notify && (prof.rest_sound || "chime") !== "off";
    if (!phoneSounds) this._playChime();
    try { navigator.vibrate?.([200, 100, 200]); } catch (_) { /* iOS has no vibrate */ }
    this._toast(next ? `Rest over. Next: ${next}` : "Rest over. Time for your next set");
  }

  /* --- chime: iOS only lets a page play sound after a tap, so the audio is unlocked on the
     first tap in the panel and the chime is decoded ahead of time. */
  _unlockAudio() {
    if (this._audioCtx || !this._s.overview?.chime_url) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this._audioCtx = new Ctx();
      this._audioCtx.resume();
      // A silent blip inside the tap is what actually unlocks iOS audio.
      const src = this._audioCtx.createBufferSource();
      src.buffer = this._audioCtx.createBuffer(1, 1, 22050);
      src.connect(this._audioCtx.destination); src.start(0);
      fetch(this._s.overview.chime_url).then((r) => r.arrayBuffer())
        .then((b) => new Promise((ok, bad) => this._audioCtx.decodeAudioData(b, ok, bad)))
        .then((buf) => (this._chime = buf)).catch((e) => console.warn("Chime failed to load", e));
    } catch (e) { console.warn(e); }
  }
  _playChime() {
    const ctx = this._audioCtx;
    if (!ctx || !this._chime) return;
    try {
      if (ctx.state !== "running") ctx.resume();
      const src = ctx.createBufferSource();
      src.buffer = this._chime; src.connect(ctx.destination); src.start(0);
    } catch (e) { console.warn(e); }
  }

  _renderRest() {
    const el = this.shadowRoot.getElementById("rest");
    if (!el) return;
    const r = this._s.active?.rest;
    if (!r) { el.innerHTML = ""; return; }
    const left = Math.max(0, r.ends_at - now());
    const bar = el.querySelector(".restbar");
    if (bar) { // update only the digits so nothing moves
      bar.querySelector("[data-restleft]").textContent = fmtDur(left);
      return;
    }
    // Static bar: countdown (and next set) on the left, −15 / +15 / Skip on the right.
    el.innerHTML = `<div class="restbar">
      <div class="restleft">
        <div class="resttime">${icon("mdi:timer-sand")}<b data-restleft>${fmtDur(left)}</b></div>
        ${r.next ? `<div class="restnext">Next: ${esc(r.next)}</div>` : ""}
      </div>
      <div class="restbtns"><button class="btn sm" data-action="restAdj" data-d="-15">−15</button><button class="btn sm" data-action="restAdj" data-d="15">+15</button><button class="btn sm primary" data-action="restSkip">Skip</button></div></div>`;
  }

  /** Start/adjust/clear the rest timer locally and tell HA (which drives the iPhone Live Activity). */
  async _setRest(rest, quiet = false) {
    const a = this._s.active;
    if (!a) return;
    a.rest = rest;
    this.shadowRoot.getElementById("rest").innerHTML = "";
    this._renderRest();
    this._renderNav();
    try {
      await this.ws("rest/set", rest ? { ends_at: rest.ends_at, total: rest.total, exercise_id: rest.exercise_id, next: rest.next || null } : { ends_at: null });
    } catch (e) { if (!quiet) this._toast(e.message, true); }
  }

  /* ========================================================== NUTRITION */
  _viewNutrition() {
    const s = this._s;
    const f = s.food;
    if (!f) return this._head("Nutrition") + `<div class="empty">Loading…</div>`;
    const today = localDate();
    const dayLabel = s.day === today ? "Today" : s.day === addDays(today, -1) ? "Yesterday" : fmtDate(s.day + "T12:00:00");
    const t = f.totals, mt = f.macro_targets || {};
    const target = f.target || 0;
    const macro = (k, label, cls) => {
      const goal = mt[k] || 0, val = t[k] || 0;
      return `<div class="macro"><div class="row between small"><span>${label}</span><span class="muted">${r0(val)} / ${r0(goal)} g</span></div>
        <div class="bar"><div class="fill ${cls}" style="width:${goal ? Math.min(100, (val / goal) * 100) : 0}%"></div></div></div>`;
    };
    const meals = MEALS.map((m) => {
      const items = f.entries.filter((e) => e.meal === m);
      const kcal = items.reduce((a, e) => a + (e.kcal || 0), 0);
      // Meals other than the one for this time of day start collapsed once they have food.
      const open = items.length ? this._mealOpen(m) : true;
      // The header "+" appears when the "Add food" button at the bottom is far away or hidden:
      // more than one food logged, or the meal is collapsed.
      const plus = items.length > 1 || (!open && items.length) ? `<button class="iconbtn mealplus" data-action="addFood" data-meal="${m}" aria-label="Add food to ${cap(m)}">${icon("mdi:plus")}</button>`
        // Nothing logged yet: the meal is one row, with Add food at its end.
        : !items.length ? `<button class="btn ghost sm mealadd" data-action="addFood" data-meal="${m}">${icon("mdi:plus")} Add food</button>` : "";
      const head = items.length
        ? `<button class="mealtoggle" data-action="toggleMeal" data-meal="${m}" aria-expanded="${open}">
            <h3>${cap(m)}</h3><span class="muted">· ${r0(kcal)} kcal${open ? "" : ` · ${items.length} item${items.length === 1 ? "" : "s"}`}</span>${icon(open ? "mdi:chevron-up" : "mdi:chevron-down", "muted")}</button>`
        : `<div class="mealtoggle static"><h3>${cap(m)}</h3><span class="muted">· ${r0(kcal)} kcal</span></div>`;
      return `<div class="card meal ${open ? "" : "collapsed"}"><div class="mealhead">${head}${plus}</div>
        ${open ? items.map((e) => `<button class="foodrow" data-action="editFood" data-id="${e.id}">
          <div><div>${esc(e.name)}${e.brand ? ` <span class="muted small">${esc(e.brand)}</span>` : ""}</div>
          <div class="muted small">${this._amountText(e)} · P ${r0(e.protein)} · C ${r0(e.carbs)} · F ${r0(e.fat)}</div></div>
          <span class="kcal">${r0(e.kcal)}</span></button>`).join("") + (items.length ? `<button class="btn ghost full" data-action="addFood" data-meal="${m}">${icon("mdi:plus")} Add food</button>` : "") : ""}</div>`;
    }).join("");
    const left = `<div class="datenav"><button class="iconbtn" data-action="day" data-d="-1" aria-label="Previous day">${icon("mdi:chevron-left")}</button>
        <button class="linklike" data-action="dayToday"><b>${dayLabel}</b></button>
        <button class="iconbtn" data-action="day" data-d="1" ${s.day >= today ? "disabled" : ""} aria-label="Next day">${icon("mdi:chevron-right")}</button></div>
      <div class="card summary">
        <div class="ringwrap">${ringChart(t.kcal, target)}<div class="ringtext"><div class="big">${r0(Math.abs(f.remaining ?? 0))}</div><div class="muted small">${(f.remaining ?? 0) >= 0 ? "kcal left" : "kcal over"}</div></div></div>
        <div class="sumright">
          <div class="row between small"><span>Eaten</span><b>${r0(t.kcal)}</b></div>
          <div class="row between small"><span>Target</span><b>${r0(target)}</b></div>
          ${macro("protein", "Protein", "p")}${macro("carbs", "Carbs", "c")}${macro("fat", "Fat", "f")}${macro("fiber", "Fiber", "fb")}
        </div>
      </div>
      ${this._waterHtml(f.water)}
      ${s.overview && !s.overview.food_db ? `<div class="card warn small">Food database not found, so search only shows your custom foods. The README explains how to build it.</div>` : ""}
      ${meals}`;
    // OpenNutrition's terms require attribution wherever its data is shown.
    return this._head("Nutrition") + `<div class="cols"><div class="colmain">${left}</div><aside class="colside">${this._statsHtml()}</aside></div>
      <p class="attribution">Data Source: <a href="https://www.opennutrition.app" target="_blank" rel="noopener noreferrer">OpenNutrition</a></p>`;
  }

  _statsHtml() {
    const st = this._s.stats;
    if (!st) return "";
    const W = [["d7", "7 days"], ["d30", "30 days"], ["all", `All (${st.all.days_logged}d)`]];
    const row = (label, key, unit) => `<tr><th>${label}</th>${W.map(([k]) => { const v = st[k].avg[key]; return `<td>${v == null ? "–" : r0(v) + unit}</td>`; }).join("")}</tr>`;
    const max = Math.max(st.target || 0, st.maintenance || 0, ...st.series.map((d) => d.kcal), 1) * 1.08;
    const today = localDate();
    const bars = st.series.map((d) => {
      const h = (d.kcal / max) * 100;
      // Red above maintenance; orange above target (+10%) but still under maintenance.
      const overM = st.maintenance && d.kcal > st.maintenance;
      const over = !overM && st.target && d.kcal > st.target * 1.1;
      const dt = new Date(d.date + "T12:00:00");
      return `<div class="bcol" title="${fmtDate(d.date + "T12:00:00")}: ${r0(d.kcal)} kcal${overM ? " · over maintenance" : ""}"><div class="bbar ${overM ? "overm" : over ? "over" : ""} ${d.date === today ? "today" : ""}" style="height:${h}%"></div><span>${"SMTWTFS"[dt.getDay()]}</span></div>`;
    }).join("");
    // Labels sit on opposite sides so they don't collide when the lines are close together.
    // Line labels sit above their line; when the two lines are close, the lower one's label
    // goes underneath so they never stack.
    const tP = st.target ? (st.target / max) * 100 : null, mP = st.maintenance ? (st.maintenance / max) * 100 : null;
    const close = tP != null && mP != null && Math.abs(tP - mP) < 14;
    const tl = (st.target ? `<div class="tline ${close && tP < mP ? "below" : ""}" style="bottom:${tP}%"><span>Target ${r0(st.target)}</span></div>` : "")
      + (st.maintenance && Math.round(st.maintenance) !== Math.round(st.target || 0)
        ? `<div class="tline mline ${close && mP < tP ? "below" : ""}" style="bottom:${mP}%"><span>Maintenance ${r0(st.maintenance)}</span></div>` : "");
    const fw = st.fat_week;
    const fatCard = fw?.show ? (() => {
      const u = this._units, f = (lb) => u.imp ? lb : lb / 2.20462, unit = u.imp ? "lb" : "kg";
      const lo = f(fw.lb_low), hi = f(fw.lb_high);
      const val = fw.deficit_kcal <= 0 ? `0<small> ${unit}</small>` : `${lo.toFixed(2)}–${hi.toFixed(2)}<small> ${unit}</small>`;
      return `<div class="card mini fatweek"><div class="muted small">${icon("mdi:fire")} Estimated fat burned this week</div><div class="big">${val}</div>
        <div class="muted xsmall">${fw.deficit_kcal > 0 ? `${r0(fw.deficit_kcal)} kcal under maintenance` : `${r0(-fw.deficit_kcal)} kcal over maintenance`} · last 7 days (${fw.days_logged} logged) · 3,436–3,752 kcal per lb</div></div>`;
    })() : "";
    const d30 = st.d30;
    return `<div class="card stats-card">
        <h3>Averages</h3>
        <table class="avg"><thead><tr><th></th>${W.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead>
        <tbody>${row("Calories", "kcal", "")}${row("Protein", "protein", " g")}${row("Carbs", "carbs", " g")}${row("Fat", "fat", " g")}${row("Fiber", "fiber", " g")}</tbody></table>
        
      </div>
      <div class="card"><h3>Last 14 days</h3><div class="bars"><div class="plot">${tl}${bars}</div></div>
        ${st.maintenance ? `` : ""}</div>
      ${fatCard}
      <div class="minitiles">
        <div class="card mini"><div class="muted small">Logging streak</div><div class="big">${st.streak}<small> day${st.streak === 1 ? "" : "s"}</small></div></div>
        <div class="card mini"><div class="muted small">On target</div><div class="big">${d30.on_target_days ?? "–"}<small> / ${d30.days_logged} days</small></div><div class="muted xsmall">within ±10%</div></div>
      </div>`;
  }

  _amountText(e) {
    if (e.unit === "g") return `${r0(e.amount)} g`;
    if (e.unit === "oz") return `${r1(e.amount)} oz`;
    if (e.unit === "quick") return "Quick add";
    return `${r1(e.amount)} serving${e.amount === 1 ? "" : "s"}${e.grams ? ` (${r0(e.grams)} g)` : ""}`;
  }

  /** Water glasses between the day summary and Breakfast. One spare empty glass is shown once
      the goal is reached, so you can keep logging. */
  _waterHtml(w) {
    if (!w) return "";
    const shown = Math.max(w.goal_cups, w.cups) + (w.cups >= w.goal_cups ? 1 : 0);
    const metric = w.units === "metric";
    const amt = (oz) => metric ? `${r0(oz * 29.5735)} ml` : `${r0(oz)} oz`;
    const cups = Array.from({ length: shown }, (_, i) => {
      const full = i < w.cups, extra = i >= w.goal_cups;
      return `<button class="cup ${full ? "full" : ""} ${extra ? "extra" : ""}" data-action="waterCup" data-i="${i}"
        aria-label="${full ? `Glass ${i + 1}, drunk. Tap to undo the last glass` : `Glass ${i + 1}. Tap to log ${amt(w.cup_oz)}`}">${full ? GLASS_FULL : GLASS_EMPTY}</button>`;
    }).join("");
    const why = w.reasons.map((r) => r.kind === "base" ? `${amt(r.oz)} for your body weight`
      : r.kind === "cardio" ? `+${amt(r.oz)} for ${r.minutes} min of cardio`
      : `+${amt(r.oz)} for ${r0(r.steps)} steps (your average is ${r0(r.average)})`).join(" · ");
    const done = w.cups >= w.goal_cups;
    return `<div class="card water"><div class="row between"><h3>${icon("mdi:cup-water")} Water</h3>
        <span class="small ${done ? "ok" : "muted"}">${done ? "Goal reached · " : ""}${amt(w.cups * w.cup_oz)} of ${amt(w.goal_oz)}</span></div>
      <div class="cups" style="--n:${Math.min(shown, 10)}">${cups}</div>
      <div class="muted xsmall">Each glass is ${amt(w.cup_oz)}. Goal: ${why}.</div></div>`;
  }

  /** Expanded? Remembered per day and meal once you tap; otherwise only today's current meal. */
  _mealOpen(meal) {
    const s = this._s, key = `${s.day}|${meal}`;
    if (key in (s.mealOpen || {})) return s.mealOpen[key];
    return s.day === localDate() && meal === mealForNow();
  }

  _sheetAddFood(sh) {
    const tabs = ["search", "quick", "custom"].map((t) => `<button class="${sh.mode === t ? "on" : ""}" data-action="foodMode" data-mode="${t}">${{ search: "Search", quick: "Quick add", custom: "New food" }[t]}</button>`).join("");
    let body = "";
    if (sh.mode === "search") {
      const scan = this._s.overview?.profile?.barcode_scanner
        ? `<button class="iconbtn scanbtn" data-action="scanFood" aria-label="Scan a barcode" title="Scan a barcode">${icon("mdi:barcode-scan")}</button>` : "";
      body = `<div class="searchrow"><div class="searchbox">${icon("mdi:magnify")}<input id="foodq" type="search" placeholder="Search OpenNutrition Database" value="${esc(sh.query || "")}" data-input="foodSearch" autocomplete="off" enterkeyhint="search"></div>${scan}</div>
        <div id="foodresults">${this._foodResults(sh)}</div>`;
    } else if (sh.mode === "quick") {
      body = `<div class="form">
        <label>Name<input data-q="name" value="Quick add"></label>
        <div class="grid2"><label>Calories<input data-q="kcal" inputmode="decimal"></label><label>Protein (g)<input data-q="protein" inputmode="decimal"></label>
        <label>Carbs (g)<input data-q="carbs" inputmode="decimal"></label><label>Fat (g)<input data-q="fat" inputmode="decimal"></label>
        <label>Fiber (g)<input data-q="fiber" inputmode="decimal"></label></div>
        <button class="btn primary full" data-action="quickAdd">Add to ${cap(sh.meal)}</button></div>`;
    } else {
      const c = sh.cform || {};
      const v = (k, dflt = "") => `value="${esc(c[k] ?? dflt)}"`;
      const barcode = this._s.overview?.profile?.barcode_scanner ? `<label>Store barcode (optional)
          <div class="inrow"><input data-c="barcode" inputmode="numeric" placeholder="Digits under the barcode" ${v("barcode")}>
          <button class="btn soft" data-action="scanForCustom">${icon("mdi:barcode-scan")} Scan</button></div></label>
        <p class="muted xsmall">Scanning this package will find this food next time.</p>` : "";
      body = `<div class="form">
        <label>Name<input data-c="name" ${v("name")}></label><label>Brand (optional)<input data-c="brand" ${v("brand")}></label>
        <div class="grid2"><label>Serving size<input data-c="serving_qty" inputmode="decimal" ${v("serving_qty", "1")}></label><label>Serving unit<input data-c="serving_unit" ${v("serving_unit", "serving")}></label></div>
        <label>Serving weight in grams (optional)<input data-c="serving_g" inputmode="decimal" ${v("serving_g")}></label>
        <p class="muted small">Nutrition per serving</p>
        <div class="grid2"><label>Calories<input data-c="kcal" inputmode="decimal" ${v("kcal")}></label><label>Protein (g)<input data-c="protein" inputmode="decimal" ${v("protein")}></label>
        <label>Carbs (g)<input data-c="carbs" inputmode="decimal" ${v("carbs")}></label><label>Fat (g)<input data-c="fat" inputmode="decimal" ${v("fat")}></label>
        <label>Fiber (g)<input data-c="fiber" inputmode="decimal" ${v("fiber")}></label></div>
        ${barcode}
        <button class="btn primary full" data-action="createCustomFood">Save food</button></div>`;
    }
    return `<h2>Add to ${cap(sh.meal)}</h2><div class="seg">${tabs}</div>${body}`;
  }

  _foodResults(sh) {
    const row = (f, src, i) => `<button class="foodrow" data-action="pickFood" data-src="${src}" data-i="${i}">
      <div><div>${esc(f.name)}${f.brand ? ` <span class="muted small">${esc(f.brand)}</span>` : ""}</div>
      <div class="muted small">${esc(servingLabel(f))}</div></div><span class="kcal">${r0(portion(f, 1, "serving").kcal)}</span></button>`;
    if (!sh.query) {
      const recent = sh.recent || [], custom = sh.custom || [];
      if (!recent.length && !custom.length) return `<p class="muted center">Search 300,000+ foods from OpenNutrition.</p>`;
      return (recent.length ? `<h3>Recent</h3>${recent.map((f, i) => row(f, "recent", i)).join("")}` : "") +
        (custom.length ? `<h3>My foods</h3>${custom.map((f, i) => row(f, "custom", i)).join("")}` : "");
    }
    if (sh.searching && !sh.results) return `<p class="muted center">Searching…</p>`;
    const res = sh.results || { custom: [], results: [] };
    if (!res.custom.length && !res.results.length) return `<p class="muted center">No matches. Try fewer words, or add it under “New food”.</p>`;
    return (res.custom.length ? `<h3>My foods</h3>${res.custom.map((f, i) => row(f, "rcustom", i)).join("")}` : "") +
      res.results.map((f, i) => row(f, "results", i)).join("");
  }

  _sheetPortion(sh) {
    const f = sh.food;
    const p = portion(f, sh.amount, sh.unit);
    const units = [["serving", `serving (${servingLabel(f)})`]];
    if (f.per_100g || f.serving_g) units.push(["g", "grams"], ["oz", "ounces"]);
    return `<h2>${esc(f.name)}</h2>${f.brand ? `<div class="muted">${esc(f.brand)}</div>` : ""}
      <div class="portion">
        <input class="amount" inputmode="decimal" data-input="portionAmount" value="${sh.amount}" aria-label="Amount">
        <select data-change="portionUnit">${units.map(([v, l]) => `<option value="${v}" ${sh.unit === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
      </div>
      <div class="nutri" id="nutri">${this._nutriHtml(p)}</div>
      <div class="form"><label>Meal<select data-change="portionMeal">${MEALS.map((m) => `<option value="${m}" ${sh.meal === m ? "selected" : ""}>${cap(m)}</option>`).join("")}</select></label></div>
      <button class="btn primary full big" data-action="logFood">${sh.editId ? "Save" : "Add"}</button>
      ${sh.editId ? `<button class="btn danger ghost full" data-action="deleteFood" data-id="${sh.editId}">Delete entry</button>` : ""}`;
  }
  _nutriHtml(p) {
    return `<div><div class="big">${r0(p.kcal)}</div><div class="muted small">kcal</div></div>
      <div><div class="big">${r1(p.protein)}</div><div class="muted small">protein</div></div>
      <div><div class="big">${r1(p.carbs)}</div><div class="muted small">carbs</div></div>
      <div><div class="big">${r1(p.fat)}</div><div class="muted small">fat</div></div>
      <div><div class="big">${r1(p.fiber)}</div><div class="muted small">fiber</div></div>`;
  }

  /* ============================================================ PROFILE */
  _viewProfile() {
    const o = this._s.overview;
    if (!o) return this._head("Profile") + `<div class="empty">Loading…</div>`;
    const u = this._units, p = o.profile, e = o.energy || {};
    const weights = (this._s.vitals.weight || []).slice().reverse();
    const cur = o.latest.weight?.value;
    const start = weights[0]?.value ?? cur;
    const target = p.target_weight_kg;
    let pct = 0;
    if (start != null && target != null && start !== target) pct = Math.max(0, Math.min(100, ((start - cur) / (start - target)) * 100));
    const pts = weights.map((v) => ({ x: new Date(v.recorded_at).getTime(), y: u.wOut(v.value) }));
    const goalWord = { lose: "Lose weight", gain: "Gain weight", maintain: "Maintain" }[e.goal] || "";
    const st = o.steps || {};
    const stepsTile = `<button class="tile" data-action="stepsInfo">${icon("mdi:walk")}<div class="muted small">Steps</div>
        <div class="tileval">${st.today != null ? r0(st.today) : "–"}</div>
        <div class="muted xsmall">${st.sensor ? (st.avg != null ? `${r0(st.avg)} avg · ${st.days}d` : "Today") : "Not connected"}</div></button>`;
    const tiles = stepsTile + Object.entries(VITALS).map(([k, v]) => {
      const l = o.latest[k];
      let val = "–";
      if (l) {
        if (k === "weight") val = `${r1(u.wOut(l.value))} ${u.w}`;
        else if (k === "height") val = u.h(l.value);
        else if (k === "blood_pressure") val = `${r0(l.systolic)}/${r0(l.diastolic)}`;
        else val = `${r1(l.value)} ${v.unit}`;
      }
      return `<button class="tile" data-action="openVital" data-type="${k}">${icon(v.icon)}<div class="muted small">${v.label}</div><div class="tileval">${val}</div>
        <div class="muted xsmall">${l ? fmtDate(l.recorded_at, { month: "short", day: "numeric" }) : "Tap to log"}</div></button>`;
    }).join("");
    const manual = e.target_manual || (e.macros_manual || []).length;
    return this._head("Profile", this._narrow ? this._profileSelect() : "") + `<div class="card">
        <div class="row between"><div><h2>${esc(p.name)}</h2><div class="muted small">${goalWord}${o.workouts_7d ? ` · ${o.workouts_7d} workout${o.workouts_7d > 1 ? "s" : ""} this week` : ""}</div></div>
        <button class="iconbtn" data-action="editProfile" aria-label="Edit profile">${icon("mdi:pencil")}</button></div>
        <div class="weights"><div><div class="muted small">Current</div><div class="big">${r1(u.wOut(cur))} <small>${u.w}</small></div></div>
          ${icon("mdi:arrow-right", "muted")}
          <div><div class="muted small">Target</div><div class="big">${r1(u.wOut(target))} <small>${u.w}</small></div></div></div>
        ${e.goal !== "maintain" ? `<div class="bar"><div class="fill p" style="width:${pct}%"></div></div><div class="muted small">${r0(pct)}% of the way · ${r1(Math.abs(u.wOut(cur - target)))} ${u.w} to go</div>` : ""}
        ${pts.length > 1 ? lineChart(pts.map((q) => ({ ...q, tip: `${fmtDate(new Date(q.x).toISOString())}: ${r1(q.y)} ${u.w}` })), {
          height: 160, fmt: (v) => `${r1(v)} ${u.w}`, floor0: false,
          target: target != null && e.goal !== "maintain" ? { y: u.wOut(target), label: `Goal ${r1(u.wOut(target))}` } : null }) : `<p class="muted small">Log your weight regularly to see your trend.</p>`}
        <button class="btn primary full" data-action="openVital" data-type="weight">${icon("mdi:scale-bathroom")} Log weight</button>
      </div>
      <h3 class="section">Health stats</h3>
      <div class="tiles">${tiles}</div>
      <div class="row between section"><h3>Daily targets</h3><button class="btn ghost" data-action="editTargets">${icon("mdi:pencil")} Edit</button></div>
      <div class="card energy">
        <div class="egrid">
          <div><div class="muted small">Calories${e.target_manual ? ` <span class="badge blue">Manual</span>` : ""}</div><div class="big accent">${r0(e.target)}</div></div>
          <div><div class="muted small">Maintenance</div><div class="big">${r0(e.maintenance)}</div></div>
          <div><div class="muted small">BMR</div><div class="big">${r0(e.bmr)}</div></div>
        </div>
        <div class="egrid">
          <div><div class="muted small">Protein</div><b>${r0(e.protein_g)} g</b></div>
          <div><div class="muted small">Carbs</div><b>${r0(e.carbs_g)} g</b></div>
          <div><div class="muted small">Fat</div><b>${r0(e.fat_g)} g</b></div>
        </div>
        ${manual ? `<div class="muted small">You set this target. The calculated one is ${r0(e.target_auto)} kcal.</div>` : e.daily_adjustment ? `<div class="muted small">${r0(Math.abs(e.daily_adjustment))} kcal a day ${e.daily_adjustment < 0 ? "under" : "over"} maintenance, to ${e.daily_adjustment < 0 ? "lose" : "gain"} ${r1(u.wOut(p.goal_rate_kg_week, 2))} ${u.w} a week${e.target_floored ? " (raised to a safe minimum)" : ""}.</div>` : ""}
        <details class="how"><summary>How these are worked out</summary>
          <dl>
            <dt>Resting burn</dt><dd>${esc(e.formula || "")} formula</dd>
            <dt>Activity</dt><dd>${esc(e.activity_label || "")} (×${e.activity_multiplier ?? "–"}): ${r0(e.steps_used ?? p.daily_steps)} steps a day${e.steps_source === "tracked" ? " (your phone's 14-day average)" : ""}, plus ${e.lifting?.active ? `about ${r0(e.lifting.kcal_per_day)} kcal a day from lifting (${r1(e.lifting.sessions_per_week)} workouts a week, 4-week average)` : `${p.lifting_days} lifting day${p.lifting_days === 1 ? "" : "s"} a week${e.lifting?.days_logged ? `. Your logged workouts take over in ${Math.max(0, 14 - e.lifting.days_logged)} days` : ""}`}</dd>
            <dt>Protein</dt><dd>${esc(e.protein_rule || "")} of body weight</dd>
            ${e.carbs_high_g ? `<dt>Carbs</dt><dd>${r0(e.carbs_low_g)}–${r0(e.carbs_high_g)} g a day for ${esc(e.carb_level).toLowerCase()} training (${r1(e.training_hours_day)} h a day on average)${e.carbs_status === "below_range" ? ". Your calorie target can't reach the low end once protein and fat are covered, so carbs are as high as it allows" : e.carbs_status === "above_range" ? ". Even at the top of the range there are calories left over, which go to fat" : ""}</dd>` : ""}
            <dt>Fat</dt><dd>What's left, kept between 20% and 35% of calories</dd>
          </dl></details>
      </div>
      ${this._settingsHead()}
      <div class="card list ${this._settingsOpen() ? "" : "hidden"}">
        <button class="listrow" data-action="programPick">${icon("mdi:calendar-sync-outline")}<span>Training program</span><span class="muted">${esc(this._s.program?.active || (p.active_program?.startsWith("builtin:") ? "Built-in" : p.active_program) || "None")}</span>${icon("mdi:chevron-right", "muted")}</button>
        <button class="listrow" data-action="toggleBarcode">${icon("mdi:barcode-scan")}<span>Barcode scanner in Add food</span><span class="muted">${p.barcode_scanner ? "On" : "Off"}</span>${icon(p.barcode_scanner ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline", p.barcode_scanner ? "accent" : "muted")}</button>
        <button class="listrow" data-action="workoutSettings">${icon("mdi:timer-cog-outline")}<span>Phone, rest timer & Apple Health</span><span class="muted">${fmtRest(p.rest_default_s ?? 120)}${p.live_activity_notify ? " · iPhone" : ""}</span>${icon("mdi:chevron-right", "muted")}</button>
        <button class="listrow" data-action="editProfile">${icon("mdi:account-edit-outline")}<span>Body & goal</span><span></span>${icon("mdi:chevron-right", "muted")}</button>
        <button class="listrow" data-action="myExercises">${icon("mdi:dumbbell")}<span>Exercises</span><span class="muted">${(() => { const c = (this._s.exercises || []).filter((e) => e.custom); const r = c.filter((e) => e.needs_review).length; return r ? `${r} to set up` : c.length || ""; })()}</span>${icon("mdi:chevron-right", "muted")}</button>
        ${this._hass?.user?.is_admin ? `<button class="listrow" data-action="linkUser">${icon("mdi:account-key-outline")}<span>Home Assistant user</span><span class="muted">${esc(this._linkedName())}</span>${icon("mdi:chevron-right", "muted")}</button>` : ""}
        <button class="listrow" data-action="importOpen">${icon("mdi:database-import-outline")}<span>Import workout history</span><span class="muted">Strong</span>${icon("mdi:chevron-right", "muted")}</button>
      </div>`;
  }

  /** Settings start collapsed; the choice is remembered on this device. */
  _settingsOpen() {
    try { return localStorage.getItem("ha-health-settings-open") === "1"; } catch (_) { return false; }
  }
  _settingsHead() {
    const open = this._settingsOpen();
    return `<button class="sectiontoggle" data-action="toggleSettings" aria-expanded="${open}">
      <h3>Settings</h3>${open ? "" : `<span class="muted small">Program, phone, body & goal, import…</span>`}${icon(open ? "mdi:chevron-up" : "mdi:chevron-down", "muted")}</button>`;
  }

  _sheetVital(sh) {
    const u = this._units, v = VITALS[sh.type];
    let fields;
    if (sh.type === "weight") fields = `<label>Weight (${u.w})<input data-v="value" inputmode="decimal"></label>`;
    else if (sh.type === "height") fields = u.imp
      ? `<div class="grid2"><label>Feet<input data-v="ft" inputmode="numeric"></label><label>Inches<input data-v="in" inputmode="decimal"></label></div>`
      : `<label>Height (cm)<input data-v="value" inputmode="decimal"></label>`;
    else if (sh.type === "blood_pressure") fields = `<div class="grid2"><label>Systolic<input data-v="systolic" inputmode="numeric"></label><label>Diastolic<input data-v="diastolic" inputmode="numeric"></label></div>`;
    else fields = `<label>${v.label} (${v.unit})<input data-v="value" inputmode="decimal"></label>`;
    const fmt = (x) => sh.type === "weight" ? `${r1(u.wOut(x.value))} ${u.w}` : sh.type === "height" ? u.h(x.value)
      : sh.type === "blood_pressure" ? `${r0(x.systolic)}/${r0(x.diastolic)} mmHg` : `${r1(x.value)} ${v.unit}`;
    const hist = (sh.list || []).map((x) => `<div class="histrow row between"><div><div>${fmt(x)}</div><div class="muted small">${fmtDate(x.recorded_at)} · ${fmtTime(x.recorded_at)}${x.note ? ` · ${esc(x.note)}` : ""}</div></div>
      <button class="iconbtn sm" data-action="deleteVital" data-id="${x.id}" aria-label="Delete">${icon("mdi:delete-outline")}</button></div>`).join("");
    return `<h2>${icon(v.icon)} ${v.label}</h2>
      <div class="form">${fields}<label>When<input type="datetime-local" data-v="when" value="${toLocalInput()}"></label>
      <label>Note (optional)<input data-v="note"></label>
      <button class="btn primary full" data-action="saveVital">Save</button></div>
      ${sh.list ? (hist ? `<h3>History</h3>${hist}` : "") : `<p class="muted center small">Loading history…</p>`}`;
  }

  _sheetTargets() {
    const o = this._s.overview, p = o.profile, e = o.energy;
    const auto = e.macros_auto || {};
    const val = (k) => (p[k] ? p[k] : "");
    return `<h2>Daily targets</h2>
      <p class="muted small">Leave a field blank to use the calculated value (shown in grey). If you only set calories, protein stays calculated and carbs are fitted to your training range, with fat between 20% and 35% of calories. If you fix carbs or fat, the other one takes whatever calories are left.</p>
      <div class="form">
        <label>Calories (kcal)<input data-t="calorie_target_override" inputmode="numeric" value="${val("calorie_target_override")}" placeholder="${r0(e.target_auto)}"></label>
        <div class="grid3">
          <label>Protein (g)<input data-t="protein_override_g" inputmode="numeric" value="${val("protein_override_g")}" placeholder="${r0(auto.protein_g)}"></label>
          <label>Carbs (g)<input data-t="carbs_override_g" inputmode="numeric" value="${val("carbs_override_g")}" placeholder="${r0(auto.carbs_g)}"></label>
          <label>Fat (g)<input data-t="fat_override_g" inputmode="numeric" value="${val("fat_override_g")}" placeholder="${r0(auto.fat_g)}"></label>
        </div>
        <div class="muted small" id="macrokcal"></div>
        <button class="btn primary full" data-action="saveTargets">Save</button>
        <button class="btn ghost full" data-action="resetTargets">Use calculated targets</button>
      </div>`;
  }

  _sheetWorkoutSettings(sh) {
    const p = this._s.overview.profile;
    const cur = p.rest_default_s ?? 120;
    const targets = sh.targets;
    return `<h2>Phone, rest timer & Apple Health</h2>
      <div class="form">
        <label>Default rest timer
          <select data-ws="rest_default_s">${REST_OPTIONS.map((v) => `<option value="${v}" ${v === cur ? "selected" : ""}>${fmtRest(v)}</option>`).join("")}</select></label>
        <p class="muted small">New exercises start with this. Change an exercise's own rest time from its ••• menu.</p>
        <h3>Rest timer on your iPhone</h3>
        <label>Show the countdown on this phone's Lock Screen and Dynamic Island
          <select data-ws="live_activity_notify"><option value="">Off</option>${(targets || []).map((t) => `<option value="${esc(t)}" ${t === p.live_activity_notify ? "selected" : ""}>${esc(t.replace(/^mobile_app_/, "").replace(/_/g, " "))}</option>`).join("")}</select></label>
        ${targets && !targets.length ? `<p class="muted small">No Companion app devices found. Install the Home Assistant app on your phone and sign in first.</p>` : ""}
        <button class="btn soft full" data-action="testLive">${icon("mdi:cellphone-arrow-down")} Send a 60-second test</button>
        <details class="how"><summary>If the test doesn't show up</summary>
          <p class="muted small">This needs the Home Assistant app on iOS 17.2 or later, and Home Assistant 2026.7 or later.</p>
          <ul class="muted small"><li>In iPhone Settings → Home Assistant, turn on Live Activities.</li><li>Accept the one-time notice on the Lock Screen.</li><li>Make sure the phone can reach Home Assistant.</li><li>iOS limits how many activities can start in a row, so repeated tests can stop appearing for a while.</li></ul></details>
        <label>Sound when rest is over
          <select data-ws="rest_sound">${[["chime", "Chime (import once, see below)"], ["default", "iPhone default sound"], ["off", "No sound, vibrate only"]].map(([v, l]) => `<option value="${v}" ${v === (p.rest_sound || "chime") ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <button class="btn soft full" data-action="testSound">${icon("mdi:headphones")} Play it on my phone</button>
        <p class="muted small">It arrives as a notification, so you hear it in your headphones even with this app closed. The ring/silent switch still applies.</p>
        <details class="how"><summary>Setting up the chime</summary>
          <ol class="muted small"><li>${this._s.overview.chime_wav_url ? `<a href="${esc(this._s.overview.chime_wav_url)}" download="health_assistant_chime.wav" target="_blank">Download the chime file</a>` : "Download the chime file"} and save it to Files or iCloud Drive.</li>
          <li>In the Home Assistant app, go to Settings → Companion app → Notifications → Sounds → Import custom sound, and pick the file.</li>
          <li>Restart your iPhone. Until you do, iOS plays its default sound.</li></ol></details>
        <h3>Steps</h3>
        <label>Step counter
          <select data-ws="steps_sensor"><option value="">Off (use the number from setup)</option>${(sh.sensors || []).map((x) => `<option value="${esc(x.entity_id)}" ${x.entity_id === p.steps_sensor ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
        <p class="muted small">After 3 days, your 14-day average replaces the steps you entered at setup in your maintenance calories.</p>
        <details class="how"><summary>Which one to pick</summary>
          <ul class="muted small"><li>iPhone: Apple Health steps, which include your Apple Watch. The pedometer only counts steps the phone itself detects.</li>
          <li>Android: Health Connect daily steps, which include a watch or fitness app that syncs to Health Connect. The phone pedometer works too.</li>
          <li>Not listed? Turn the sensor on in the Home Assistant app under Settings → Companion app → Sensors. On Android, Health Connect sensors also need Health Connect permission.</li></ul></details>
        <h3>Apple Health</h3>
        <label class="inline"><input type="checkbox" data-ws="apple_health_export" ${p.apple_health_export !== false ? "checked" : ""} style="width:auto"> After a workout, offer to save it to Apple Health</label>
        <label>Shortcut name<input data-ws="apple_health_shortcut" value="${esc(p.apple_health_shortcut || "Health Assistant Log Workout")}"></label>
        <p class="muted small">When you finish a workout, the phone above gets a notification. Tapping it runs this Shortcut, which saves the workout's time, length and calories to Apple Health. The README shows how to build the Shortcut.</p>
        <button class="btn primary full" data-action="saveWorkoutSettings">Save</button>
      </div>`;
  }

  _sheetImport(sh) {
    const r = sh.result;
    const intro = `<h2>${icon("mdi:database-import-outline")} Import workout history</h2>
      <p class="muted small">A one-time import from the <b>Strong</b> app. In Strong, use <b>Export Data</b> in Settings, save the CSV, then pick it here. You'll see how every exercise was matched before anything is saved, and importing the same file again only adds workouts that aren't already here.</p>`;
    if (sh.busy) return intro + `<p class="center muted">${esc(sh.busy)}</p>`;
    if (!r) return intro + `<label class="filepick">${icon("mdi:file-delimited-outline")} Choose CSV file<input type="file" accept=".csv,text/csv" data-change="importFile" hidden></label>
      ${sh.error ? `<div class="card warn small">${esc(sh.error)}</div>` : ""}`;
    const how = { table: "", name: "", fuzzy: " (closest name)", none: " (new custom exercise)" };
    const rows = r.matches.map((m) => `<div class="maprow"><span>${esc(m.strong)}</span>${icon("mdi:arrow-right", "muted")}<span class="${m.exercise_id ? "" : "accent"}">${esc(m.name || m.strong)}${how[m.how] || ""}</span><span class="muted xsmall">${m.sets}</span></div>`).join("");
    const done = !r.dry_run;
    return intro + `<div class="card ${done ? "" : "importsum"}">
        ${done ? `<b>${icon("mdi:check-circle", "accent")} Imported ${r.new_workouts} workouts (${r.sets.toLocaleString()} sets)</b>`
          : `<b>${r.new_workouts} new workout${r.new_workouts === 1 ? "" : "s"} · ${r.sets.toLocaleString()} sets</b>`}
        ${r.first ? `<div class="muted small">${fmtDate(r.first, { month: "short", day: "numeric", year: "numeric" })} – ${fmtDate(r.last, { month: "short", day: "numeric", year: "numeric" })}</div>` : ""}
        ${r.already_imported ? `<div class="muted small">${r.already_imported} already imported, skipped</div>` : ""}
        ${r.skipped_empty_sets ? `<div class="muted small">${r.skipped_empty_sets} empty sets ignored</div>` : ""}
      </div>
      ${done ? `<p class="muted small">History, records and PRs now include your Strong workouts, and calories were estimated from each workout's length. Your lifting calories update maintenance automatically.</p>
          <button class="btn primary full" data-action="closeSheet">Done</button>`
        : `${r.new_workouts ? `<button class="btn primary full big" data-action="importRun">Import ${r.new_workouts} workouts</button>` : `<p class="muted center">Nothing new to import.</p>`}
          <h3>How exercises were matched</h3><div class="muted xsmall">Strong name → Health Assistant · sets</div>
          <div class="maplist">${rows}</div>`}
      ${sh.imported ? `<button class="btn danger ghost full" data-action="importUndo">Remove all ${sh.imported} imported Strong workouts</button>` : ""}`;
  }

  _sheetProfile() {
    const p = this._s.overview.profile, u = this._units;
    const e = this._s.overview.energy || {};
    const lift = e.lifting || {};
    const stepsTracked = e.steps_source === "tracked";
    const hcm = this._s.overview.latest.height?.value ?? p.height_cm;
    const tin = hcm / 2.54;
    return `<h2>Body & goal</h2><div class="form">
      <label>Name<input data-p="name" value="${esc(p.name)}"></label>
      <div class="grid2">
        <label>Units<select data-p="units"><option value="imperial" ${u.imp ? "selected" : ""}>Imperial</option><option value="metric" ${!u.imp ? "selected" : ""}>Metric</option></select></label>
        <label>Sex<select data-p="sex"><option value="male" ${p.sex === "male" ? "selected" : ""}>Male</option><option value="female" ${p.sex === "female" ? "selected" : ""}>Female</option></select></label>
        <label>Age<input data-p="age" inputmode="numeric" value="${this._s.overview.age}"></label>
        <label>Target weight (${u.w})<input data-p="target" inputmode="decimal" value="${u.wOut(p.target_weight_kg)}"></label>
      </div>
      ${u.imp ? `<div class="grid2"><label>Height (ft)<input data-p="ft" inputmode="numeric" value="${Math.floor(tin / 12)}"></label><label>Height (in)<input data-p="in" inputmode="decimal" value="${Math.round((tin % 12) * 2) / 2}"></label></div>`
        : `<label>Height (cm)<input data-p="cm" inputmode="decimal" value="${r1(hcm)}"></label>`}
      <div class="grid2">
        <label>Avg steps / day${stepsTracked ? `<input value="${r0(e.steps_used)} (tracked)" disabled>` : `<input data-p="steps" inputmode="numeric" value="${p.daily_steps}">`}</label>
        <label>Lifting days / week${lift.active ? `<input value="~${r0(lift.kcal_per_day)} kcal/day (tracked)" disabled>` : `<input data-p="lift" inputmode="numeric" value="${p.lifting_days}">`}</label>
      </div>
      ${stepsTracked || lift.active ? `<p class="muted small">Tracked values come from your phone's step counter and your logged workouts, and update automatically.</p>` : ""}
      <div class="grid2">
        <label>Goal pace (${u.w}/week)<input data-p="rate" inputmode="decimal" value="${u.wOut(p.goal_rate_kg_week, 2)}"></label>
        <label>Workouts per week (goal)<input data-p="wpw" inputmode="decimal" value="${p.workouts_per_week ?? p.lifting_days ?? ""}"></label>
      </div>
      <p class="muted small">Current weight and body fat come from your latest logged health stats.</p>
      <button class="btn primary full" data-action="saveProfile">Save</button></div>`;
  }

  /* ======================================================= template edit */
  _sheetTemplate(sh) {
    const t = sh.tpl;
    const exs = t.exercises.map((e, i) => {
      const working = e.sets.filter((x) => x.type !== "warmup").length;
      const warm = e.sets.length - working;
      return `<div class="tplex"><div class="row between"><b>${esc(this._exName(e.exercise_id))}</b>
        <button class="iconbtn sm" data-action="tplRemove" data-i="${i}" aria-label="Remove">${icon("mdi:close")}</button></div>
        <div class="row tplrow">
          <span class="muted small">Warm-up</span><button class="iconbtn sm" data-action="tplSets" data-i="${i}" data-w="1" data-d="-1">${icon("mdi:minus")}</button><b>${warm}</b><button class="iconbtn sm" data-action="tplSets" data-i="${i}" data-w="1" data-d="1">${icon("mdi:plus")}</button>
          <span class="muted small">Sets</span><button class="iconbtn sm" data-action="tplSets" data-i="${i}" data-d="-1">${icon("mdi:minus")}</button><b>${working}</b><button class="iconbtn sm" data-action="tplSets" data-i="${i}" data-d="1">${icon("mdi:plus")}</button>
          <label class="inline small">Reps <input class="cell" inputmode="numeric" data-tplreps="${i}" value="${e.sets.find((x) => x.type !== "warmup")?.reps ?? ""}"></label>
        </div></div>`;
    }).join("");
    return `<h2>${t.id ? "Edit" : "New"} template</h2><div class="form">
      <label>Name<input data-tpl="name" value="${esc(t.name || "")}" placeholder="e.g. Push Day"></label>
      <label>Program (optional)<input data-tpl="program" list="programlist" value="${esc(t.program || "")}" placeholder="e.g. Push Pull Legs" autocomplete="off">
        <datalist id="programlist">${(this._s.program?.programs || []).map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist></label>
      <p class="muted xsmall">Templates with the same program name are cycled through by Start workout when that program is active (Profile → Training program).</p></div>
      ${exs || `<p class="muted">No exercises yet.</p>`}
      <button class="btn ghost full" data-action="tplAddExercise">${icon("mdi:plus")} Add exercise</button>
      <button class="btn primary full" data-action="tplSave">Save template</button>`;
  }

  _pickerList(sh) {
    const words = (sh.query || "").toLowerCase().split(/\s+/).filter(Boolean);
    const hay = (e) => `${e.name} ${e.muscle} ${e.equipment} ${(e.muscles || []).join(" ").replace(/_/g, " ")}`.toLowerCase();
    const list = this._s.exercises.filter((e) => e.id !== sh.exclude && (!sh.muscle || e.muscle === sh.muscle) && words.every((w) => hay(e).includes(w)));
    return list.map((e) => `<button class="foodrow" data-action="pickExercise" data-id="${e.id}"><div><div>${esc(e.name)}</div><div class="muted small">${esc(e.muscle)} · ${esc(e.equipment)}</div></div>${icon("mdi:plus")}</button>`).join("")
      || `<p class="muted center">No matches.</p>`;
  }

  _sheetPicker(sh) {
    const muscles = [...new Set(this._s.exercises.map((e) => e.muscle))];
    return `<h2>${esc(sh.title || "Add exercise")}</h2>
      <div class="searchbox">${icon("mdi:magnify")}<input id="exq" type="search" placeholder="Search exercises" value="${esc(sh.query || "")}" data-input="exSearch" autocomplete="off"></div>
      <div class="chips"><button class="chip ${!sh.muscle ? "on" : ""}" data-action="exMuscle" data-m="">All</button>${muscles.map((m) => `<button class="chip ${sh.muscle === m ? "on" : ""}" data-action="exMuscle" data-m="${esc(m)}">${esc(m)}</button>`).join("")}</div>
      <div id="exlist">${this._pickerList(sh)}</div>
      ${sh.noCreate ? "" : `<button class="btn ghost full" data-action="createExercise">${icon("mdi:plus")} Create custom exercise</button>`}`;
  }

  /* An iOS-style action sheet. items: [{label, icon, run, danger, sub, swatch, on}] */
  async _openAddFood(meal) {
    const sh = { kind: "addFood", meal, mode: "search", query: "" };
    this._openSheet(sh);
    Object.assign(sh, await this.ws("food/recent"));
    if (this._sheet === sh && !sh.query) this._updateFoodResults();
  }

  _customFormValues() {
    const out = {};
    this.shadowRoot.querySelectorAll("[data-c]").forEach((el) => (out[el.dataset.c] = el.value));
    return out;
  }

  /* --- Barcodes. Best available, in order:
     1. the Home Assistant app's own scanner (iPhone and Android Companion apps),
     2. the browser's BarcodeDetector with the camera (Chrome on Android, Chrome/Edge on a Mac),
     3. typing the number. Returns the digits, or null if cancelled. */
  async _getBarcode() {
    const ext = this._hass?.auth?.external;
    if (ext?.config?.hasBarCodeScanner) {
      const r = await this._scanInApp(ext);
      return r === "manual" ? this._typeBarcode() : r;
    }
    if ("BarcodeDetector" in window && navigator.mediaDevices?.getUserMedia) return this._scanInPage();
    return this._typeBarcode("This browser can't scan barcodes with the camera. The Home Assistant app on your phone can.");
  }

  _scanInApp(ext) {
    return new Promise((resolve) => {
      // The app delivers the result as a command to the frontend's single command handler.
      // Wrap it for the length of the scan and hand everything else straight through.
      const prev = ext._commandHandler;
      const ack = (msg) => ext.fireMessage({ id: msg.id, type: "result", success: true, result: null });
      const finish = (v) => { if (ext._commandHandler === handler) ext._commandHandler = prev; resolve(v); };
      const handler = (msg) => {
        if (msg.command === "bar_code/scan_result") {
          ack(msg); ext.fireMessage({ type: "bar_code/close" });
          finish(msg.payload?.rawValue || null); return true;
        }
        if (msg.command === "bar_code/aborted") {
          ack(msg); finish(msg.payload?.reason === "alternative_options" ? "manual" : null); return true;
        }
        return prev ? prev(msg) : false;
      };
      ext._commandHandler = handler;
      ext.fireMessage({ type: "bar_code/scan", payload: {
        title: "Scan a barcode", description: "Point your camera at the barcode on the package",
        alternative_option_label: "Type the number instead" } });
    });
  }

  _scanInPage() {
    return new Promise((resolve) => {
      let stream = null, timer = null;
      const stop = () => { clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); stream = null; };
      const sh = { kind: "scanner", resolve, stop, onClose: () => { stop(); if (!sh.done) resolve(null); } };
      this._openSheet(sh);
      (async () => {
        try {
          const formats = ["ean_13", "ean_8", "upc_a", "upc_e"];
          const supported = (await BarcodeDetector.getSupportedFormats?.()) || formats;
          const detector = new BarcodeDetector({ formats: formats.filter((f) => supported.includes(f)) });
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
          if (sh.done || this._sheet !== sh) { stop(); return; }
          const video = this.shadowRoot.getElementById("scanvideo");
          video.srcObject = stream; await video.play();
          const tick = async () => {
            if (sh.done || !stream) return;
            try {
              const found = await detector.detect(video);
              if (found.length) {
                sh.done = true; stop();
                if (this._sheet === sh) { this._s.sheets.pop(); this._renderSheet(); }
                try { navigator.vibrate?.(60); } catch (_) { /* no vibration */ }
                resolve(found[0].rawValue); return;
              }
            } catch (_) { /* frame not ready */ }
            timer = setTimeout(tick, 200);
          };
          tick();
        } catch (err) {
          sh.status = err?.name === "NotAllowedError" ? "Camera access was blocked. Allow it in your browser settings, or type the number." : "The camera couldn't start here. Type the number instead.";
          if (this._sheet === sh) this._renderSheet();
        }
      })();
    });
  }

  _typeBarcode(note = "") {
    return new Promise((resolve) => {
      const sh = { kind: "barcodeEntry", note, resolve, onClose: () => { if (!sh.done) resolve(null); } };
      this._openSheet(sh);
      setTimeout(() => this.shadowRoot.querySelector("[data-barcode]")?.focus(), 50);
    });
  }

  _actionSheet(title, items, subtitle = "") {
    this._openSheet({ kind: "menu", title, subtitle, items });
  }
  _sheetMenu(sh) {
    return `${sh.title ? `<h2>${esc(sh.title)}</h2>` : ""}${sh.subtitle ? `<div class="muted small">${esc(sh.subtitle)}</div>` : ""}
      <div class="menu">${sh.items.map((it, i) => `<button class="menuitem ${it.danger ? "danger" : ""} ${it.on ? "on" : ""}" data-action="menuItem" data-i="${i}">
        ${it.swatch ? `<span class="setbadge ${it.swatch}">${it.swatchText}</span>` : it.icon ? icon(it.icon) : ""}
        <span class="mlabel">${esc(it.label)}${it.sub ? `<span class="muted small">${esc(it.sub)}</span>` : ""}</span>
        ${it.on ? icon("mdi:check", "accent") : ""}</button>`).join("")}</div>`;
  }

  /* ============================================================== sheets */
  _openSheet(sh) { this._s.sheets.push(sh); this._renderSheet(true); }
  _closeSheet() {
    const sh = this._s.sheets.pop();
    sh?.onClose?.();
    this._renderSheet();
  }
  get _sheet() { return this._s.sheets[this._s.sheets.length - 1]; }

  _renderSheet(animate = false) {
    const el = this.shadowRoot.getElementById("sheet");
    if (!el) return;
    const sh = this._sheet;
    if (!sh) { el.innerHTML = ""; return; }
    let body = "";
    switch (sh.kind) {
      case "html": body = sh.html; break;
      case "menu": body = this._sheetMenu(sh); break;
      case "addFood": body = this._sheetAddFood(sh); break;
      case "scanner": body = `<h2>${icon("mdi:barcode-scan")} Scan a barcode</h2>
        <div class="scanview"><video id="scanvideo" playsinline muted autoplay></video><div class="scanframe"></div></div>
        <p class="muted small center">${esc(sh.status || "Point your camera at the barcode on the package.")}</p>
        <button class="btn ghost full" data-action="barcodeManual">Type the number instead</button>`; break;
      case "barcodeEntry": body = `<h2>${icon("mdi:barcode")} Enter a barcode</h2>
        <div class="form"><label>Barcode number<input data-barcode inputmode="numeric" autocomplete="off" data-enter="barcodeSubmit" placeholder="e.g. 049000028911"></label>
        ${sh.note ? `<p class="muted small">${esc(sh.note)}</p>` : ""}
        <button class="btn primary full" data-action="barcodeSubmit">Look up</button></div>`; break;
      case "portion": body = this._sheetPortion(sh); break;
      case "vital": body = this._sheetVital(sh); break;
      case "profile": body = this._sheetProfile(); break;
      case "targets": body = this._sheetTargets(); break;
      case "workoutSettings": body = this._sheetWorkoutSettings(sh); break;
      case "import": body = this._sheetImport(sh); break;
      case "template": body = this._sheetTemplate(sh); break;
      case "picker": body = this._sheetPicker(sh); break;
      case "myExercises": body = this._sheetMyExercises(); break;
      case "exerciseForm": body = this._sheetExerciseForm(sh); break;
      case "effort": body = `<h2>How hard was that set?</h2><div class="muted small">${esc(sh.subtitle)}</div>
        <div class="menu">${EFFORT.map(([v, l, d]) => `<button class="menuitem effort" data-action="effort" data-v="${v}"><span class="rpebig e${v}">${v}</span><span class="mlabel">${l}<span class="muted small">${d}</span></span></button>`).join("")}</div>
        <button class="btn ghost full" data-action="effort" data-v="">Skip</button>`; break;
      case "confirm": body = `<h2 class="${sh.warn ? "warntitle" : ""}">${sh.warn ? icon("mdi:alert") + " " : ""}${esc(sh.title)}</h2><p>${esc(sh.text)}</p><div class="actions"><button class="btn ${sh.warn ? "primary" : ""}" data-action="confirmNo">${esc(sh.cancel || "Cancel")}</button><button class="btn ${sh.danger ? "danger" : sh.warn ? "" : "primary"}" data-action="confirmYes">${esc(sh.ok)}</button></div>`; break;
    }
    const prevScroll = animate ? 0 : el.querySelector(".sheetbody")?.scrollTop || 0;
    el.innerHTML = `<div class="scrim" data-action="closeSheet"></div>
      <div class="sheet ${animate ? "anim" : ""}" role="dialog" aria-modal="true">
        <div class="grabzone"><div class="grab"></div></div>
        <button class="iconbtn close" data-action="closeSheet" aria-label="Close">${icon("mdi:close")}</button>
        <div class="sheetbody">${body}</div></div>`;
    el.querySelector(".sheetbody").scrollTop = prevScroll;
    this._hydrateCharts(el);
  }

  /* Swipe a sheet down to dismiss (from the grab handle, or anywhere when scrolled to the top). */
  _dragStart(e) {
    const sheet = e.target.closest?.(".sheet");
    if (!sheet || !this._narrow || e.target.closest("input,select,textarea")) return;
    const body = sheet.querySelector(".sheetbody");
    const grab = !!e.target.closest(".grabzone");
    if (!grab && body.scrollTop > 0) return;
    const y = e.touches[0].clientY;
    this._drag = { sheet, grab, y0: y, dy: 0, h: sheet.offsetHeight, samples: [{ y, t: e.timeStamp }] };
  }
  _dragMove(e) {
    const d = this._drag;
    if (!d) return;
    const y = e.touches[0].clientY;
    const raw = y - d.y0;
    d.samples.push({ y, t: e.timeStamp }); if (d.samples.length > 6) d.samples.shift();
    // Down: the sheet follows the finger 1:1. Up (only from the handle): it resists, more the further you pull.
    d.dy = raw > 0 ? raw : d.grab ? -rubberband(-raw, d.h) : 0;
    if (Math.abs(raw) > 4 && (raw > 0 || d.grab)) {
      e.preventDefault(); d.sheet.style.transition = "none"; d.sheet.style.transform = `translateY(${d.dy}px)`;
    }
  }
  _dragEnd() {
    const d = this._drag;
    this._drag = null;
    if (!d) return;
    // Release velocity (px/ms) from the last few moves, then project where a flick would land.
    const a = d.samples[0], b = d.samples[d.samples.length - 1];
    const v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0;
    const projected = d.dy + project(v * 1000, 0.99);
    if (d.dy > 0 && projected > Math.min(d.h * 0.4, 180)) {
      // Leave at the finger's speed, along the same path the sheet came in.
      const left = d.h - d.dy, ms = Math.max(120, Math.min(280, left / Math.max(v, 1.1)));
      d.sheet.style.transition = `transform ${ms}ms cubic-bezier(.3,.7,.5,1)`; d.sheet.style.transform = "translateY(100%)";
      d.sheet.parentElement?.querySelector(".scrim")?.classList.add("out");
      setTimeout(() => this._closeSheet(), ms - 10);
    } else {
      d.sheet.style.transition = "transform .32s cubic-bezier(.2,.9,.3,1)"; d.sheet.style.transform = "";
    }
  }

  /** A sheet the user dismisses (×, tap outside) leaves the way it came in, then closes. */
  _dismissSheet() {
    const el = this.shadowRoot.querySelector("#sheet .sheet");
    if (!el || this._dismissing || reducedMotion()) { this._closeSheet(); return; }
    this._dismissing = true;
    const ms = this._narrow ? 220 : 140;
    el.style.transition = this._narrow ? `transform ${ms}ms cubic-bezier(.4,0,1,1)` : `opacity ${ms}ms ease-in, transform ${ms}ms ease-in`;
    if (this._narrow) el.style.transform = "translateY(100%)";
    else { el.style.opacity = "0"; el.style.transform = "translate(-50%,-48%) scale(.97)"; }
    el.parentElement?.querySelector(".scrim")?.classList.add("out");
    setTimeout(() => { this._dismissing = false; this._closeSheet(); }, ms);
  }

  _confirm(title, text, ok = "OK", danger = false, cancel = "Cancel", warn = false) {
    return new Promise((resolve) => this._openSheet({ kind: "confirm", title, text, ok, danger, cancel, warn, resolve, onClose: () => resolve(false) }));
  }

  /** Warn (but allow) when a plan means eating more than 600 kcal/day below maintenance. */
  async _deficitOk(deficit) {
    if (!(deficit > MAX_SAFE_DEFICIT)) return true;
    return this._confirm("Warning!", `This works out to a deficit of about ${r0(deficit)} kcal/day. ${DEFICIT_WARNING}`,
      "Keep it anyway", false, "Change it", true);
  }

  _toast(msg, err = false) {
    const el = this.shadowRoot.getElementById("toast");
    if (!el) return;
    // Sit just above whatever is pinned to the bottom (tab bar, rest bar), not over the page title.
    const below = ["bottomnav", "rest"].reduce((h, id) => h + (this.shadowRoot.getElementById(id)?.offsetHeight || 0), 0);
    el.innerHTML = `<div class="toast ${err ? "err" : ""}" role="status" style="bottom:${below + 14}px">${esc(msg)}</div>`;
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => (el.innerHTML = ""), Math.max(2600, String(msg).length * 55)); // longer messages stay up longer
  }

  _exName(id) { return this._exMap?.[id]?.name || id; }

  /* ===================================================== workout helpers */
  _exerciseMenu(ei) {
    const s = this._s, ex = s.active.exercises[ei];
    const name = this._exName(ex.exercise_id);
    this._actionSheet(name, [
      { label: ex.notes ? "Edit note" : "Add note", icon: "mdi:note-edit-outline", run: () => {
        (this._noteOpen ||= new Set()).add(ex.id);
        this._render();
        const box = this.shadowRoot.querySelector(`textarea[data-exnote="${ei}"]`);
        box?.focus(); box?.setSelectionRange(box.value.length, box.value.length);
      } },
      { label: "Add warm-up set", icon: "mdi:fire", run: () => {
        const at = ex.sets.findIndex((x) => x.type !== "warmup");
        ex.sets.splice(at === -1 ? ex.sets.length : at, 0, blankSet("warmup"));
        this._queueWorkoutSave(); this._render();
      } },
      { label: "Update rest timer", sub: fmtRest(ex.rest_s ?? 120), icon: "mdi:timer-outline", run: () => this._restMenu(ei) },
      ...(isCardio(this._exMap[ex.exercise_id]?.kind) ? [{ label: "Measured in", sub: this._measureLabel(this._exMap[ex.exercise_id].measure), icon: "mdi:ruler", run: () => this._unitMenu(ex.exercise_id) }] : []),
      { label: "Replace exercise", icon: "mdi:swap-horizontal", run: () => this._openPicker("Replace exercise", async (id) => {
        ex.exercise_id = id;
        await this._loadLast([id]);
        ex.rest_s = s.last[id]?.rest_s ?? ex.rest_s;
        this._queueWorkoutSave(); this._render();
      }) },
      ex.superset
        ? { label: "Remove from superset", icon: "mdi:link-variant-off", run: () => { this._leaveSuperset(ex); this._queueWorkoutSave(); this._render(); } }
        : { label: "Create superset", icon: "mdi:link-variant", run: () => this._supersetMenu(ei) },
      { label: "Remove exercise", icon: "mdi:delete-outline", danger: true, run: async () => {
        if (!(await this._confirm("Remove exercise?", `Remove ${name} and its sets from this workout?`, "Remove", true))) return;
        this._leaveSuperset(ex);
        s.active.exercises.splice(s.active.exercises.indexOf(ex), 1);
        this._queueWorkoutSave(); this._render();
      } },
    ]);
  }

  _restMenu(ei) {
    const ex = this._s.active.exercises[ei];
    const cur = ex.rest_s ?? 120;
    this._actionSheet(`Rest timer · ${this._exName(ex.exercise_id)}`, REST_OPTIONS.map((v) => ({
      label: fmtRest(v), on: v === cur, run: () => { ex.rest_s = v; this._queueWorkoutSave(); this._render(); },
    })));
  }

  _supersetMenu(ei) {
    const s = this._s, ex = s.active.exercises[ei];
    const others = s.active.exercises.filter((o) => o !== ex);
    const join = (other) => {
      const id = other.superset || rid();
      other.superset = id; ex.superset = id;
      // Keep superset partners next to each other: move this exercise after the group's last member.
      const list = s.active.exercises;
      list.splice(list.indexOf(ex), 1);
      let at = -1;
      list.forEach((o, i) => { if (o.superset === id) at = i; });
      list.splice(at + 1, 0, ex);
      this._queueWorkoutSave(); this._render();
    };
    this._actionSheet("Superset with…", [
      ...others.map((o) => ({ label: this._exName(o.exercise_id), icon: "mdi:dumbbell", sub: o.superset ? "Already in a superset (joins it)" : "", run: () => join(o) })),
      { label: "Add a new exercise", icon: "mdi:plus", run: () => this._openPicker("Superset with…", async (id) => {
        join(await this._addExercise(id));
      }) },
    ], "Sets alternate between exercises; rest starts after the last exercise in the superset.");
  }

  _leaveSuperset(ex) {
    const id = ex.superset;
    if (!id) return;
    ex.superset = null;
    const rest = this._s.active.exercises.filter((o) => o.superset === id);
    if (rest.length === 1) rest[0].superset = null;
  }

  _openPicker(title, onPick, opts = {}) { this._openSheet({ kind: "picker", title, query: "", muscle: "", onPick, ...opts }); }

  async _addExercise(id) {
    await this._loadLast([id]);
    const last = this._s.last[id];
    const count = Math.max(3, (last?.sets || []).filter((x) => x.type !== "warmup").length || 3);
    const ex = { id: rid(), exercise_id: id, notes: "", rest_s: last?.rest_s ?? this._s.overview.profile.rest_default_s ?? 120, superset: null,
      sets: Array.from({ length: count }, () => blankSet()) };
    this._s.active.exercises.push(ex);
    this._queueWorkoutSave();
    return ex;
  }

  _setMenu(ei, si) {
    const ex = this._s.active.exercises[ei], x = ex.sets[si];
    const items = Object.entries(SET_TYPES).map(([k, t]) => ({
      label: t.label, sub: t.sub, swatch: t.cls, swatchText: t.short || "1", on: x.type === k,
      run: () => { x.type = k; this._queueWorkoutSave(); this._render(); },
    }));
    items.push({ label: "Remove set", icon: "mdi:delete-outline", danger: true, run: () => { ex.sets.splice(si, 1); this._queueWorkoutSave(); this._render(); } });
    this._actionSheet(`Set ${si + 1} · ${this._exName(ex.exercise_id)}`, items);
  }

  async _completeSet(ei, si) {
    const s = this._s, ex = s.active.exercises[ei], x = ex.sets[si];
    const info = this._exMap[ex.exercise_id];
    const kind = info?.kind || "weight_reps";
    const prev = targetFor(s.last[ex.exercise_id], ex.sets, si);
    // An empty field accepts last time's number (shown as the placeholder).
    for (const k of ["weight", "reps", "duration_s", "distance_m", "count"]) if (x[k] == null && prev?.[k] != null) x[k] = prev[k];
    const ms = isCardio(kind) ? this._units.measure(info) : null;
    // Cardio needs a time or an amount; either is enough.
    const missing = kind === "duration" ? x.duration_s == null
      : ms ? x.duration_s == null && (ms.type === "distance" ? x.distance_m == null : ms.type === "count" ? x.count == null : true)
      : x.reps == null;
    if (missing) {
      this._toast(kind === "duration" || ms?.type === "none" ? "Enter a time first" : ms ? `Enter a time or ${ms.type === "count" ? ms.unit : "distance"} first` : "Enter reps first", true);
      this._render(); return;
    }
    const rpe = await new Promise((resolve) => this._openSheet({ kind: "effort", subtitle: `${this._exName(ex.exercise_id)} · ${this._setText(ex.exercise_id, x)}`, resolve, onClose: () => resolve(undefined) }));
    if (rpe === undefined) { this._render(); return; } // dismissed: leave the set unchecked
    x.rpe = rpe; x.completed = true;
    x.completed_at = new Date().toISOString(); // real rest lengths feed the calorie estimate
    this._queueWorkoutSave();
    // Supersets: only rest after the last exercise in the group.
    const group = ex.superset ? s.active.exercises.filter((o) => o.superset === ex.superset) : [ex];
    const isLast = group[group.length - 1] === ex;
    // An all-out set (effort 10 or a failure set) gets at least 3 minutes, never less than the
    // exercise's own rest. In a superset, any all-out set in this round counts.
    const allOut = (o) => o && o.completed && (o.rpe === 10 || o.type === "failure");
    const hard = group.some((o) => allOut(o === ex ? x : o.sets[si]));
    const baseS = ex.rest_s ?? 120;
    const restS = hard && baseS > 0 ? Math.max(baseS, HARD_SET_REST_S) : baseS;
    if (x.type !== "warmup" && isLast && restS > 0) {
      const nx = this._nextSet(ei);
      this._setRest({ ends_at: now() + restS, total: restS, exercise_id: nx?.exercise_id ?? ex.exercise_id, next: nx?.label ?? null, from_ei: ei });
      if (restS > baseS) this._toast(`All-out set. Resting ${fmtRest(restS)}`);
    } else if (!isLast) {
      this._toast(`Next: ${this._exName(group[group.indexOf(ex) + 1].exercise_id)}`);
    }
    this._render();
  }

  /** The next unchecked set, e.g. "Bench Press · Set 3 · 185 lb × 8" (shown on the rest bar and iPhone). */
  _nextSet(ei) {
    const s = this._s, list = s.active.exercises, cur = list[ei];
    // In a superset the next set is back at the group's first exercise.
    let start = ei;
    if (cur.superset) start = list.findIndex((o) => o.superset === cur.superset);
    const order = [...list.slice(start), ...list.slice(0, start)];
    for (const ex of order) {
      const si = ex.sets.findIndex((x) => !x.completed);
      if (si === -1) continue;
      const x = ex.sets[si];
      const prev = targetFor(s.last[ex.exercise_id], ex.sets, si);
      const merged = { ...x };
      for (const k of ["weight", "reps", "duration_s", "distance_m", "count"]) if (merged[k] == null && prev?.[k] != null) merged[k] = prev[k];
      const n = ex.sets.slice(0, si + 1).filter((y) => numbered(y.type)).length;
      const setName = x.type === "working" ? `Set ${n}` : SET_TYPES[x.type].label;
      const kind = this._exMap[ex.exercise_id]?.kind;
      const hasNums = kind === "duration" ? merged.duration_s != null : isCardio(kind) ? merged.duration_s != null || merged.distance_m != null || merged.count != null : merged.reps != null || merged.weight != null;
      const nums = hasNums ? ` · ${this._setText(ex.exercise_id, merged).replace(/^– lb × |^– kg × /, "")}` : "";
      return { exercise_id: ex.exercise_id, label: `${this._exName(ex.exercise_id)} · ${setName}${nums}` };
    }
    return null;
  }

  /* ============================================================== events */
  _onClick(e) {
    const el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    this._act(el.dataset.action, el, e);
  }

  async _act(action, el) {
    const s = this._s, d = el?.dataset || {};
    try {
      switch (action) {
        case "menu": this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true })); break;
        case "tab":
          s.tab = d.tab; localStorage.setItem("ha-health-tab", s.tab); s.sheets = []; s.lesson = null;
          this._render(); this.shadowRoot.getElementById("content").scrollTop = 0;
          await this._loadTab(); this._render();
          break;
        case "closeSheet": this._dismissSheet(); break;
        case "confirmYes": { const sh = s.sheets.pop(); this._renderSheet(); sh.resolve(true); break; }
        case "confirmNo": this._closeSheet(); break;
        case "menuItem": { const sh = s.sheets.pop(); this._renderSheet(); await sh.items[+d.i].run(); break; }
        case "effort": { const sh = s.sheets.pop(); this._renderSheet(); sh.resolve(d.v === "" ? null : Number(d.v)); break; }

        /* history */
        case "openLesson": {
          s.lesson = { slug: d.slug, loading: true }; this._render();
          this.shadowRoot.getElementById("content").scrollTop = 0;
          try { s.lesson = await this.ws("lessons/get", { slug: d.slug }); }
          catch (err) { s.lesson = null; this._toast(err.message || "Couldn't open that lesson", true); }
          this._render(); this.shadowRoot.getElementById("content").scrollTop = 0; break;
        }
        case "closeLesson": s.lesson = null; this._render(); break;
        case "historyMode": s.historyMode = d.mode; this._render(); await this._loadTab(); this._render(); break;
        case "moreWorkouts": {
          const res = await this.ws("workout/list", { offset: s.workouts.length, limit: 20 });
          s.workouts = s.workouts.concat(res.items); s.workoutsTotal = res.total; this._render(); break;
        }
        case "openWorkout": this._openSheet({ kind: "html", html: this._sheetWorkout(s.workouts.find((x) => x.id === d.id)) }); break;
        case "openExercise": {
          const sh = { kind: "html", html: `<h2>${esc(this._exName(d.id))}</h2><p class="muted">Loading…</p>` };
          this._openSheet(sh);
          sh.html = await this._sheetExerciseHtml(d.id);
          if (this._sheet === sh) this._renderSheet();
          break;
        }
        case "deleteWorkout":
          if (!(await this._confirm("Delete workout?", "This can't be undone.", "Delete", true))) break;
          await this.ws("workout/delete", { workout_id: d.id });
          s.workouts = s.workouts.filter((w) => w.id !== d.id); s.workoutsTotal--; s.records = null;
          s.sheets = []; this._render(); this._toast("Workout deleted"); break;
        case "templateFromWorkout": {
          const t = await this.ws("templates/from_workout", { workout_id: d.id });
          s.templates = await this.ws("templates/list"); this._closeSheet(); this._toast(`Saved template “${t.name}”`); break;
        }

        /* workout */
        case "startWorkout": {
          s.active = await this.ws("workout/start", d.template ? { template_id: d.template } : {});
          await this._loadLast(s.active.exercises.map((x) => x.exercise_id));
          this._render(); break;
        }
        case "finishWorkout": {
          await this._flushWorkout();
          const incomplete = s.active.exercises.some((x) => x.sets.some((y) => !y.completed));
          if (!(await this._confirm("Finish workout?", incomplete ? "Sets that aren't checked off will be dropped." : "Nice work!", "Finish"))) break;
          const w = await this.ws("workout/finish");
          s.active = null; s.workouts = null; s.records = null; s.last = {};
          await this._refreshOverview();
          s.tab = "workout"; s.historyMode = "workouts"; localStorage.setItem("ha-health-tab", "workout");
          await this._loadTab(); this._render();
          this._openSheet({ kind: "html", html: (w.number ? `<div class="congrats">${icon("mdi:party-popper")}<div><b>Congratulations!</b> That was workout ${r0(w.number)}!</div></div>` : "") + this._sheetWorkout(w) });
          const kc = w.summary?.kcal_active != null ? ` · ${r0(w.summary.kcal_active)} kcal` : "";
          this._toast(prCount(w) ? `Workout saved${kc}. ${prCount(w)} new PR${prCount(w) > 1 ? "s" : ""} 🏆` : `Workout saved${kc}`);
          break;
        }
        case "discardWorkout":
          if (!(await this._confirm("Discard workout?", "Everything logged in this workout will be lost.", "Discard", true))) break;
          clearTimeout(this._saveTimer); this._saveTimer = null;
          await this.ws("workout/discard"); s.active = null; s.program = await this.ws("program/next"); this._render(); break;
        case "addExercise": this._openPicker("Add exercise", async (id) => { await this._addExercise(id); this._render(); }); break;
        case "pickExercise": { const sh = this._sheet; s.sheets.pop(); this._renderSheet(); await sh.onPick(d.id); break; }
        case "exMuscle": this._sheet.muscle = d.m; this._renderSheet(); break;
        case "createExercise": {
          // From the picker: make it, then add it as if it had been picked.
          const picker = this._sheet;
          this._openExerciseForm(null, async (ex) => {
            if (s.sheets.at(-1) === picker) { s.sheets.pop(); this._renderSheet(); }
            await picker.onPick(ex.id);
          }, "Create & add", true);
          break;
        }
        case "mergeExercise": {
          const src = this._exMap[d.id], n = s.exUsage?.[d.id]?.workouts || 0;
          this._openPicker(`Merge ${src.name} into`, async (into) => {
            const ok = await this._confirm(`Merge into ${this._exName(into)}?`,
              `Its history moves to ${this._exName(into)}. This can't be undone.`, "Merge");
            if (!ok) return;
            await this.ws("exercises/merge", { exercise_id: d.id, into });
            await this._exerciseRemoved(d.id);
            this._toast(`Merged into ${this._exName(into)}`);
          }, { exclude: d.id, noCreate: true });
          break;
        }
        case "deleteExercise": {
          const src = this._exMap[d.id], n = s.exUsage?.[d.id]?.workouts || 0;
          const ok = await this._confirm(`Delete ${src.name}?`,
            n ? `Its sets in ${n} workout${n === 1 ? "" : "s"} are deleted too.` : "This can't be undone.", "Delete", true);
          if (!ok) break;
          try { await this.ws("exercises/delete", { exercise_id: d.id }); }
          catch (err) { this._toast(err.message || String(err), true); break; }
          await this._exerciseRemoved(d.id);
          this._toast(`${src.name} deleted`);
          break;
        }
        case "newExercise": this._openExerciseForm(null, null, "Create"); break;
        case "myExercises": {
          const sh = { kind: "myExercises" };
          this._openSheet(sh);
          s.exUsage = await this.ws("exercises/usage");
          if (this._sheet === sh) this._renderSheet();
          break;
        }
        case "editExercise": this._openExerciseForm(this._exMap[d.id], null, "Save"); break;
        case "exerciseUnit": this._unitMenu(d.id, async () => { const sh = this._sheet; if (sh?.kind === "html") { sh.html = await this._sheetExerciseHtml(d.id); this._renderSheet(); } }); break;
        case "nxMuscle": {
          const x = this._sheet.ex, i = x.muscles.indexOf(d.m);
          if (i === -1) x.muscles.push(d.m); else x.muscles.splice(i, 1);
          this._renderSheet(); break;
        }
        case "saveExercise": {
          const sh = this._sheet, x = sh.ex;
          if (sh.quick) { const [, kind, equipment] = QUICK_TYPES[Number(x.qt || 0)]; Object.assign(x, { kind, equipment }); }
          const body = { name: x.name, kind: x.kind, measure: isCardio(x.kind) ? x.measure || "auto" : null, equipment: x.equipment, tier: Number(x.tier || 3), muscles: x.muscles };
          let ex;
          try {
            ex = x.id ? await this.ws("exercises/update", { exercise_id: x.id, changes: body }) : await this.ws("exercises/create", { exercise: body });
          } catch (err) { sh.error = err.message || String(err); this._renderSheet(); break; }
          this._storeExercise(ex);
          s.sheets.pop();
          // Lists behind the editor (My exercises, an exercise's page) show the new details.
          const under = this._sheet;
          if (under?.kind === "html" && under.html.includes(`data-id="${x.id}"`)) under.html = await this._sheetExerciseHtml(x.id);
          this._renderSheet(); this._render();
          if (sh.onSave) await sh.onSave(ex);
          this._toast(x.id ? "Exercise saved" : sh.quick ? `Added. Finish setup in Profile → Exercises.` : `${ex.name} created`);
          break;
        }
        case "exMenu": this._exerciseMenu(+d.e); break;
        case "setMenu": this._setMenu(+d.e, +d.s); break;
        case "addSet": {
          const ex = s.active.exercises[+d.e];
          const lastSet = [...ex.sets].reverse().find((x) => x.type !== "warmup");
          ex.sets.push(blankSet(lastSet && lastSet.type !== "working" ? lastSet.type : "working", lastSet));
          this._queueWorkoutSave(); this._render(); break;
        }
        case "usePrev": {
          const ex = s.active.exercises[+d.e];
          const prev = prevFor(s.last[ex.exercise_id], ex.sets, +d.s);
          if (!prev) break;
          Object.assign(ex.sets[+d.s], { weight: prev.weight, reps: prev.reps, duration_s: prev.duration_s, distance_m: prev.distance_m, count: prev.count ?? null });
          this._queueWorkoutSave(); this._render(); break;
        }
        case "toggleSet": {
          const x = s.active.exercises[+d.e].sets[+d.s];
          if (x.completed) { x.completed = false; x.rpe = null; x.completed_at = null; this._queueWorkoutSave(); this._render(); }
          else await this._completeSet(+d.e, +d.s);
          break;
        }
        case "restAdj": {
          const r = s.active?.rest; if (!r) break;
          const ends = r.ends_at + +d.d;
          if (ends <= now()) { this._setRest(null); break; }
          this._setRest({ ...r, ends_at: ends, total: Math.max(1, r.total + +d.d) }); break;
        }
        case "restSkip": this._setRest(null); break;

        /* templates */
        case "newTemplate": this._openSheet({ kind: "template", tpl: { name: "", exercises: [] } }); break;
        case "progressInfo": this._toast(d.why); break;
        case "muscleTap": s.muscleSel = s.muscleSel === d.m ? null : d.m; this._render(); break;
        case "carouselGo": {
          const track = el.closest("[data-carousel]")?.querySelector(".ctrack");
          track?.scrollTo({ left: +d.i * track.clientWidth, behavior: reducedMotion() ? "auto" : "smooth" });
          break;
        }
        case "tplMenu": {
          const t = s.templates.find((x) => x.id === d.id);
          if (!t) break;
          this._actionSheet(t.name, [
            { label: "Edit template", icon: "mdi:pencil", run: () => this._act("editTemplate", { dataset: { id: t.id } }) },
            { label: "Delete template", icon: "mdi:delete-outline", danger: true, run: () => this._act("deleteTemplate", { dataset: { id: t.id } }) },
          ]);
          break;
        }
        case "editTemplate": this._openSheet({ kind: "template", tpl: structuredClone(s.templates.find((t) => t.id === d.id)) }); break;
        case "deleteTemplate":
          if (!(await this._confirm("Delete template?", "Past workouts aren't affected.", "Delete", true))) break;
          await this.ws("templates/delete", { template_id: d.id });
          [s.templates, s.program] = await Promise.all([this.ws("templates/list"), this.ws("program/next")]); this._render(); break;
        case "tplAddExercise": {
          const tsh = this._sheet;
          this._openPicker("Add exercise", (id) => {
            tsh.tpl.exercises.push({ exercise_id: id, sets: [1, 2, 3].map(() => ({ type: "working", reps: 10, weight: null })) });
            this._renderSheet();
          });
          break;
        }
        case "tplRemove": this._sheet.tpl.exercises.splice(+d.i, 1); this._renderSheet(); break;
        case "tplSets": {
          const ex = this._sheet.tpl.exercises[+d.i];
          const warm = !!d.w;
          if (+d.d > 0) {
            const reps = ex.sets.find((x) => x.type !== "warmup")?.reps ?? 10;
            if (warm) ex.sets.unshift({ type: "warmup", reps: 10, weight: null });
            else ex.sets.push({ type: "working", reps, weight: null });
          } else {
            const idx = warm ? ex.sets.findIndex((x) => x.type === "warmup") : ex.sets.map((x) => x.type !== "warmup").lastIndexOf(true);
            if (idx >= 0) ex.sets.splice(idx, 1);
          }
          this._renderSheet(); break;
        }
        case "tplSave": {
          const t = this._sheet.tpl;
          t.name = this.shadowRoot.querySelector('[data-tpl="name"]').value;
          t.program = this.shadowRoot.querySelector('[data-tpl="program"]').value.trim() || null;
          await this.ws("templates/save", { template: t });
          [s.templates, s.program] = await Promise.all([this.ws("templates/list"), this.ws("program/next")]);
          this._closeSheet(); this._render(); this._toast("Template saved"); break;
        }

        /* nutrition */
        case "day": s.day = addDays(s.day, +d.d); s.food = await this.ws("food/day", { date: s.day }); this._render(); break;
        case "dayToday": s.day = localDate(); s.food = await this.ws("food/day", { date: s.day }); this._render(); break;
        case "addFood": await this._openAddFood(d.meal); break;
        case "foodMode": this._sheet.mode = d.mode; this._renderSheet(); break;
        case "waterCup": {
          // Tapping any empty glass fills the next one; tapping a full glass empties the last one.
          const w = s.food?.water;
          if (!w) break;
          const cups = +d.i < w.cups ? w.cups - 1 : w.cups + 1;
          const day = s.day;
          w.cups = cups; w.oz = cups * w.cup_oz; this._render();
          try {
            const res = await this.ws("water/set", { date: day, cups });
            if (s.food?.date === day) { s.food.water = res; this._render(); }
          } catch (err) { this._toast(err.message || "Couldn't save water", true); await this._reloadFood(); this._render(); }
          break;
        }
        case "toggleMeal": {
          s.mealOpen = s.mealOpen || {};
          s.mealOpen[`${s.day}|${d.meal}`] = !this._mealOpen(d.meal);
          this._render(); break;
        }
        case "toggleSettings": {
          try { localStorage.setItem("ha-health-settings-open", this._settingsOpen() ? "0" : "1"); } catch (_) { /* storage off */ }
          this._render(); break;
        }
        case "programPick": {
          const info = await this.ws("program/next");
          const cur = this._s.overview.profile.active_program || null;
          const set = async (name, label = name) => {
            await this.ws("profile/update", { changes: { active_program: name } });
            await this._refreshOverview(); s.program = await this.ws("program/next"); this._render();
            this._toast(name ? `${label} is your active program` : "No program: Start workout opens an empty workout");
          };
          const counts = Object.fromEntries(info.programs.map((n) => [n, (s.templates || []).filter((t) => (t.program || "").toLowerCase() === n.toLowerCase()).length]));
          const builtin = info.builtin_programs || [];
          this._actionSheet("Training program", [
            ...info.programs.map((n) => ({ label: n, sub: `Your templates · ${counts[n]} day${counts[n] === 1 ? "" : "s"}`, icon: "mdi:calendar-sync-outline",
              on: (cur || "").toLowerCase() === n.toLowerCase(), run: () => set(n) })),
            ...builtin.map((b) => ({ label: b.name, sub: `Built-in · ${b.templates.length} day${b.templates.length === 1 ? "" : "s"}${b.description ? ` · ${b.description}` : ""}`,
              icon: "mdi:star-four-points-outline", on: cur === b.key, run: () => set(b.key, b.name) })),
            { label: "No program", sub: "Start workout opens an empty workout", icon: "mdi:close-circle-outline", on: !cur, run: () => set(null) },
          ], info.programs.length || builtin.length ? "Start workout opens the program's day you've done least recently, so each one comes round in turn."
            : "No programs yet. Give some templates a program name in Workout → Templates → edit.");
          break;
        }
        case "toggleBarcode": {
          const on = !this._s.overview.profile.barcode_scanner;
          await this.ws("profile/update", { changes: { barcode_scanner: on } });
          await this._refreshOverview(); this._render();
          this._toast(on ? "Barcode scanner on. It's next to the search box in Add food" : "Barcode scanner off"); break;
        }
        case "scanFood": {
          const sh = this._sheet;
          const code = await this._getBarcode();
          if (!code) break;
          const res = await this.ws("food/barcode", { code });
          if (!res.code) { this._toast("That barcode didn't read correctly. Try typing the number", true); break; }
          if (res.food) {
            this._openSheet({ kind: "portion", food: res.food, amount: 1, unit: "serving", meal: sh.meal });
          } else {
            sh.mode = "custom"; sh.cform = { barcode: res.code }; this._renderSheet();
            this._toast("Not in the database yet. Save it as a new food and the next scan will find it");
          }
          break;
        }
        case "scanForCustom": {
          const sh = this._sheet;
          sh.cform = this._customFormValues();
          const code = await this._getBarcode();
          if (code) sh.cform.barcode = code;
          if (this._sheet === sh) this._renderSheet();
          break;
        }
        case "barcodeManual": {
          const sh = this._sheet; sh.done = true; s.sheets.pop(); this._renderSheet();
          sh.stop?.(); sh.resolve(await this._typeBarcode()); break;
        }
        case "barcodeSubmit": {
          const v = this.shadowRoot.querySelector("[data-barcode]")?.value || "";
          if (!/\d{6,}/.test(v.replace(/\D/g, ""))) { this._toast("Enter the digits under the barcode", true); break; }
          const sh = this._sheet; sh.done = true; s.sheets.pop(); this._renderSheet(); sh.resolve(v.replace(/\D/g, "")); break;
        }
        case "pickFood": {
          const sh = this._sheet;
          const pool = { recent: sh.recent, custom: sh.custom, rcustom: sh.results?.custom, results: sh.results?.results }[d.src];
          const food = pool[+d.i];
          const amount = d.src === "recent" && food.last_amount ? food.last_amount : 1;
          const unit = d.src === "recent" && food.last_unit ? food.last_unit : "serving";
          this._openSheet({ kind: "portion", food, amount, unit, meal: sh.meal });
          break;
        }
        case "logFood": {
          const sh = this._sheet, f = sh.food, p = portion(f, sh.amount, sh.unit);
          if (sh.editId) {
            await this.ws("food/update", { entry_id: sh.editId, changes: { amount: Number(sh.amount), unit: sh.unit, meal: sh.meal, ...p } });
          } else {
            await this.ws("food/log", { entry: {
              date: s.day, meal: sh.meal, food_id: f.food_id || f.id, name: f.name, brand: f.brand,
              amount: Number(sh.amount), unit: sh.unit, ...p,
              per_100g: f.per_100g, per_serving: f.per_serving, serving_qty: f.serving_qty, serving_unit: f.serving_unit, serving_g: f.serving_g,
            } });
          }
          s.sheets = []; await this._reloadFood(); this._render();
          this._toast(sh.editId ? "Entry updated" : `Added ${f.name}`); break;
        }
        case "editFood": {
          const e = s.food.entries.find((x) => x.id === d.id);
          // Rebuild a per-unit basis from the logged numbers so the amount can be rescaled.
          const per = {}; ["kcal", "protein", "fat", "carbs", "fiber"].forEach((k) => (per[k] = (e[k] || 0) / (e.amount || 1)));
          const food = { name: e.name, brand: e.brand, food_id: e.food_id };
          if (e.unit === "g") food.per_100g = Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v * 100]));
          else if (e.unit === "oz") food.per_100g = Object.fromEntries(Object.entries(per).map(([k, v]) => [k, (v / OZ_G) * 100]));
          else { food.per_serving = per; food.serving_g = e.grams && e.amount ? e.grams / e.amount : null; }
          this._openSheet({ kind: "portion", food, amount: e.amount, unit: e.unit === "quick" ? "serving" : e.unit, meal: e.meal, editId: e.id });
          break;
        }
        case "deleteFood":
          await this.ws("food/delete", { entry_id: d.id });
          s.sheets = []; await this._reloadFood(); this._render(); this._toast("Entry deleted"); break;
        case "quickAdd": {
          const get = (k) => this.shadowRoot.querySelector(`[data-q="${k}"]`)?.value;
          if (!num(get("kcal")) && !num(get("protein")) && !num(get("carbs")) && !num(get("fat"))) { this._toast("Enter at least calories", true); break; }
          await this.ws("food/log", { entry: { date: s.day, meal: this._sheet.meal, name: get("name") || "Quick add", amount: 1, unit: "quick",
            kcal: num(get("kcal")) || 0, protein: num(get("protein")) || 0, carbs: num(get("carbs")) || 0, fat: num(get("fat")) || 0, fiber: num(get("fiber")) || 0, remember: false } });
          s.sheets = []; await this._reloadFood(); this._render(); this._toast("Added"); break;
        }
        case "createCustomFood": {
          const get = (k) => this.shadowRoot.querySelector(`[data-c="${k}"]`)?.value;
          const food = await this.ws("food/custom/create", { food: {
            name: get("name"), brand: get("brand") || null, serving_qty: num(get("serving_qty")) || 1, serving_unit: get("serving_unit") || "serving",
            serving_g: num(get("serving_g")), kcal: num(get("kcal")) || 0, protein: num(get("protein")) || 0, carbs: num(get("carbs")) || 0, fat: num(get("fat")) || 0, fiber: num(get("fiber")) || 0,
            barcode: (get("barcode") || "").trim() || null,
          } });
          const sh = this._sheet; sh.custom = [food, ...(sh.custom || [])]; sh.mode = "search"; sh.cform = null;
          this._openSheet({ kind: "portion", food, amount: 1, unit: "serving", meal: sh.meal });
          break;
        }

        /* profile */
        case "openVital": {
          const sh = { kind: "vital", type: d.type, list: null };
          this._openSheet(sh);
          sh.list = await this.ws("vitals/list", { vital_type: d.type, limit: 30 });
          if (this._sheet === sh) this._renderSheet();
          break;
        }
        case "saveVital": {
          const sh = this._sheet, u = this._units;
          const get = (k) => this.shadowRoot.querySelector(`[data-v="${k}"]`)?.value;
          const values = {};
          if (sh.type === "weight") values.value = u.wIn(get("value"));
          else if (sh.type === "height") values.value = u.imp ? ((num(get("ft")) || 0) * 12 + (num(get("in")) || 0)) * 2.54 : num(get("value"));
          else if (sh.type === "blood_pressure") { values.systolic = num(get("systolic")); values.diastolic = num(get("diastolic")); }
          else values.value = num(get("value"));
          if (Object.values(values).some((v) => v == null || isNaN(v) || v === 0)) { this._toast("Please enter a value", true); break; }
          const when = get("when");
          await this.ws("vitals/log", { vital_type: sh.type, values, recorded_at: when ? new Date(when).toISOString() : undefined, note: get("note") || null });
          s.sheets = []; await this._loadTab(); this._render(); this._toast(`${VITALS[sh.type].label} saved`); break;
        }
        case "deleteVital": {
          if (!(await this._confirm("Delete entry?", "This health stat entry will be removed.", "Delete", true))) break;
          await this.ws("vitals/delete", { vital_id: d.id });
          const sh = this._sheet; sh.list = sh.list.filter((x) => x.id !== d.id);
          await this._loadTab(); this._render(); break;
        }
        case "stepsInfo": {
          const st = s.overview.steps || {};
          const rows = Object.entries(st.history || {}).reverse().map(([d, v]) => `<div class="histrow row between"><span>${fmtDate(d + "T12:00:00")}</span><b>${r0(v)}</b></div>`).join("");
          this._openSheet({ kind: "html", html: `<h2>${icon("mdi:walk")} Steps</h2>
            <div class="egrid"><div><div class="muted small">Today</div><div class="big">${st.today != null ? r0(st.today) : "–"}</div></div>
            <div><div class="muted small">14-day avg</div><div class="big">${st.avg != null ? r0(st.avg) : "–"}</div></div>
            <div><div class="muted small">Used for calories</div><div class="big">${r0(st.used)}</div></div></div>
            <p class="muted small">${st.sensor ? (st.source === "tracked" ? "Maintenance calories use your tracked average." : `Maintenance calories use the steps from setup until 3 days are tracked (${st.days} so far).`) : "No step counter connected. Pick one in Profile → Phone, rest timer & Apple Health."}</p>
            ${rows ? `<h3>Recent days</h3>${rows}` : ""}` });
          break;
        }
        case "importOpen": {
          const st = await this.ws("import/status", { source: "strong" });
          this._openSheet({ kind: "import", result: null, imported: st.count });
          break;
        }
        case "importRun": {
          const sh = this._sheet;
          sh.busy = `Importing ${sh.result.new_workouts} workouts…`; this._renderSheet();
          sh.result = await this.ws("import/strong", { csv: sh.csv, dry_run: false });
          sh.busy = null; sh.imported += sh.result.new_workouts;
          s.workouts = null; s.records = null; s.last = {};
          await this._refreshOverview(); this._renderSheet(); this._render();
          break;
        }
        case "importUndo": {
          const sh = this._sheet;
          if (!(await this._confirm("Remove imported workouts?", `This deletes the ${sh.imported} workouts that came from Strong. Workouts you logged in Health Assistant aren't touched.`, "Remove", true))) break;
          const r = await this.ws("import/undo", { source: "strong" });
          sh.imported = 0; sh.result = null;
          s.workouts = null; s.records = null; s.last = {};
          await this._refreshOverview(); this._renderSheet(); this._render();
          this._toast(`Removed ${r.removed} imported workouts`); break;
        }
        case "editProfile": this._openSheet({ kind: "profile" }); break;
        case "editTargets": this._openSheet({ kind: "targets" }); this._updateMacroKcal(); break;
        case "saveTargets": case "resetTargets": {
          const keys = ["calorie_target_override", "protein_override_g", "carbs_override_g", "fat_override_g"];
          const changes = {};
          keys.forEach((k) => (changes[k] = action === "resetTargets" ? null : num(this.shadowRoot.querySelector(`[data-t="${k}"]`).value)));
          if (changes.calorie_target_override && !(await this._deficitOk(s.overview.energy.maintenance - changes.calorie_target_override))) break;
          await this.ws("profile/update", { changes });
          s.sheets = []; await this._loadAll(); this._render(); this._toast(action === "resetTargets" ? "Using calculated targets" : "Targets saved"); break;
        }
        case "linkUser": {
          const [users, profiles] = await Promise.all([this.ws("users"), this.ws("profiles")]);
          const cur = profiles.find((p) => p.id === s.profileId);
          const taken = Object.fromEntries(profiles.filter((p) => p.user_id && p.id !== s.profileId).map((p) => [p.user_id, p.name]));
          const link = async (uid) => {
            await this.ws("profile/link", { profile_id: s.profileId, user_id: uid });
            s.profiles = await this.ws("profiles"); this._render(); this._toast("Saved");
          };
          this._actionSheet("Who is this profile for?", [
            ...users.map((u) => ({ label: u.name, sub: taken[u.id] ? `Already has a profile: ${taken[u.id]}` : "",
              on: cur?.user_id === u.id, icon: "mdi:account-outline",
              run: () => (taken[u.id] ? this._toast(`${u.name} already has a profile`, true) : link(u.id)) })),
            { label: "Not linked", sub: "Only admins can open it", on: !cur?.user_id, icon: "mdi:account-off-outline", run: () => link(null) },
          ], "They'll see this profile when they open Health. Other non-admin users can't see it.");
          break;
        }
        case "workoutSettings": {
          const sh = { kind: "workoutSettings", targets: null, sensors: [] };
          this._openSheet(sh);
          [sh.targets, sh.sensors] = await Promise.all([this.ws("notify/targets"), this.ws("steps/sensors")]);
          if (this._sheet === sh) this._renderSheet();
          break;
        }
        case "testLive": {
          const svc = this.shadowRoot.querySelector('[data-ws="live_activity_notify"]').value;
          if (!svc) { this._toast("Pick your phone first", true); break; }
          const r = await this.ws("live/test", { service: svc });
          this._toast(`Test sent to ${r.sent_to}. Check your Lock Screen`); break;
        }
        case "testSound": {
          const svc = this.shadowRoot.querySelector('[data-ws="live_activity_notify"]').value;
          const sound = this.shadowRoot.querySelector('[data-ws="rest_sound"]').value;
          if (!svc) { this._toast("Pick your phone first", true); break; }
          if (sound === "off") { this._toast("The sound is off. Pick Chime or iPhone default first", true); break; }
          const r = await this.ws("live/test_sound", { service: svc, sound });
          this._toast(`Sound sent to ${r.sent_to}`); break;
        }
        case "saveWorkoutSettings": {
          const el = (k) => this.shadowRoot.querySelector(`[data-ws="${k}"]`);
          const get = (k) => el(k).value;
          await this.ws("profile/update", { changes: {
            rest_default_s: Number(get("rest_default_s")), live_activity_notify: get("live_activity_notify") || null,
            rest_sound: get("rest_sound"),
            steps_sensor: get("steps_sensor") || null, apple_health_export: el("apple_health_export").checked,
            apple_health_shortcut: get("apple_health_shortcut").trim() || null,
          } });
          s.sheets = []; await this._refreshOverview(); this._render(); this._toast("Saved"); break;
        }
        case "saveProfile": {
          const get = (k) => this.shadowRoot.querySelector(`[data-p="${k}"]`)?.value;
          const nu = new Units(this._units.imp ? "imperial" : "metric");
          const changes = {
            name: get("name"), units: get("units"), sex: get("sex"), age: num(get("age")),
            target_weight_kg: nu.wIn(get("target")), daily_steps: num(get("steps")), lifting_days: num(get("lift")),
            goal_rate_kg_week: nu.wIn(get("rate")),
            workouts_per_week: get("wpw") === "" ? null : Math.max(0, Math.min(14, num(get("wpw")) ?? 0)),
          };
          const curH = s.overview.latest.height?.value ?? s.overview.profile.height_cm;
          const h = nu.imp ? ((num(get("ft")) || 0) * 12 + (num(get("in")) || 0)) * 2.54 : num(get("cm"));
          if (h && Math.abs(h - curH) > 0.6) changes.height_cm = Math.round(h * 10) / 10;
          const losing = (s.overview.latest.weight?.value ?? 0) - changes.target_weight_kg >= 0.5;
          if (losing && !s.overview.profile.calorie_target_override
              && !(await this._deficitOk((changes.goal_rate_kg_week || 0) * 7700 / 7))) break;
          if (s.overview.energy?.lifting?.active) delete changes.lifting_days;
          if (s.overview.energy?.steps_source === "tracked") delete changes.daily_steps;
          await this.ws("profile/update", { changes });
          s.sheets = []; await this._loadAll(); this._render(); this._toast("Profile saved"); break;
        }
      }
    } catch (err) {
      console.error(err);
      this._toast(err.message || String(err), true);
    }
  }

  _updateMacroKcal() {
    const el = this.shadowRoot.getElementById("macrokcal");
    if (!el) return;
    const e = this._s.overview.energy;
    const auto = e.macros_auto || {};
    const field = (k) => num(this.shadowRoot.querySelector(`[data-t="${k}"]`)?.value);
    const kc = field("calorie_target_override") ?? e.target_auto;
    const p = field("protein_override_g") ?? auto.protein_g;
    const f = field("fat_override_g") ?? (field("calorie_target_override") ? kc * 0.25 / 9 : auto.fat_g);
    const c = field("carbs_override_g");
    el.textContent = c != null
      ? `These macros add up to ${r0(p * 4 + c * 4 + f * 9)} kcal (target ${r0(kc)}).`
      : `Carbs will fill the rest: about ${r0(Math.max(0, (kc - p * 4 - f * 9) / 4))} g.`;
  }

  _onInput(e) {
    const t = e.target, d = t.dataset, s = this._s;
    if (d.set !== undefined && s.active) {
      const ex = s.active.exercises[+d.e];
      const x = ex.sets[+d.s];
      const v = t.value;
      const u = this._units;
      const restoring = t.dataset.restore === "1";
      delete t.dataset.restore;
      // A number typed into a set fills down into the later sets of this exercise, except
      // sets already done and any number you typed there yourself. Warm-ups neither fill
      // down nor get filled.
      const fillDown = (field, display) => {
        if (restoring) return;
        (x.typed ||= {})[field] = true;
        if (x.type === "warmup") return;
        ex.sets.forEach((y, j) => {
          if (j <= +d.s || y.completed || y.type === "warmup" || y.typed?.[field]) return;
          y[field] = x[field];
          const inp = this.shadowRoot.querySelector(`input[data-set="${d.set}"][data-e="${d.e}"][data-s="${j}"]`);
          if (inp && inp !== t) inp.value = display(y[field]);
        });
      };
      if (d.set === "weight") { x.weight = u.wIn(v); fillDown("weight", () => v); }
      else if (d.set === "reps") { x.reps = v === "" ? null : parseInt(v, 10); fillDown("reps", (n) => n ?? ""); }
      else if (d.set === "time") { x.duration_s = parseTime(v); fillDown("duration_s", (n) => (n == null ? "" : fmtDur(n))); }
      else if (d.set === "measure") {
        const ms = u.measure(this._exMap[ex.exercise_id]);
        if (ms.type === "distance") { x.distance_m = ms.in(v); fillDown("distance_m", () => v); }
        else if (ms.type === "count") { x.count = ms.in(v); fillDown("count", () => v); }
      }
      this._queueWorkoutSave();
    } else if (d.nx !== undefined && this._sheet?.kind === "exerciseForm") {
      this._sheet.ex[d.nx] = t.value;
      // Changing what it tracks shows or hides the unit and calorie fields.
      if (d.nx === "kind") { this._sheet.ex.measure = isCardio(t.value) ? this._sheet.ex.measure || "auto" : null; this._renderSheet(); }
    } else if (d.exnote !== undefined && s.active) {
      const ex = s.active.exercises[+d.exnote];
      if (ex) { ex.notes = t.value; this._queueWorkoutSave(); }
    } else if (d.wfield && s.active) {
      s.active[d.wfield] = t.value; this._queueWorkoutSave();
    } else if (d.input === "foodSearch") {
      const sh = this._sheet; sh.query = t.value;
      clearTimeout(this._searchT);
      if (!sh.query.trim()) { sh.results = null; this._updateFoodResults(); return; }
      sh.searching = true;
      this._searchT = setTimeout(async () => {
        const q = sh.query;
        try {
          const res = await this.ws("food/search", { query: q, limit: 30 });
          if (sh.query === q) { sh.results = res; sh.searching = false; this._updateFoodResults(); }
        } catch (err) { this._toast(err.message, true); }
      }, 250);
    } else if (d.input === "portionAmount") {
      const sh = this._sheet; sh.amount = t.value;
      this.shadowRoot.getElementById("nutri").innerHTML = this._nutriHtml(portion(sh.food, sh.amount, sh.unit));
    } else if (d.input === "recSearch") {
      s.recQuery = t.value;
      const box = this.shadowRoot.getElementById("reclist");
      if (box) box.innerHTML = this._recordList();
    } else if (d.input === "exSearch") {
      this._sheet.query = t.value;
      this.shadowRoot.getElementById("exlist").innerHTML = this._pickerList(this._sheet);
    } else if (d.tplreps !== undefined) {
      this._sheet.tpl.exercises[+d.tplreps].sets.forEach((x) => { if (x.type !== "warmup") x.reps = num(t.value); });
    } else if (d.t !== undefined) {
      this._updateMacroKcal();
    }
  }

  _updateFoodResults() {
    const el = this.shadowRoot.getElementById("foodresults");
    if (el) el.innerHTML = this._foodResults(this._sheet);
  }

  async _onChange(e) {
    const t = e.target, d = t.dataset, s = this._s;
    if (d.change === "portionUnit") {
      const sh = this._sheet, f = sh.food;
      const g = portion(f, sh.amount, sh.unit).grams;
      if (g) sh.amount = t.value === "g" ? Math.round(g) : t.value === "oz" ? Math.round((g / OZ_G) * 10) / 10 : Math.round((g / (f.serving_g || 100)) * 100) / 100;
      sh.unit = t.value; this._renderSheet();
    } else if (d.change === "portionMeal") this._sheet.meal = t.value;
    else if (d.change === "importFile") {
      const sh = this._sheet, file = t.files?.[0];
      if (!file) return;
      sh.busy = `Reading ${file.name}…`; sh.error = null; this._renderSheet();
      try {
        sh.csv = await file.text();
        sh.result = await this.ws("import/strong", { csv: sh.csv, dry_run: true });
      } catch (err) { sh.error = err.message || String(err); }
      sh.busy = null; this._renderSheet();
    }
    else if (d.change === "profile") {
      s.profileId = t.value; try { sessionStorage.setItem("ha-health-profile", t.value); } catch (_) { /* storage off */ }
      s.workouts = null; s.records = null; s.last = {}; s.loading = true; this._render();
      await this._loadAll(); s.loading = false; this._render();
    }
  }
}

/* ------------------------------------------------------------- charts */
function ringChart(value, target) {
  const R = 52, C = 2 * Math.PI * R;
  const pct = target ? Math.min(1, value / target) : 0;
  const over = target && value > target;
  return `<svg viewBox="0 0 120 120" class="ring"><circle cx="60" cy="60" r="${R}" class="ringbg"/>
    <circle cx="60" cy="60" r="${R}" class="ringfg ${over ? "over" : ""}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" transform="rotate(-90 60 60)"/></svg>`;
}

/* --- Line charts drawn at the box's real pixel size (never stretched), redrawn on resize.
   Rounded y-axis ticks, date labels that never collide, the latest value called out. */
function niceNum(x, round) {
  const e = Math.floor(Math.log10(x)), f = x / 10 ** e;
  const nf = round ? (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) : (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10);
  return nf * 10 ** e;
}
function niceScale(min, max, ticks = 4) {
  if (!(max > min)) { const d = Math.abs(min) * 0.05 || 1; min -= d; max += d; }
  const step = niceNum(niceNum(max - min, false) / (ticks - 1), true);
  return { lo: Math.floor(min / step) * step, hi: Math.ceil(max / step) * step, step };
}
let CHART_SEQ = 0;
/* Motion helpers. project(): where a flick would come to rest (Apple's deceleration formula).
   rubberband(): resistance past an edge. reducedMotion(): the user's system setting. */
const project = (vPerSec, rate = 0.998) => ((vPerSec / 1000) * rate) / (1 - rate);
const rubberband = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/**
 * spec: { points: [{x: ms, y, tip?}], height, fmt(y) for labels, xDomain?: [t0, t1],
 *         target?: {y, label}, best?: true (mark the highest point), floor0?: false }
 */
function svgLineChart(spec, W) {
  const H = spec.height || 150, pts = spec.points, fmt = spec.fmt || ((v) => String(Math.round(v * 10) / 10));
  if (!pts.length || W < 60) return "";
  const id = `c${++CHART_SEQ}`;
  const ys = pts.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  const t = spec.target;
  // Show the goal line only if it fits without flattening your data.
  const span = max - min || Math.abs(max) * 0.05 || 1;
  const showTarget = t && t.y >= min - span * 1.5 && t.y <= max + span * 1.5;
  if (showTarget) { min = Math.min(min, t.y); max = Math.max(max, t.y); }
  const padY = (max - min) * 0.06;
  const sc = niceScale(Math.max(spec.floor0 === false ? -Infinity : 0, min - padY), max + padY, H >= 140 ? 4 : 3);
  const ticks = [];
  for (let v = sc.lo; v <= sc.hi + sc.step / 2; v += sc.step) ticks.push(v);
  const dec = sc.step < 1 ? (sc.step < 0.1 ? 2 : 1) : 0;
  const tickLabel = (v) => v.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const PL = Math.max(...ticks.map((v) => tickLabel(v).length)) * 6.6 + 12, PR = 14, PT = 16, PB = 24;
  const [t0, t1] = spec.xDomain || [pts[0].x, pts[pts.length - 1].x];
  const pw = W - PL - PR, ph = H - PT - PB;
  const sx = (x) => PL + (t1 > t0 ? ((x - t0) / (t1 - t0)) * pw : pw / 2);
  const sy = (y) => PT + (1 - (y - sc.lo) / (sc.hi - sc.lo || 1)) * ph;
  const grid = ticks.map((v) => `<line x1="${PL}" x2="${W - PR}" y1="${sy(v).toFixed(1)}" y2="${sy(v).toFixed(1)}" class="cg"/>
    <text x="${PL - 8}" y="${(sy(v) + 3.5).toFixed(1)}" class="cl" text-anchor="end">${tickLabel(v)}</text>`).join("");
  // Dates: as many as fit (about one per 80 px), evenly spaced, the ends anchored inside.
  const span_ms = t1 - t0, yearly = span_ms > 300 * 864e5;
  const dfmt = (ms) => new Date(ms).toLocaleDateString(undefined, yearly ? { month: "short", year: "2-digit" } : { month: "short", day: "numeric" });
  const nx = span_ms > 0 ? Math.max(2, Math.min(5, Math.floor(pw / 80))) : 1;
  const xl = Array.from({ length: nx }, (_, i) => {
    const ms = nx === 1 ? t0 : t0 + (span_ms * i) / (nx - 1);
    const anchor = nx === 1 ? "middle" : i === 0 ? "start" : i === nx - 1 ? "end" : "middle";
    return `<text x="${sx(ms).toFixed(1)}" y="${H - 6}" class="cl" text-anchor="${anchor}">${dfmt(ms)}</text>`;
  }).join("");
  const line = pts.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
  const base = (PT + ph).toFixed(1);
  const area = pts.length > 1 ? `<path d="${line}L${sx(pts[pts.length - 1].x).toFixed(1)},${base}L${sx(pts[0].x).toFixed(1)},${base}Z" fill="url(#${id}g)"/>` : "";
  const best = spec.best ? pts.reduce((a, b) => (b.y > a.y ? b : a)) : null;
  const last = pts[pts.length - 1];
  const dots = (pts.length <= 40 ? pts : [last]).map((p) => {
    const cls = p === best ? "cd best" : p === last ? "cd last" : "cd";
    return `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="${p === last || p === best ? 4.5 : 2.6}" class="${cls}">${p.tip ? `<title>${p.tip}</title>` : ""}</circle>`;
  }).join("");
  // Latest value in a small label above its dot (below if it would leave the chart).
  const lv = fmt(last.y), lw = lv.length * 6.8 + 12;
  let lx = Math.min(Math.max(sx(last.x) - lw / 2, PL), W - PR - lw + 6);
  let ly = sy(last.y) - 24; if (ly < 1) ly = sy(last.y) + 10;
  const callout = `<g class="cv"><rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="17" rx="8.5"/><text x="${(lx + lw / 2).toFixed(1)}" y="${(ly + 12.5).toFixed(1)}" text-anchor="middle">${lv}</text></g>`;
  const goal = showTarget ? `<line x1="${PL}" x2="${W - PR}" y1="${sy(t.y).toFixed(1)}" y2="${sy(t.y).toFixed(1)}" class="ct"/>
    <text x="${W - PR}" y="${(sy(t.y) - 5).toFixed(1)}" class="ctl" text-anchor="end">${t.label || ""}</text>` : "";
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="lchart" role="img">
    <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--chart-color)" stop-opacity=".28"/><stop offset="1" stop-color="var(--chart-color)" stop-opacity="0"/></linearGradient></defs>
    ${grid}${goal}${area}<path d="${line}" class="cline"/>${dots}${callout}${xl}</svg>`;
}
const CHART_CSS = `
.chartbox { width:100%; position:relative; margin:8px 0 4px; --chart-color: var(--primary-color, #03a9f4); }
.lchart { display:block; overflow:visible; font-variant-numeric:tabular-nums; }
.lchart .cg { stroke: var(--divider-color, rgba(0,0,0,.12)); stroke-width:1; stroke-dasharray:2 3; }
.lchart .cl { font-size:11px; fill: var(--secondary-text-color, #727272); }
.lchart .cline { fill:none; stroke: var(--chart-color); stroke-width:2.4; stroke-linejoin:round; stroke-linecap:round; }
.lchart .cd { fill: var(--card-background-color, #fff); stroke: var(--chart-color); stroke-width:2; }
.lchart .cd.last { fill: var(--chart-color); stroke: var(--card-background-color, #fff); stroke-width:2; }
.lchart .cd.best { fill:#ffcc00; stroke:#ff9500; }
.lchart .cv rect { fill: var(--chart-color); } .lchart .cv text { font-size:11px; font-weight:600; fill:#fff; }
.lchart .ct { stroke:#34c759; stroke-width:1.5; stroke-dasharray:5 4; } .lchart .ctl { font-size:11px; font-weight:600; fill:#248a3d; }
`;

/** A chart placeholder; the panel draws it once it knows the box's width (see _hydrateCharts). */
const CHART_SPECS = new Map();
function lineChart(points, opts = {}) {
  const key = `k${++CHART_SEQ}`;
  CHART_SPECS.set(key, { points, ...opts });
  return `<div class="chartbox" data-chart="${key}" style="height:${opts.height || 150}px"></div>`;
}

/* ================================================================= styles */
const STYLES = `
:host { display:block; height:100%; overflow:hidden; --hp-accent: var(--primary-color, #03a9f4); --hp-good:#34c759; --hp-bad: var(--error-color, #ff3b30);
  --hp-card: var(--ha-card-background, var(--card-background-color, #fff)); --hp-text: var(--primary-text-color, #212121); --hp-muted: var(--secondary-text-color, #727272);
  --hp-line: var(--divider-color, rgba(0,0,0,.12)); --hp-bg: var(--primary-background-color, #f2f2f7); --hp-fill: color-mix(in srgb, var(--hp-text) 6%, transparent);
  --hp-radius: 14px; --warm:#f5b400; --drop:#8e5cd9; --fail:#ff3b30; --neg:#0a84a8;
  color: var(--hp-text); font: 15px/1.35 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif; -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust:100%; }
* { box-sizing:border-box; }
button { font:inherit; color:inherit; background:none; border:0; cursor:pointer; padding:0; touch-action:manipulation; }
input, select, textarea { font:inherit; font-size:16px; color:var(--hp-text); background:var(--hp-fill); border:1px solid transparent; border-radius:10px; padding:10px 12px; width:100%; }
input:focus, select:focus, textarea:focus { outline:none; border-color:var(--hp-accent); background:var(--hp-card); }
input::placeholder { color:var(--hp-muted); opacity:.7; }
ha-icon { --mdc-icon-size: 20px; display:inline-flex; vertical-align:middle; }
h1 { font-size:1.9rem; font-weight:700; margin:0; letter-spacing:-.02em; }
h2 { margin:0 0 4px; font-size:1.25rem; font-weight:650; } h3 { margin:14px 0 8px; font-size:1rem; font-weight:600; }

/* ---------- shell ---------- */
.app { display:flex; flex-direction:column; height:100vh; height:100dvh; background:var(--hp-bg); position:relative; overflow:hidden; }
/* Phones: pin the app to the visible screen so only the content scrolls, never the page. */
.app.narrow { position:fixed; left:0; right:0; top:var(--vvtop, 0px); height:var(--vvh, 100dvh); overscroll-behavior:none; }
.app.narrow.kb .bottomnav { display:none; }
main { flex:1 1 auto; min-height:0; overflow-y:auto; -webkit-overflow-scrolling:touch; overscroll-behavior-y:contain; }
.wrap { max-width:720px; margin:0 auto; padding:16px 16px 28px; }
.wrap.widewrap { max-width:1180px; }
.narrow .wrap { padding:calc(10px + env(safe-area-inset-top)) 12px 20px; min-height:calc(100% + 1px); }
/* ^ Keeps the content area scrollable even when a page is nearly empty. Otherwise iOS
   hands the swipe to the page behind the panel, which bounces the whole app. */
.top { display:flex; align-items:center; gap:8px; padding:0 16px; height:56px; flex:0 0 auto; background:var(--app-header-background-color, var(--hp-card)); color:var(--app-header-text-color, var(--hp-text)); border-bottom:1px solid var(--hp-line); }
.narrow .top { display:none; }
.title { display:flex; align-items:center; gap:8px; font-size:1.2rem; font-weight:500; }
.brand { --mdc-icon-size:24px; }
.spacer { flex:1; }
.profilesel { width:auto; padding:6px 28px 6px 10px; font-size:14px; }
.top .profilesel { background:transparent; color:inherit; border:1px solid color-mix(in srgb, currentColor 30%, transparent); }
.topnav { display:flex; gap:4px; margin-left:12px; }
.topnav .navbtn { display:flex; align-items:center; gap:6px; padding:7px 14px; border-radius:18px; opacity:.75; }
.topnav .navbtn:hover { opacity:1; background:color-mix(in srgb, currentColor 10%, transparent); }
.topnav .navbtn.on { opacity:1; background:color-mix(in srgb, currentColor 16%, transparent); font-weight:600; }
.topnav .navbtn.center { opacity:1; background:var(--hp-accent); color:var(--text-primary-color,#fff); }
.pagehead { display:none; align-items:center; justify-content:space-between; gap:8px; margin:6px 4px 12px; }
.narrow .pagehead { display:flex; }

/* bottom tab bar (phones) */
.bottomnav { display:none; flex:0 0 auto; grid-template-columns:repeat(5,1fr); align-items:end;
  background:color-mix(in srgb, var(--hp-card) 92%, transparent); -webkit-backdrop-filter:saturate(180%) blur(20px); backdrop-filter:saturate(180%) blur(20px);
  border-top:.5px solid var(--hp-line); padding:4px 0 max(6px, env(safe-area-inset-bottom)); }
.narrow .bottomnav { display:grid; }
.bottomnav .navbtn { display:flex; flex-direction:column; align-items:center; gap:2px; padding:2px 0; color:var(--hp-muted); font-size:10px; font-weight:500; min-height:46px; justify-content:flex-end; }
.bottomnav .navbtn ha-icon { --mdc-icon-size:25px; }
.bottomnav .navbtn.on { color:var(--hp-accent); }
.bottomnav .navbtn.center .navicon { width:44px; height:44px; margin-top:-10px; border-radius:50%; background:var(--hp-accent); color:var(--text-primary-color,#fff); display:flex; align-items:center; justify-content:center; box-shadow:0 3px 10px color-mix(in srgb, var(--hp-accent) 40%, transparent); }
.bottomnav .navbtn.center ha-icon { --mdc-icon-size:26px; }
.bottomnav .navbtn.center .navlabel { font-variant-numeric:tabular-nums; }
.navlabel { white-space:nowrap; }

/* ---------- common ---------- */
.card { display:block; width:100%; text-align:left; background:var(--hp-card); border-radius:var(--hp-radius); padding:14px; margin-bottom:12px; box-shadow:var(--ha-card-box-shadow, none); border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color, var(--hp-line)); }
.card.empty { text-align:center; padding:28px 16px; } .card.empty p { color:var(--hp-muted); }
.card.warn { border-color:#ff9500; color:#c46a00; }
.empty { text-align:center; color:var(--hp-muted); padding:24px; }
.bigicon { --mdc-icon-size:44px; color:var(--hp-accent); margin-bottom:6px; }
.row { display:flex; align-items:center; gap:8px; } .between { justify-content:space-between; }
.muted { color:var(--hp-muted); } .small { font-size:.85rem; } .xsmall { font-size:.72rem; } .center { text-align:center; } .right { text-align:right; }
.big { font-size:1.45rem; font-weight:650; line-height:1.15; font-variant-numeric:tabular-nums; } .big small { font-size:.85rem; font-weight:400; color:var(--hp-muted); }
.accent { color:var(--hp-accent); }
.section { margin:20px 4px 8px; } .row.section h3 { margin:0; }
.btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:9px 16px; border-radius:12px; background:var(--hp-fill); font-weight:600; min-height:42px; }
.btn.primary { background:var(--hp-accent); color:var(--text-primary-color,#fff); }
.btn.soft { background:var(--hp-fill); color:var(--hp-text); }
.btn.danger { color:var(--hp-bad); }
.btn.ghost { background:transparent; color:var(--hp-accent); } .btn.ghost.danger { color:var(--hp-bad); }
.btn.full { width:100%; margin-top:8px; } .btn.big { min-height:50px; font-size:1.02rem; } .btn.sm { padding:4px 12px; min-height:32px; font-size:.85rem; border-radius:16px; }
.iconbtn { width:40px; height:40px; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; flex:0 0 auto; }
.iconbtn:active, .iconbtn:hover { background:var(--hp-fill); }
.iconbtn.sm { width:32px; height:32px; }
.iconbtn[disabled] { opacity:.3; }
.linklike { text-align:left; }
.observed p { margin:.5em 0; }
.sectiontoggle { display:flex; align-items:center; gap:8px; width:100%; text-align:left; color:inherit; font:inherit; background:none; border:0; cursor:pointer; margin:22px 0 8px; padding:4px 4px; }
.sectiontoggle h3 { margin:0; } .sectiontoggle ha-icon { margin-left:auto; --mdc-icon-size:22px; }
.sectiontoggle .muted { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
.card.list.hidden { display:none; }
.tplname { display:flex; align-items:center; gap:6px; flex-wrap:wrap; min-width:0; }
.hero .linklike { display:block; margin:8px auto 0; color:var(--hp-accent); }
.pill { font-size:.72rem; font-weight:600; padding:2px 9px; border-radius:999px; background:var(--hp-fill); color:var(--hp-muted); white-space:nowrap; }
.pill.positive { background:color-mix(in srgb, #34c759 18%, transparent); color:#248a3d; }
.pill.warn { background:color-mix(in srgb, #ff9500 18%, transparent); color:#c26c00; }
.pill.checkin { background:color-mix(in srgb, #ff9500 18%, transparent); color:#c26c00; }
.lessons { display:flex; flex-direction:column; gap:8px; }
.card.lesson { display:flex; align-items:center; gap:10px; text-align:left; width:100%; margin:0; cursor:pointer; color:inherit; font:inherit; }
.card.lesson .lmain { flex:1; display:flex; flex-direction:column; gap:2px; }
.backlink { padding-left:0; margin-bottom:6px; }
.article { line-height:1.55; overflow-wrap:anywhere; }
.article h1 { font-size:1.6rem; margin:.1em 0 .5em; line-height:1.2; } .article h2 { font-size:1.3rem; margin:1.2em 0 .4em; }
.article h3 { font-size:1.1rem; margin:1.1em 0 .3em; } .article h4, .article h5, .article h6 { font-size:1rem; margin:1em 0 .3em; }
.article p { margin:.6em 0; } .article ul, .article ol { margin:.6em 0; padding-left:1.4em; } .article li { margin:.25em 0; }
.article li.task { list-style:none; margin-left:-1.2em; }
.article img { max-width:100%; height:auto; border-radius:10px; display:block; margin:.8em auto; }
.article a { color:var(--hp-accent); }
.article blockquote { margin:.8em 0; padding:.2em 0 .2em 12px; border-left:3px solid var(--hp-accent); color:var(--hp-muted); }
.article code { background:var(--hp-fill); padding:1px 5px; border-radius:5px; font-size:.9em; }
.article pre { background:var(--hp-fill); padding:10px 12px; border-radius:10px; overflow-x:auto; } .article pre code { background:none; padding:0; }
.article hr { border:0; border-top:1px solid var(--hp-line); margin:1.2em 0; }
.article .mdtable { overflow-x:auto; margin:.8em 0; } .article table { border-collapse:collapse; width:100%; font-size:.92em; }
.article th, .article td { border-bottom:1px solid var(--hp-line); padding:6px 8px; text-align:left; } .article th { font-weight:600; }
.learnrow { display:flex; gap:10px; align-items:flex-start; padding:8px 0; }
.learnrow + .learnrow { border-top:1px solid var(--hp-line); }
.learnrow > ha-icon { flex:0 0 auto; margin-top:1px; color:#ff9500; }
.learnrow.ok > ha-icon { color:#34c759; } .learnrow.fiber_low > ha-icon { color:#34c759; }
.learnrow.kcal_high > ha-icon { color:#ff3b30; } .learnrow.kcal_low > ha-icon { color:#007aff; }
.learnrow.carbs_low > ha-icon, .learnrow.carbs_high > ha-icon { color:#ff9500; }
.learnrow.fat_low > ha-icon, .learnrow.fat_high > ha-icon { color:#af52de; }
.seg { display:flex; background:var(--hp-fill); border-radius:10px; padding:2px; margin-bottom:14px; }
.seg button { flex:1; padding:7px; border-radius:8px; color:var(--hp-text); font-weight:500; font-size:.9rem; }
.seg button.on { background:var(--hp-card); box-shadow:0 1px 3px rgba(0,0,0,.12), inset 0 0 0 1px var(--hp-line); font-weight:600; }
.badge { display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:10px; font-size:.72rem; font-weight:600; }
.badge ha-icon { --mdc-icon-size:14px; } .badge.health { background:#ffe5ea; color:#d3173f; } .gold { background:#fff3cd; color:#8a6d00; } .blue { background:color-mix(in srgb, var(--hp-accent) 15%, transparent); color:var(--hp-accent); }

/* history */
.month { margin:18px 4px 8px; color:var(--hp-muted); font-weight:600; font-size:.78rem; text-transform:uppercase; letter-spacing:.05em; }
.stats { display:flex; gap:14px; margin:8px 0; font-size:.85rem; color:var(--hp-muted); flex-wrap:wrap; } .stats ha-icon { --mdc-icon-size:16px; }
.stats.big { font-size:1rem; color:var(--hp-text); margin:12px 0; font-weight:500; }
.exline { display:flex; justify-content:space-between; font-size:.9rem; padding:2px 0; gap:8px; }
.recgrid { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-top:10px; } .recval { font-weight:600; }
.prs { background:#fff8e1; color:#6d5300; border-radius:10px; padding:8px 12px; margin:8px 0; } .pr { padding:3px 0; } .pr ha-icon { --mdc-icon-size:16px; color:#f9a825; }
.detailex { margin:14px 0; }
.settable { width:100%; border-collapse:collapse; margin-top:6px; } .settable td { padding:6px 4px; border-top:1px solid var(--hp-line); }
.setbadge { display:inline-flex; min-width:28px; height:28px; padding:0 4px; border-radius:8px; align-items:center; justify-content:center; font-weight:700; font-size:.9rem; background:var(--hp-fill); font-variant-numeric:tabular-nums; }
.setbadge.warm { background:color-mix(in srgb, var(--warm) 22%, transparent); color:#a77a00; }
.setbadge.drop { background:color-mix(in srgb, var(--drop) 20%, transparent); color:var(--drop); }
.setbadge.fail { background:color-mix(in srgb, var(--fail) 18%, transparent); color:var(--fail); }
.setbadge.neg { background:color-mix(in srgb, var(--neg) 18%, transparent); color:var(--neg); }
.warntitle { color:#d97706; } .warntitle ha-icon { --mdc-icon-size:22px; }
.kcalbox { display:grid; grid-template-columns:auto auto 1fr; gap:4px 18px; align-items:center; background:var(--hp-fill); border-radius:12px; padding:10px 14px; margin:4px 0 10px; }
.kcalbox .big { color:#ff6b00; } .kcalsplit { line-height:1.4; }
.actions { display:flex; gap:8px; justify-content:flex-end; margin-top:16px; flex-wrap:wrap; }
.histrow { padding:8px 0; border-top:1px solid var(--hp-line); }
.hero { text-align:center; padding:24px 16px; }
details.how { margin-top:10px; border-top:1px solid var(--hp-line); padding-top:8px; }
details.how summary { cursor:pointer; color:var(--hp-accent); font-weight:500; font-size:.9rem; list-style:none; padding:4px 0; }
details.how summary::-webkit-details-marker { display:none; }
details.how summary::after { content:"›"; display:inline-block; margin-left:6px; transition:transform .2s; }
details.how[open] summary::after { transform:rotate(90deg); }
details.how dl { display:grid; grid-template-columns:auto 1fr; gap:6px 14px; margin:8px 0 2px; font-size:.86rem; line-height:1.4; }
details.how dt { color:var(--hp-muted); } details.how dd { margin:0; }
details.how > ul, details.how > ol { margin:6px 0 2px; padding-left:1.2em; line-height:1.45; } details.how li + li { margin-top:4px; }
details.how > p { margin:6px 0 0; }
.card.tpl { display:flex; align-items:center; gap:12px; }
.tplinfo { flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; }
.tplacts { display:flex; align-items:center; gap:2px; flex:0 0 auto; }
.upnote { display:inline-flex; align-items:center; gap:3px; color:#248a3d; background:color-mix(in srgb, #34c759 15%, transparent); border-radius:999px; padding:1px 8px 1px 5px; font-size:.78rem; font-weight:600; font-variant-numeric:tabular-nums; }
.upnote ha-icon { --mdc-icon-size:14px; }
.cell.up::placeholder { color:#34c759; opacity:1; font-weight:600; }
.btn.tint { background:color-mix(in srgb, var(--hp-accent) 14%, transparent); color:var(--hp-accent); }
.demo { display:block; width:100%; max-height:320px; object-fit:contain; border-radius:12px; background:#fff; margin:12px 0; }
.steps { padding-left:20px; margin:0; } .steps li { margin:4px 0; }

/* ---------- active workout ---------- */
.activehead { position:sticky; top:calc(-10px - env(safe-area-inset-top)); z-index:3; background:var(--hp-bg); padding:4px 4px 10px; margin:0 -4px 4px; }
.wide .activehead { top:-16px; }
.wname { font-size:1.6rem; font-weight:700; background:transparent; border:0; padding:2px 0; letter-spacing:-.01em; }
.wname:focus { background:var(--hp-fill); padding:2px 8px; }
.timer { font-variant-numeric:tabular-nums; font-size:1.05rem; color:var(--hp-accent); font-weight:600; }
.exercise { padding:12px 10px 8px; }
.exercise.ss { border-left:4px solid var(--ssc); } .ss0 { --ssc:#ff9500; } .ss1 { --ssc:#34c759; } .ss2 { --ssc:#af52de; } .ss3 { --ssc:#ff2d55; }
.exhead { display:flex; align-items:center; justify-content:space-between; gap:6px; padding-left:4px; }
.extitle { font-size:1.05rem; font-weight:650; color:var(--hp-accent); text-align:left; }
.exmeta { display:flex; gap:10px; align-items:center; font-size:.78rem; color:var(--hp-muted); padding:0 4px 8px; } .exmeta ha-icon { --mdc-icon-size:14px; }
.sstag { background:color-mix(in srgb, var(--ssc) 18%, transparent); color:var(--ssc); font-weight:700; padding:1px 7px; border-radius:6px; }
.sethead, .setrow { display:grid; grid-template-columns: 36px minmax(0,1fr) 68px 56px 44px; gap:8px; align-items:center; }
.sethead.k-duration, .setrow.k-duration { grid-template-columns: 36px minmax(0,1fr) 132px 44px; }
/* Cardio: an amount (distance or a count) and a time wide enough for h:mm:ss. */
.sethead.k-cardio, .setrow.k-cardio { grid-template-columns: 36px minmax(0,1fr) 60px 76px 44px; }
.sethead { font-size:.72rem; font-weight:600; color:var(--hp-muted); text-transform:uppercase; letter-spacing:.03em; padding:0 4px 4px; text-align:center; }
.sethead span:nth-child(2) { text-align:left; } .sethead ha-icon { --mdc-icon-size:16px; }
.setrow { padding:4px; border-radius:10px; margin-bottom:2px; transition:background .2s; }
.setrow.done { background:color-mix(in srgb, var(--hp-good) 18%, transparent); }
.setbtn { display:flex; justify-content:center; }
.setrow .prev { font-size:.85rem; color:var(--hp-muted); text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:tabular-nums; min-height:36px; }
.cell { padding:7px 4px; text-align:center; border-radius:8px; min-width:0; font-weight:600; font-variant-numeric:tabular-nums; }
.setrow.done .cell { background:transparent; }
.check { width:44px; height:36px; border-radius:8px; background:var(--hp-fill); display:flex; align-items:center; justify-content:center; color:var(--hp-muted); position:relative; }
.check.on { background:var(--hp-good); color:#fff; }
.check .rpe { position:absolute; top:-6px; right:-6px; background:var(--hp-card); color:var(--hp-text); border:1px solid var(--hp-line); border-radius:8px; font-size:.65rem; font-weight:700; padding:0 4px; line-height:14px; }
.wnotes { margin-top:12px; min-height:70px; }
.exnote { width:100%; margin:0 0 10px; min-height:44px; font-size:.9rem; resize:vertical; }
.lastnote { display:flex; gap:6px; align-items:flex-start; font-size:.8rem; color:var(--hp-muted); background:var(--hp-fill); border-radius:10px; padding:7px 10px; margin:0 0 10px; }
.lastnote ha-icon { --mdc-icon-size:16px; flex:0 0 auto; margin-top:1px; }
.exnote-view { margin:2px 0 4px; font-style:italic; }
.carousel { padding:0; overflow:hidden; }
.ctrack { display:flex; overflow-x:auto; scroll-snap-type:x mandatory; overscroll-behavior-x:contain; scrollbar-width:none; -webkit-overflow-scrolling:touch; }
.ctrack::-webkit-scrollbar { display:none; }
/* Slides share the tallest slide's height (flex stretch), so the card never jumps on swipe. */
.cslide { flex:0 0 100%; scroll-snap-align:start; scroll-snap-stop:always; padding:14px 14px 4px; box-sizing:border-box; }
.cslide h3 { margin:0 0 4px; }
/* All slides share the tallest one's height; the bars and the body map fill theirs. */
.weekslide, .muscleslide { display:flex; flex-direction:column; }
.weekslide .wbars { flex:1; display:flex; } .weekslide .wplot { flex:1; height:auto; min-height:104px; }
.musclemap { display:block; width:100%; height:240px; margin:4px auto 0; }
.musclemap, .mkey { --m-hot:#ff9500; --m-done:#34c759; } /* worked muscles: system orange */
.musclemap [data-part="body"] { fill:color-mix(in srgb, var(--hp-text) 9%, var(--hp-card)); }
.musclemap [data-muscle], .mkey i { fill:color-mix(in srgb, var(--hp-text) 17%, var(--hp-card)); transition:fill .3s ease; }
.musclemap [data-muscle] { cursor:pointer; }
.musclemap [data-level="1"], .mkey i[data-level="1"] { fill:color-mix(in srgb, var(--m-hot) 30%, var(--hp-card)); background:color-mix(in srgb, var(--m-hot) 30%, var(--hp-card)); }
.musclemap [data-level="2"], .mkey i[data-level="2"] { fill:color-mix(in srgb, var(--m-hot) 55%, var(--hp-card)); background:color-mix(in srgb, var(--m-hot) 55%, var(--hp-card)); }
.musclemap [data-level="3"], .mkey i[data-level="3"] { fill:color-mix(in srgb, var(--m-hot) 78%, var(--hp-card)); background:color-mix(in srgb, var(--m-hot) 78%, var(--hp-card)); }
.musclemap [data-level="4"], .mkey i[data-level="4"] { fill:var(--m-done); background:var(--m-done); } /* 10+ hard sets: fully worked */
.musclemap .sel { stroke:var(--hp-text); stroke-width:1.5; }
.mkey { display:flex; align-items:center; gap:3px; font-size:.68rem; color:var(--hp-muted); }
.mkey i { width:12px; height:8px; border-radius:2px; } .mkey span { margin:0 3px; }
.mapsel { min-height:1.3em; text-align:center; color:var(--hp-muted); margin-top:4px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
@media (prefers-reduced-motion: reduce) { .musclemap [data-muscle] { transition:none; } }
.totalslide { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:2px; }
.totalslide > ha-icon { --mdc-icon-size:34px; color:#ff9500; margin-bottom:4px; }
.totalbig { font-size:2.6rem; font-weight:700; line-height:1.05; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
.cdots { display:flex; justify-content:center; gap:4px; padding:2px 0 8px; }
.cdots button { width:20px; height:16px; display:flex; align-items:center; justify-content:center; padding:0; }
.cdots button::before { content:""; width:7px; height:7px; border-radius:50%; background:var(--hp-line); transition:background .2s, transform .2s; }
.cdots button.on::before { background:var(--hp-text); transform:scale(1.1); }
.wbars { padding:8px 0 22px; }
.wkey { display:flex; align-items:center; justify-content:flex-end; gap:6px; font-size:.72rem; font-weight:600; color:#248a3d; margin-top:-20px; min-height:16px; }
.wkey i { width:16px; border-top:1.5px dashed #34c759; }
.wplot { position:relative; display:flex; align-items:flex-end; gap:10px; height:104px; }
.wcol { flex:1; height:100%; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; position:relative; }
.wval { font-size:.72rem; font-weight:600; color:var(--hp-muted); margin-bottom:3px; font-variant-numeric:tabular-nums; }
.wbar { width:100%; max-width:34px; min-height:3px; border-radius:6px 6px 3px 3px; background:color-mix(in srgb, var(--hp-accent) 45%, transparent); }
.wbar.met { background:#34c759; }
.wbar.cur:not(.met) { background:color-mix(in srgb, var(--hp-accent) 20%, transparent); box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--hp-accent) 60%, transparent); }
.wlbl { position:absolute; bottom:-19px; font-size:.68rem; color:var(--hp-muted); white-space:nowrap; } .wlbl.now { color:var(--hp-text); font-weight:600; }
.wtarget { position:absolute; left:0; right:0; border-top:1.5px dashed #34c759; z-index:1; pointer-events:none; }
.wfoot { font-size:.78rem; color:var(--hp-muted); text-align:center; margin-top:4px; }
.congrats { display:flex; align-items:center; gap:12px; background:color-mix(in srgb, #34c759 14%, transparent); border-radius:14px; padding:12px 14px; margin:4px 0 14px; padding-right:44px; }
.congrats ha-icon { --mdc-icon-size:26px; color:#248a3d; flex:0 0 auto; }
.restbar { display:flex; align-items:center; gap:10px; padding:8px 12px; background:var(--hp-card); border-top:.5px solid var(--hp-line); }
.restleft { flex:1 1 auto; min-width:0; text-align:left; }
.resttime { display:flex; align-items:center; gap:6px; color:var(--hp-accent); }
.resttime b { font-size:1.25rem; font-weight:700; font-variant-numeric:tabular-nums; min-width:3.2em; }
.restnext { font-size:.75rem; color:var(--hp-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.restbtns { flex:0 0 auto; display:flex; gap:6px; margin-left:auto; }

/* ---------- nutrition ---------- */
.wide .widewrap .cols { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(300px,1fr); gap:20px; align-items:start; }
.wide .widewrap .colside { position:sticky; top:0; }
.datenav { display:flex; align-items:center; justify-content:center; gap:16px; margin-bottom:8px; }
.summary { display:flex; gap:16px; align-items:center; }
.ringwrap { position:relative; width:124px; height:124px; flex:0 0 auto; }
.ring { width:100%; height:100%; } .ringbg { fill:none; stroke:var(--hp-fill); stroke-width:11; }
.ringfg { fill:none; stroke:var(--hp-accent); stroke-width:11; stroke-linecap:round; transition:stroke-dashoffset .4s; } .ringfg.over { stroke:var(--hp-bad); }
.ringtext { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.sumright { flex:1; display:flex; flex-direction:column; gap:5px; min-width:0; }
.bar { height:7px; background:var(--hp-fill); border-radius:4px; overflow:hidden; margin:3px 0; }
.fill { height:100%; border-radius:4px; background:var(--hp-accent); transition:width .4s; }
.fill.p { background:#ff3b30; } .fill.c { background:#ff9500; } .fill.f { background:#af52de; } .fill.fb { background:#34c759; }
.meal h3 { margin:0; }
.water h3 { margin:0; display:flex; align-items:center; gap:6px; }
.water h3 ha-icon { --mdc-icon-size:20px; color:#48c1ec; }
.water .ok { color:#248a3d; font-weight:600; }
.cups { display:grid; grid-template-columns:repeat(var(--n, 8), minmax(0, 1fr)); justify-items:center; align-items:end; gap:10px 4px; margin:14px 0 10px; }
.cup { width:82%; max-width:40px; aspect-ratio:74.7 / 122.88; padding:0; color:var(--hp-muted); border-radius:8px; transition:transform .12s; -webkit-tap-highlight-color:transparent; }
.cup.full { color:var(--hp-text); } .cup.extra:not(.full) { opacity:.45; }
.cup:active { transform:scale(.9); }
.cup .glass { width:100%; height:100%; display:block; }
.water .xsmall { text-align:center; }
.mealhead { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.mealtoggle { display:flex; align-items:center; gap:6px; flex:1; min-width:0; text-align:left; color:inherit; font:inherit; padding:2px 0; background:none; border:0; cursor:pointer; }
.mealtoggle.static { cursor:default; }
.mealtoggle ha-icon { --mdc-icon-size:20px; margin-left:auto; }
.mealplus { color:var(--hp-accent); flex:0 0 auto; }
.mealplus ha-icon { --mdc-icon-size:24px; }
.meal.collapsed { padding-top:10px; padding-bottom:10px; }
.mealadd { margin-right:-8px; }
.searchrow { display:flex; gap:8px; align-items:center; margin-bottom:8px; } .searchrow .searchbox { flex:1; margin:0; }
.scanbtn { color:var(--hp-accent); flex:0 0 auto; }
.inrow { display:flex; gap:8px; align-items:stretch; } .inrow input { flex:1; min-width:0; } .inrow .btn { flex:0 0 auto; white-space:nowrap; }
.scanview { position:relative; border-radius:14px; overflow:hidden; background:#000; aspect-ratio:4/3; margin:8px 0; }
.scanview video { width:100%; height:100%; object-fit:cover; display:block; }
.scanframe { position:absolute; left:12%; right:12%; top:32%; bottom:32%; border:2px solid rgba(255,255,255,.85); border-radius:10px; box-shadow:0 0 0 999px rgba(0,0,0,.25); }
.foodrow { display:flex; width:100%; justify-content:space-between; align-items:center; gap:10px; text-align:left; padding:10px 2px; border-top:1px solid var(--hp-line); }
.foodrow > div { min-width:0; } .foodrow .kcal { font-weight:600; white-space:nowrap; font-variant-numeric:tabular-nums; }
.avg { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; }
.avg th, .avg td { padding:7px 4px; text-align:right; border-top:1px solid var(--hp-line); }
.avg thead th { border-top:0; font-size:.75rem; color:var(--hp-muted); font-weight:600; }
.avg tbody th { text-align:left; font-weight:500; }
.avg td { font-weight:600; }
.bars { padding-bottom:18px; padding-top:8px; }
.plot { position:relative; display:flex; align-items:flex-end; gap:4px; height:130px; }
.bcol { flex:1; height:100%; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; position:relative; }
.bcol span { position:absolute; bottom:-18px; font-size:.65rem; color:var(--hp-muted); }
.bbar { width:100%; max-width:22px; background:color-mix(in srgb, var(--hp-accent) 50%, transparent); border-radius:4px 4px 2px 2px; min-height:2px; }
.bbar.today { background:var(--hp-accent); } .bbar.over { background:#ff9500; } .bbar.overm { background:#ff3b30; }
.tline.mline { border-top-style:dotted; border-top-color:#ff3b30; }
.tline.mline span { right:auto; left:0; color:#ff3b30; }
.blegend { display:flex; gap:2px 12px; flex-wrap:wrap; margin-top:4px; }
.blegend .sw { display:inline-block; width:9px; height:9px; border-radius:2px; margin-right:4px; vertical-align:-1px; background:color-mix(in srgb, var(--hp-accent) 50%, transparent); }
.blegend .sw.over { background:#ff9500; } .blegend .sw.overm { background:#ff3b30; }
.fatweek .small ha-icon { --mdc-icon-size:16px; color:#ff9500; vertical-align:-3px; }
.tline { position:absolute; left:0; right:0; border-top:1.5px dashed var(--hp-muted); opacity:.7; z-index:1; pointer-events:none; }
.tline span { position:absolute; right:0; top:-17px; font-size:.65rem; line-height:14px; color:var(--hp-muted); background:var(--hp-card); padding:0 5px; border-radius:7px; font-variant-numeric:tabular-nums; }
.tline.below span { top:3px; }
.minitiles { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.filepick { display:flex; align-items:center; justify-content:center; gap:8px; padding:18px; border:2px dashed var(--hp-line); border-radius:14px; color:var(--hp-accent); font-weight:600; cursor:pointer; margin:10px 0; }
.importsum { border-color:var(--hp-accent); }
.maplist { margin-top:6px; } .maprow { display:grid; grid-template-columns:1fr 18px 1fr 34px; gap:6px; align-items:center; padding:6px 0; border-top:1px solid var(--hp-line); font-size:.85rem; }
.maprow ha-icon { --mdc-icon-size:14px; } .maprow > span:last-child { text-align:right; }
.attribution { text-align:center; font-size:.72rem; color:var(--hp-muted); margin:16px 0 4px; }
.attribution a { color:inherit; text-decoration:underline; }
.searchbox { display:flex; align-items:center; gap:6px; background:var(--hp-fill); border-radius:10px; padding:0 10px; margin-bottom:8px; }
.searchbox input { border:0; background:transparent; padding:10px 4px; } .searchbox input:focus { background:transparent; border:0; }
.portion { display:flex; gap:8px; margin:14px 0; } .portion .amount { width:110px; flex:0 0 auto; font-size:1.2rem; text-align:center; font-weight:600; }
.nutri { display:grid; grid-template-columns:repeat(5,1fr); text-align:center; background:var(--hp-fill); border-radius:12px; padding:12px 4px; margin-bottom:12px; }
.nutri .big { font-size:1.2rem; }
.form { display:flex; flex-direction:column; gap:10px; margin:10px 0; }
.form label, label.inline { display:flex; flex-direction:column; gap:4px; font-size:.82rem; color:var(--hp-muted); font-weight:500; }
label.inline { flex-direction:row; align-items:center; gap:8px; } label.inline select, label.inline input { width:auto; }
.grid2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; } .grid3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; }

/* ---------- profile ---------- */
.weights { display:flex; align-items:center; justify-content:space-around; margin:14px 0 8px; text-align:center; }
${CHART_CSS}
.chartbox { --chart-color: var(--hp-accent); } .lchart .cd { fill: var(--hp-card); } .lchart .cd.last { stroke: var(--hp-card); }
.chart { width:100%; height:110px; margin:10px 0 4px; } .chart .line { fill:none; stroke:var(--hp-accent); stroke-width:2.5; vector-effect:non-scaling-stroke; }
.chart .area { fill:color-mix(in srgb, var(--hp-accent) 14%, transparent); } .chart .dot { fill:var(--hp-accent); } .chart .lbl { font-size:10px; fill:var(--hp-muted); }
.tiles { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px,1fr)); gap:10px; }
.narrow .tiles { grid-template-columns:1fr 1fr; }
.tile { background:var(--hp-card); border-radius:var(--hp-radius); padding:12px; text-align:left; border:1px solid var(--hp-line); display:flex; flex-direction:column; gap:2px; }
.tile ha-icon { color:var(--hp-accent); margin-bottom:4px; } .tileval { font-size:1.12rem; font-weight:650; }
.egrid { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin:4px 0 10px; }
.card.list { padding:0 14px; }
.listrow { display:grid; grid-template-columns:24px 1fr auto 20px; align-items:center; gap:10px; width:100%; padding:13px 0; text-align:left; }
.listrow + .listrow { border-top:1px solid var(--hp-line); } .listrow > ha-icon:first-child { color:var(--hp-accent); }

/* template / picker */
.tplex { border-top:1px solid var(--hp-line); padding:10px 0; } .tplrow { flex-wrap:wrap; margin-top:6px; } .tplrow .cell { width:56px; }
.chips { display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; margin-bottom:4px; scrollbar-width:none; } .chips::-webkit-scrollbar { display:none; }
.chip { padding:6px 12px; border-radius:16px; background:var(--hp-fill); white-space:nowrap; font-size:.85rem; font-weight:500; }
.chip.on { background:var(--hp-accent); color:var(--text-primary-color,#fff); }
/* Exercise editor: muscles grouped by body area, chips wrap instead of scrolling. */
.mgroup { margin-top:8px; } .mgroup .chips { flex-wrap:wrap; overflow:visible; margin:4px 0 0; padding:0; }
/* Muscle toggles: comfortable touch targets, instant press feedback, colour change eased. */
.mgroup .chip { min-height:36px; padding:8px 14px; transition:background .15s, color .15s, transform .1s; }
.chip:active { transform:scale(.95); }
@media (prefers-reduced-motion: reduce) { .chip:active { transform:none; } }
.fieldlabel { font-weight:600; margin-top:14px; }
.block { display:block; } .error { color:var(--fail); } .exactions { margin-top:10px; }
.card.list.manage { margin-top:18px; } .listrow.danger, .listrow.danger > ha-icon:first-child { color:var(--fail); }
.notice { display:flex; gap:8px; align-items:flex-start; background:color-mix(in srgb, #ff9500 12%, transparent); border-radius:12px; padding:10px 12px; }
.notice ha-icon { --mdc-icon-size:18px; color:#c26c00; flex:0 0 auto; }
.notice-card { display:grid; grid-template-columns:24px 1fr 20px; gap:12px; align-items:center; width:100%; text-align:left; }
.notice-card > ha-icon:first-child { color:#ff9500; } .notice-card > span { display:flex; flex-direction:column; gap:2px; }
.notice-card:active { background:var(--hp-fill); }
.newex { margin-top:12px; } .newex summary { color:var(--hp-accent); cursor:pointer; padding:8px 0; font-weight:600; }

/* ---------- sheets (fixed to the screen, slide up like iOS) ---------- */
.scrim { position:fixed; inset:0; background:rgba(0,0,0,.35); z-index:50; animation:fade .2s; }
.sheet { position:fixed; left:0; right:0; bottom:0; max-height:calc(100dvh - 44px - env(safe-area-inset-top)); z-index:51; background:var(--hp-card); border-radius:16px 16px 0 0; display:flex; flex-direction:column; box-shadow:0 -4px 30px rgba(0,0,0,.18); }
.sheet.anim { animation:up .3s cubic-bezier(.2,.9,.3,1); }
/* Phones: sheets live inside the pinned app, so they sit right on top of the keyboard. */
.narrow .scrim { position:absolute; inset:0; }
.narrow .sheet { position:absolute; bottom:0; max-height:calc(100% - 44px - env(safe-area-inset-top)); }
.wide .sheet { left:50%; right:auto; bottom:auto; top:50%; transform:translate(-50%,-50%); width:min(560px, 92vw); max-height:86vh; border-radius:16px; }
.wide .sheet.anim { animation:pop .18s ease-out; }
.grabzone { padding:8px 0 4px; flex:0 0 auto; touch-action:none; } .grab { width:38px; height:5px; border-radius:3px; background:var(--hp-line); margin:0 auto; } .wide .grabzone { display:none; }
.sheet .close { position:absolute; top:10px; right:10px; background:var(--hp-fill); width:30px; height:30px; } .sheet .close ha-icon { --mdc-icon-size:18px; }
.narrow.kb .sheetbody { padding-bottom:16px; }
.sheetbody { overflow-y:auto; padding:6px 16px calc(20px + env(safe-area-inset-bottom)); -webkit-overflow-scrolling:touch; overscroll-behavior:contain; }
.wide .sheetbody { padding:20px; }
.sheetbody > h2:first-child { padding-right:40px; }
.menu { display:flex; flex-direction:column; margin-top:10px; background:var(--hp-fill); border-radius:12px; overflow:hidden; }
.menuitem { display:flex; align-items:center; gap:12px; padding:13px 14px; text-align:left; font-weight:500; }
.menuitem + .menuitem { border-top:1px solid var(--hp-line); }
.menuitem:active { background:var(--hp-fill); }
.menuitem > ha-icon:first-child { color:var(--hp-accent); } .menuitem.danger, .menuitem.danger ha-icon { color:var(--hp-bad) !important; }
.mlabel { flex:1; display:flex; flex-direction:column; }
.rpebig { width:40px; height:40px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:1.2rem; font-weight:700; color:#fff; flex:0 0 auto; }
.e6 { background:#34c759; } .e7 { background:#a2c037; } .e8 { background:#ffcc00; color:#5a4800; } .e9 { background:#ff9500; } .e10 { background:#ff3b30; }
@keyframes up { from { transform:translateY(100%); } } @keyframes fade { from { opacity:0; } }
@keyframes pop { from { opacity:0; transform:translate(-50%,-48%) scale(.97); } }
.toast { position:fixed; left:50%; transform:translateX(-50%); z-index:60; background:rgba(30,30,30,.78); -webkit-backdrop-filter:blur(20px) saturate(180%); backdrop-filter:blur(20px) saturate(180%); color:#fff; padding:10px 18px; border-radius:22px; font-size:.9rem; font-weight:500; letter-spacing:.01em; box-shadow:0 4px 16px rgba(0,0,0,.2); max-width:min(90%, 420px); text-align:center; animation:toastin .32s cubic-bezier(.2,.9,.3,1); }
.narrow .toast { position:absolute; }
.toast.err { background:color-mix(in srgb, var(--hp-bad) 92%, transparent); }
@keyframes toastin { from { opacity:0; transform:translate(-50%, 10px) scale(.96); } }
/* Press feedback: things react the moment they're touched, not when the finger lifts. */
.btn, .iconbtn, .navbtn, .check, .cup, .mealtoggle, .sectiontoggle, .seg button, .linklike { transition:transform .1s ease-out, background-color .15s, opacity .15s; }
.btn:active, .check:active, .seg button:active { transform:scale(.97); }
.btn.primary:active { opacity:.88; }
.navbtn:active .navicon, .iconbtn:active { transform:scale(.9); }
.listrow:active, .foodrow:active, .tile:active, .card.lesson:active, .card.workout:active, .mealtoggle:active, .sectiontoggle:active { background:var(--hp-fill); }
.listrow, .foodrow { border-radius:8px; } .linklike:active { opacity:.6; }
/* Keyboard users see where they are; touch and mouse users don't get a ring. */
button:focus-visible, select:focus-visible, summary:focus-visible, a:focus-visible { outline:2px solid var(--hp-accent); outline-offset:2px; border-radius:10px; }
/* Large numbers read tighter; tabular so they don't jiggle as they change. */
.big { letter-spacing:-.01em; } h2 { letter-spacing:-.01em; }
.scrim.out { opacity:0; transition:opacity .2s; }
@media (prefers-reduced-motion: reduce) {
  .sheet.anim, .wide .sheet.anim, .toast { animation:fade .2s; }
  .ringfg, .fill, .cup, .btn, .iconbtn, .check, details.how summary::after { transition:none; }
  .btn:active, .check:active, .cup:active, .iconbtn:active, .navbtn:active .navicon { transform:none; }
}
@media (prefers-reduced-transparency: reduce) {
  .bottomnav, .toast { -webkit-backdrop-filter:none; backdrop-filter:none; }
  .bottomnav { background:var(--hp-card); } .toast { background:#1e1e1e; }
}
@media (prefers-contrast: more) {
  .card, .tile, .bottomnav, .sheet { border:1px solid var(--hp-text); }
  .muted { color:var(--hp-text); opacity:.8; }
}
@media (max-width: 370px) { .sethead, .setrow { grid-template-columns: 30px minmax(0,1fr) 60px 50px 40px; gap:6px; } .ringwrap { width:104px; height:104px; } }
`;

// Home Assistant can load a fresh copy of this file (new ?v= after an update) while the old
// one is still registered; the first definition wins until the page reloads.
if (!customElements.get("health-assistant-panel")) customElements.define("health-assistant-panel", HealthAssistantPanel);
