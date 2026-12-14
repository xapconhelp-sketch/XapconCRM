export function latestSowAmount(rows) {
  let latest = null;
  for (const row of rows) {
    if (row.record_type !== "sow" || row.amount == null) continue;
    if (!latest || row.entry_number > latest.entry_number) latest = row;
  }
  return latest ? Number(latest.amount) : null;
}
