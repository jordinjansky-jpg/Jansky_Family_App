// fresh-start.js — the one-time clean slate. No DOM, no imports.

// The family started over on this date. Grades on Scores count from here,
// everyone's points (balanceAnchors), badges and streaks were cleared, and the
// old versions plus the unfinished chores live in archive/{date}. The older snapshots,
// messages and completions are kept, they just no longer count.
export const FRESH_START = '2027-01-01';
const FRESH_START_AT = Date.parse('2027-01-01T00:00:00-06:00'); // midnight in the family's timezone

/** Snapshots since the fresh start: the ones that count toward grades. */
export function gradedSnapshots(allSnapshots) {
  return Object.fromEntries(Object.entries(allSnapshots || {}).filter(([dateKey]) => dateKey >= FRESH_START));
}

/** Has this person bought a reward since the fresh start? (First-redemption badge.) */
export function hasRedeemed(messages) {
  return Object.values(messages || {}).some((m) => m.type === 'redemption-approved' && (m.createdAt || 0) > FRESH_START_AT);
}

/**
 * One-time clean slate: archive unfinished chores from before FRESH_START, and
 * start everyone at zero points (from that midnight), no badges, no streaks.
 * Finished chores stay. Past days must already have their snapshots (run the
 * rollover first). To undo: copy everything in archive/{date} back to its place.
 */
export function buildFreshStart({ schedule, completions, personIds, balanceAnchors, achievements, streaks }, now = Date.now()) {
  const updates = {};
  let moved = 0;
  for (const [dateKey, day] of Object.entries(schedule || {})) {
    if (dateKey >= FRESH_START) continue;
    for (const [entryKey, entry] of Object.entries(day || {})) {
      if (!entry?.taskId || entry.type === 'event' || completions?.[entryKey]) continue;
      updates[`archive/${FRESH_START}/schedule/${dateKey}/${entryKey}`] = entry;
      updates[`schedule/${dateKey}/${entryKey}`] = null;
      moved++;
    }
  }
  for (const id of personIds) {
    for (const [path, all] of Object.entries({ balanceAnchors, achievements, streaks })) {
      if (!all?.[id]) continue;
      updates[`archive/${FRESH_START}/${path}/${id}`] = all[id];
      updates[`${path}/${id}`] = null;
    }
    updates[`balanceAnchors/${id}`] = { amount: 0, anchoredAt: FRESH_START_AT };
  }
  updates['meta/freshStart'] = { date: FRESH_START, at: now, moved };
  return updates;
}
