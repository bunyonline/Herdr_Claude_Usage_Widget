// The sidebar strip: context, then each limit, as labelled bars. Everything here
// reads shared(KEY) and the live agents(); nothing polls.
import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, shared, theme, focused, fonts, layout } from "herdr";
import { KEY, MOD, isClaude, parseTime, until } from "./data.js";

const ICON = (name) => `mods/${MOD}/${name}.svg`;

function tokens(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return String(Math.round(n));
}

// The Claude agents in Herdr (demo: the demo file's), each with its session's usage
// when it was found.
function agentRows(s) {
  const usage = s?.usage ?? {};
  if (s?.demoAgents) return s.demoAgents.map((a) => ({ ...a, usage: usage[a.address] ?? null }));
  return agents().filter(isClaude).map((a) => ({ address: a.address, usage: usage[a.address] ?? null }));
}

// Colors and type are the person's own design (Figma "Claude Usage Panel").
const STRIP = { track: "#696969", context: "#0087cb", ok: "#1f9d55", warn: "#d4a106", high: "#d63c3c", text: "#ffffff", dim: "#ffffffb3", mark: "#ffffffd9" };
// Limit bars blend with the percentage instead of jumping: solid green up to 35%,
// yellow by 60%, red by 85%. The blends are centred near the old 50% and 80% steps.
const LIMIT_STOPS = [[0, STRIP.ok], [35, STRIP.ok], [60, STRIP.warn], [85, STRIP.high], [100, STRIP.high]];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function limitColor(pct) {
  const p = Math.max(0, Math.min(100, pct ?? 0));
  const i = LIMIT_STOPS.findIndex(([at], k) => k > 0 && p <= at);
  const [[p0, c0], [p1, c1]] = [LIMIT_STOPS[i - 1], LIMIT_STOPS[i]];
  const f = p1 === p0 ? 0 : (p - p0) / (p1 - p0);
  const [a, b] = [rgb(c0), rgb(c1)];
  return "#" + a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, "0")).join("");
}
let stripFont;
function gohu() {
  if (stripFont === undefined) {
    const all = fonts();
    stripFont = ["GohuFont 14 Nerd Font", "GohuFont 14 Nerd Font Mono"].find((f) => all.includes(f)) ?? null;
  }
  return stripFont;
}
const shortTokens = (n) => tokens(n).replace(/\.0(?=[KMB]$)/, "");
function findNode(node, id) {
  if (node?.id === id) return node;
  for (const c of node?.children ?? []) { const f = findNode(c, id); if (f) return f; }
  return null;
}

function stripBar(id, label, value, pct, color, font, slim, note = "", mark = null) {
  const p = Math.max(0, Math.min(100, pct ?? 0));
  const h = slim ? 6 : 16;
  const el = div().id(id).relative().h(h).w_full().flex_none().rounded(h / 2).bg(STRIP.track).overflow_hidden()
    .when(p > 0, (el) => el.child(div().id(`${id}-fill`).absolute().top(0).left(0).h_full().w(`${p}%`).min_w(h).rounded(h / 2).bg(color)
      .transition("width", { duration: 450, easing: "ease-out" })))
    // A thin line where something happens next (the context bar: auto-compaction).
    .when(mark != null && mark > 0 && mark < 100, (el) => el.child(div().id(`${id}-mark`).absolute().top(0).h_full().w(2).left(`${mark}%`).bg(STRIP.mark)));
  if (slim) return el.tooltip(`${label.toLowerCase()} ${value}${note ? ` · ${note}` : ""}`);
  return el.child(h_flex().id(`${id}-text`).relative().size_full().px(6).items_center().justify_between()
    .text_size(10).text_color(STRIP.text).when(Boolean(font), (x) => x.font_family(font))
    .child(div().child(label))
    .child(h_flex().gap(6).items_center()
      .when(Boolean(note), (x) => x.child(div().id(`${id}-note`).text_color(STRIP.dim).child(note)))
      .child(div().child(value))));
}

/** The agent whose context the strip shows: the focused one, else the one that replied last. */
function contextAgent(s) {
  const rows = agentRows(s).filter((a) => a.usage?.context != null);
  const here = focused()?.agent;
  return rows.find((a) => a.address === here) ?? rows.sort((a, b) => (b.usage.contextAt ?? 0) - (a.usage.contextAt ?? 0))[0] ?? null;
}

export function strip() {
  const t = theme();
  const s = shared(KEY);
  const font = gohu();
  const slim = (findNode(layout(), "sidebar")?.size?.px ?? 268) < 160;
  const a = contextAgent(s);
  const u = a?.usage;
  const mark = u?.compactAt ? (u.compactAt / u.window) * 100 : null;
  const bars = [stripBar("s-context", "CONTEXT", u ? `${shortTokens(u.context)} / ${shortTokens(u.window)}` : "–",
    u ? (u.context / u.window) * 100 : 0, STRIP.context, font, slim, slim && u?.compactAt ? `compacts near ${shortTokens(u.compactAt)}` : "", mark)];
  for (const w of s?.quota?.windows ?? []) {
    const label = w.key === "five_hour" ? "5-HOUR" : w.key === "seven_day" ? "WEEKLY" : w.label.replace(/ weekly$/i, "").toUpperCase();
    const note = w.key === "five_hour" && w.resets ? until(parseTime(w.resets)) : "";
    const tip = slim && note ? `resets in ${note}` : note;
    bars.push(stripBar(`s-${w.key}`, label, `${Math.round(w.pct)}%`, w.pct, limitColor(w.pct), font, slim, tip));
  }
  const claude = agents().find(isClaude);
  return v_flex().id("root").size_full().bg(t.chrome).px(slim ? 10 : 12).pt(8).pb(10).gap(8)
    .when(!slim, (el) => el.child(h_flex().id("s-head").h(14).flex_none().items_center().gap(6).pl(1)
      .child(claude?.program?.icon && !claude.program.tint ? image(claude.program.icon).w(14).h(14).flex_none() : svg(ICON("sparkle")).size(14).flex_none().text_color(t.ansi3))
      .child(div().text_size(10).text_color(STRIP.text).when(Boolean(font), (x) => x.font_family(font)).child("CLAUDE USAGE"))))
    .children(bars);
}
