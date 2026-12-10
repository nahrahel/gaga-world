// replay.js: the last 30 s of dancing, kept as poses so a learner can scrub back, loop a moment and watch it slowed.
// OWNER: integrator. Records every bone's local quaternion and position for each tracked figure at a fixed rate of
// dancer time (pausing records nothing; slow motion records the same moments, not more of them). apply() writes an
// interpolated pose back into the bones; the engine is held still while a replay is showing.

export function createReplay({ seconds = 30, fps = 30 } = {}) {
  const cap = Math.round(seconds * fps) + 2;
  const tracks = new Map(); // figure -> { nb, data: Float32Array(cap * nb * 7) }
  const times = new Float64Array(cap);
  let head = 0, count = 0, nextAt = -Infinity;

  function trackFor(fig) {
    let t = tracks.get(fig);
    if (!t) { t = { nb: fig.bones.length, data: new Float32Array(cap * fig.bones.length * 7), from: head, count: 0 }; tracks.set(fig, t); }
    return t;
  }
  function write(fig, slot) {
    const t = trackFor(fig), o0 = slot * t.nb * 7;
    for (let b = 0; b < t.nb; b++) {
      const bone = fig.bones[b], q = bone.quaternion, p = bone.position, o = o0 + b * 7;
      t.data[o] = q.x; t.data[o + 1] = q.y; t.data[o + 2] = q.z; t.data[o + 3] = q.w;
      t.data[o + 4] = p.x; t.data[o + 5] = p.y; t.data[o + 6] = p.z;
    }
    t.count = Math.min(t.count + 1, cap);
  }

  // Call once per live frame after the engine posed the bones. time = dancer time in seconds.
  function record(figures, time) {
    if (time < nextAt - 1e-4) return; // tolerance: dancer time is a float sum of frame steps
    nextAt = Math.max(nextAt + 1 / fps, time - 0.5 / fps);
    times[head] = time;
    for (const f of figures) write(f, head);
    head = (head + 1) % cap; count = Math.min(count + 1, cap);
    // a figure that left the room is dropped; its samples would go stale
    for (const f of tracks.keys()) if (!figures.includes(f)) tracks.delete(f);
  }

  const slotAt = (i) => (head - count + i + cap * 2) % cap; // i-th oldest sample
  const last = () => (count ? times[slotAt(count - 1)] : 0);
  // slow devices record fewer samples a second, so the window is trimmed by time as well as by count
  const first = () => (count ? Math.max(times[slotAt(0)], last() - seconds) : 0);

  // Write the pose at s seconds after the oldest sample into each figure that has samples there.
  function apply(figures, s) {
    if (count < 2) return;
    const T = first() + Math.min(Math.max(s, 0), last() - first());
    let lo = 0, hi = count - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (times[slotAt(mid)] <= T) lo = mid; else hi = mid; }
    const a = slotAt(lo), b = slotAt(hi), ta = times[a], tb = times[b];
    const k = tb > ta ? Math.min(Math.max((T - ta) / (tb - ta), 0), 1) : 0;
    for (const f of figures) {
      const t = tracks.get(f);
      if (!t) continue;
      // a class member that joined after that moment holds its first recorded pose
      const late = t.count < count - lo, own = slotAt(count - t.count);
      const oa = (late ? own : a) * t.nb * 7, ob = (late ? own : b) * t.nb * 7;
      for (let i = 0; i < t.nb; i++) {
        const bone = f.bones[i], A = oa + i * 7, B = ob + i * 7, d = t.data;
        // nlerp along the shorter arc is plenty at 30 samples a second
        let bx = d[B], by = d[B + 1], bz = d[B + 2], bw = d[B + 3];
        if (d[A] * bx + d[A + 1] * by + d[A + 2] * bz + d[A + 3] * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
        bone.quaternion.set(d[A] + (bx - d[A]) * k, d[A + 1] + (by - d[A + 1]) * k, d[A + 2] + (bz - d[A + 2]) * k, d[A + 3] + (bw - d[A + 3]) * k).normalize();
        bone.position.set(d[A + 4] + (d[B + 4] - d[A + 4]) * k, d[A + 5] + (d[B + 5] - d[A + 5]) * k, d[A + 6] + (d[B + 6] - d[A + 6]) * k);
      }
    }
  }

  // Exact copy of the live pose, so leaving a replay hands the bones back to the engine where it left them.
  function snapshot(figures) {
    return figures.map((f) => ({ f, q: f.bones.map((b) => b.quaternion.clone()), p: f.bones.map((b) => b.position.clone()) }));
  }
  function restore(snap) {
    for (const { f, q, p } of snap) f.bones.forEach((b, i) => { b.quaternion.copy(q[i]); b.position.copy(p[i]); });
  }
  function clear() { head = 0; count = 0; nextAt = -Infinity; tracks.clear(); }

  return {
    record, apply, snapshot, restore, clear,
    get duration() { return count > 1 ? last() - first() : 0; },
    get samples() { return count; },
  };
}
