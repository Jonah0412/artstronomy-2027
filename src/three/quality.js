// Adaptive render resolution. Steps down when frames are arriving late, and back up when there is room.
// Never below 1.25x on desktop (1x on phones): lower than that is visibly soft.

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s[s.length >> 1] ?? 0;
};

export function dprRange(deviceRatio, phone) {
  const max = Math.min(deviceRatio || 1, phone ? 1.5 : 2);
  return { min: Math.min(max, phone ? 1 : 1.25), max };
}

export function createDprController({ min, max }) {
  let value = max;
  let lo = min, hi = max;
  let ignoreUntil = 0;
  let slow = [], fast = [];
  let slowMs = 0, fastMs = 0;
  const reset = () => { slow = []; fast = []; slowMs = 0; fastMs = 0; };

  return {
    get value() { return value; },
    setRange(range) { lo = range.min; hi = range.max; value = Math.min(hi, Math.max(lo, value)); reset(); },
    /** Skip the start-up hitches (shader compile, texture upload) after the model loads. */
    ignore(until) { ignoreUntil = until; reset(); },
    /**
     * @param {number} now ms
     * @param {number} interval time since the previous display frame, ms
     * @param {number} cost time spent producing this frame, ms
     * @returns {boolean} true when the pixel ratio changed
     */
    sample(now, interval, cost) {
      if (now < ignoreUntil || interval > 250) return false; // tab switches are not slowness
      slow.push(interval); slowMs += interval;
      fast.push(cost); fastMs += interval;
      if (slowMs >= 2000) {
        const late = median(slow) > 22;
        slow = []; slowMs = 0;
        if (late) {
          fast = []; fastMs = 0;
          if (value > lo) { value = Math.max(lo, value - 0.25); return true; }
          return false;
        }
      }
      if (fastMs >= 3000) {
        const roomy = median(fast) < 14;
        fast = []; fastMs = 0;
        if (roomy && value < hi) { value = Math.min(hi, value + 0.25); return true; }
      }
      return false;
    },
  };
}
