// KEPLER DRIFT — the logbook. The ship's own journal: every discovery,
// trade, rescue and decision, kept in mission-time order with the crew
// member who called it. The discovery log panel shows the last few; the
// logbook keeps them all, and the chart view can read the whole story
// back. The logbook is also what the end screen quotes.
//
// Entries are plain data: time, kind, text, and who said it. Nothing
// here is rendered by this file — render-hud and charts read it.

/** Create an empty logbook. */
export function createLogbook() {
  return {
    entries: [],
    discoveries: 0,
    trades: 0,
    rescues: 0,
    decisions: 0,
    firstEntryAt: 0,
  };
}

/** Add an entry. Kinds: SURVEY, MINING, ANOMALY, TRADE, RESCUE, SYSTEM,
 *  DECISION, SIGNAL. */
export function logbookAdd(logbook, state, kind, text, who) {
  const entry = {
    time: state.missionTime,
    clock: formatLogClock(state.missionTime),
    kind,
    text,
    who: who || null,
  };
  logbook.entries.push(entry);
  if (kind === 'SURVEY' || kind === 'ANOMALY' || kind === 'MINING') logbook.discoveries += 1;
  if (kind === 'TRADE') logbook.trades += 1;
  if (kind === 'RESCUE') logbook.rescues += 1;
  if (kind === 'DECISION') logbook.decisions += 1;
  if (logbook.entries.length === 1) logbook.firstEntryAt = state.missionTime;
  return entry;
}

/** The mission-time clock for logbook entries: MM:SS from launch. */
export function formatLogClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** The last N entries, newest first — what the log panel shows. */
export function logbookRecent(logbook, count) {
  return logbook.entries.slice(-(count || 5)).reverse();
}

/** Entries of one kind, in mission-time order. */
export function logbookByKind(logbook, kind) {
  return logbook.entries.filter((e) => e.kind === kind);
}

/** The discovery story: surveys and anomalies only, as one narrative. */
export function logbookDiscoveries(logbook) {
  return logbook.entries.filter((e) => e.kind === 'SURVEY' || e.kind === 'ANOMALY' || e.kind === 'SIGNAL');
}

/** The trade story: every sale, with its depot and its credits. */
export function logbookTrades(logbook) {
  return logbook.entries.filter((e) => e.kind === 'TRADE');
}

/** Count entries by kind: the summary line for the end screen. */
export function logbookCounts(logbook) {
  const counts = {};
  for (const e of logbook.entries) counts[e.kind] = (counts[e.kind] || 0) + 1;
  return counts;
}

/** The logbook summary: "42 entries · 18 discoveries · 6 trades · 1 rescue". */
export function logbookSummary(logbook) {
  const counts = logbookCounts(logbook);
  const parts = [`${logbook.entries.length} entries`];
  if (logbook.discoveries) parts.push(`${logbook.discoveries} discoveries`);
  if (logbook.trades) parts.push(`${logbook.trades} trades`);
  if (logbook.rescues) parts.push(`${logbook.rescues} rescue${logbook.rescues > 1 ? 's' : ''}`);
  if (logbook.decisions) parts.push(`${logbook.decisions} decisions`);
  if (counts.SIGNAL) parts.push(`${counts.SIGNAL} signal${counts.SIGNAL > 1 ? 's' : ''} read`);
  return parts.join(' · ');
}

/** Search the logbook: entries whose text contains the query. */
export function logbookSearch(logbook, query) {
  const q = query.toLowerCase();
  return logbook.entries.filter((e) => e.text.toLowerCase().includes(q));
}

/** The first and last entry: the expedition's opening and closing lines. */
export function logbookBookends(logbook) {
  if (logbook.entries.length === 0) return { first: null, last: null };
  return {
    first: logbook.entries[0],
    last: logbook.entries[logbook.entries.length - 1],
  };
}

/** Merge the live discovery log (state.log, newest first) into the
 *  logbook's order (oldest first), for the end screen's final entries. */
export function logbookFromState(state) {
  const logbook = createLogbook();
  const ordered = [...state.log].reverse();
  for (const entry of ordered) {
    logbookAdd(logbook, { missionTime: entry.simTime }, entry.kind, entry.text, null);
  }
  return logbook;
}

/** The timeline: entries grouped by mission minute, for the end screen. */
export function logbookTimeline(logbook) {
  const groups = {};
  for (const entry of logbook.entries) {
    const minute = Math.floor(entry.time / 60);
    if (!groups[minute]) groups[minute] = [];
    groups[minute].push(entry);
  }
  return Object.keys(groups)
    .map(Number)
    .sort((a, b) => a - b)
    .map((minute) => ({ minute, entries: groups[minute] }));
}

/** Export the logbook as plain text: the expedition's story, readable. */
export function logbookExport(logbook) {
  const lines = ["KEPLER DRIFT — SHIP'S LOGBOOK", `Entries: ${logbook.entries.length}`, ''];
  for (const entry of logbook.entries) {
    lines.push(`[${entry.clock}] ${entry.kind} — ${entry.text}`);
  }
  lines.push('');
  lines.push(logbookSummary(logbook));
  return lines.join('\n');
}
