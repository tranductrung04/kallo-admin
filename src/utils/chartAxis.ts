export function formatChartAxisLabel(rawLabel: string): string {
  const trimmed = rawLabel.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (match) {
    return `${match[3]}/${match[2]}`;
  }
  return rawLabel;
}

export function getVisibleTickIndices(count: number, maxTicks = 6): Set<number> {
  const result = new Set<number>();
  if (count <= 0) return result;
  if (count <= 8) {
    for (let i = 0; i < count; i += 1) {
      result.add(i);
    }
    return result;
  }

  const targetTicks = Math.max(2, Math.min(maxTicks, count));
  const slots = targetTicks - 1;
  for (let s = 0; s <= slots; s += 1) {
    result.add(Math.round((s * (count - 1)) / slots));
  }
  return result;
}
