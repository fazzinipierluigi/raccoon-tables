/**
 * Raccoon Tables - ListMetrics
 *
 * Row offsets for lists whose rows have different heights. Heights are estimated until measured;
 * offsets are prefix sums, recomputed lazily from the first changed row.
 */
export class ListMetrics {
  /** Height assumed for rows not measured yet. */
  estimate: number;

  private heights = new Float64Array(0);
  /** offsets[i] = top of row i; offsets[count] = total height. */
  private offsets = new Float64Array(1);
  private dirtyFrom = 0;
  /** The estimate moves once, to the first measured average: later changes would shift every offset. */
  private refined = false;

  constructor(estimate: number) {
    this.estimate = estimate;
  }

  get count(): number {
    return this.heights.length;
  }

  /** Start over with `count` rows; `heightOf` returns the known height of a row, if any. */
  reset(count: number, heightOf: (index: number) => number | undefined): void {
    const n = Math.max(0, count);
    this.heights = new Float64Array(n);
    this.offsets = new Float64Array(n + 1);
    const unknown: number[] = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const h = heightOf(i);
      if (h === undefined) unknown.push(i);
      else { this.heights[i] = h; sum += h; }
    }
    if (!this.refined && n > unknown.length) {
      this.estimate = sum / (n - unknown.length);
      this.refined = true;
    }
    for (const i of unknown) this.heights[i] = this.estimate;
    this.dirtyFrom = 0;
  }

  set(index: number, height: number): void {
    if (this.heights[index] === height) return;
    this.heights[index] = height;
    this.dirtyFrom = Math.min(this.dirtyFrom, index);
  }

  height(index: number): number {
    return this.heights[index] ?? 0;
  }

  /** Top of a row; `top(count)` is the total height. */
  top(index: number): number {
    this.flush();
    return this.offsets[Math.max(0, Math.min(this.count, index))];
  }

  get total(): number {
    return this.top(this.count);
  }

  /** Row at a vertical offset, clamped to the first / last row. */
  indexAt(y: number): number {
    this.flush();
    let lo = 0;
    let hi = Math.max(0, this.count - 1);
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.offsets[mid] <= y) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  private flush(): void {
    for (let i = this.dirtyFrom; i < this.count; i++) this.offsets[i + 1] = this.offsets[i] + this.heights[i];
    this.dirtyFrom = this.count;
  }
}
