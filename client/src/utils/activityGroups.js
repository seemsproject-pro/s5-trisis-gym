/** Mengelompokkan aktivitas per hari. Format waktunya "Kemarin, 17:45 WIB" atau "10 Okt 2026, 14:20 WIB". */
export function groupByDay(activities = []) {
  const groups = [];
  for (const activity of activities) {
    const [day, time = ''] = String(activity.timestamp || 'Sebelumnya').split(', ');
    let group = groups.find((item) => item.day === day);
    if (!group) {
      group = { day, items: [] };
      groups.push(group);
    }
    group.items.push({ ...activity, time });
  }
  return groups;
}
