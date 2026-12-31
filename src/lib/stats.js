function toLocalDateKey(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeStats(attempts) {
  const active = attempts.filter((a) => a.status !== 'cancelled');
  const todayKey = toLocalDateKey(new Date().toISOString());

  let todayCount = 0;
  let pendingReview = 0;
  let right = 0;
  let wrong = 0;
  let partial = 0;
  let missed = 0;
  let totalTimeSeconds = 0;
  let timedCount = 0;

  const reasonCounts = new Map();
  const subjectMap = new Map();
  const activeDays = new Set();

  const dailyMap = new Map();
  const daily = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = toLocalDateKey(d.toISOString());
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const entry = { date: key, label, total: 0, right: 0, wrong: 0, missed: 0, partial: 0, pending: 0 };
    dailyMap.set(key, entry);
    daily.push(entry);
  }

  for (const a of active) {
    const dayKey = toLocalDateKey(a.createdAt);
    if (dayKey) {
      activeDays.add(dayKey);
      if (dayKey === todayKey) todayCount++;
    }

    const dayEntry = dailyMap.get(dayKey);
    if (dayEntry) dayEntry.total++;

    if (a.status === 'pending_review') {
      pendingReview++;
      if (dayEntry) dayEntry.pending++;
    } else if (a.status === 'right') {
      right++;
      if (dayEntry) dayEntry.right++;
    } else if (a.status === 'wrong') {
      wrong++;
      if (dayEntry) dayEntry.wrong++;
    } else if (a.status === 'partial') {
      partial++;
      if (dayEntry) dayEntry.partial++;
    } else if (a.status === 'missed') {
      missed++;
      if (dayEntry) dayEntry.missed++;
    }

    if (typeof a.timeSpentSeconds === 'number' && a.timeSpentSeconds >= 0 && a.status !== 'in_progress') {
      totalTimeSeconds += a.timeSpentSeconds;
      timedCount++;
    }

    if (Array.isArray(a.failureReasons)) {
      for (const reason of a.failureReasons) {
        if (!reason) continue;
        reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
      }
    }

    const subj = (a.subject && a.subject.trim()) || 'General';
    if (!subjectMap.has(subj)) {
      subjectMap.set(subj, {
        subject: subj,
        total: 0,
        right: 0,
        wrong: 0,
        partial: 0,
        missed: 0,
        pendingReview: 0,
        totalTime: 0,
        timedCount: 0
      });
    }
    const sb = subjectMap.get(subj);
    sb.total++;
    if (a.status === 'right') sb.right++;
    else if (a.status === 'wrong') sb.wrong++;
    else if (a.status === 'partial') sb.partial++;
    else if (a.status === 'missed') sb.missed++;
    else if (a.status === 'pending_review') sb.pendingReview++;
    if (typeof a.timeSpentSeconds === 'number' && a.timeSpentSeconds >= 0 && a.status !== 'in_progress') {
      sb.totalTime += a.timeSpentSeconds;
      sb.timedCount++;
    }
  }

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(toLocalDateKey(cursor.toISOString()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDays.has(toLocalDateKey(cursor.toISOString()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const gradedTotal = right + wrong + partial;
  const accuracy = gradedTotal > 0 ? Math.round(((right + partial * 0.5) / gradedTotal) * 100) : null;
  const avgTimeSeconds = timedCount > 0 ? Math.round(totalTimeSeconds / timedCount) : null;

  const reasons = Array.from(reasonCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const subjects = Array.from(subjectMap.values())
    .map((sb) => {
      const graded = sb.right + sb.wrong + sb.partial;
      return {
        subject: sb.subject,
        total: sb.total,
        right: sb.right,
        wrong: sb.wrong,
        partial: sb.partial,
        missed: sb.missed,
        pendingReview: sb.pendingReview,
        accuracy: graded > 0 ? Math.round(((sb.right + sb.partial * 0.5) / graded) * 100) : null,
        avgTimeSeconds: sb.timedCount > 0 ? Math.round(sb.totalTime / sb.timedCount) : null
      };
    })
    .sort((a, b) => b.total - a.total);

  return {
    total: active.length,
    todayCount,
    pendingReview,
    right,
    wrong,
    partial,
    missed,
    accuracy,
    avgTimeSeconds,
    streak,
    reasons,
    subjects,
    daily
  };
}
