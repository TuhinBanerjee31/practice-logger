function normalizeTextKey(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isLateAttempt(a) {
  return a.outcome === 'timed_out' || a.outcome === 'skipped';
}

export function getQuestionKey(attempt) {
  if (attempt.imageFile) {
    return `img::${attempt.imageFile}`;
  }
  const normText = normalizeTextKey(attempt.questionText);
  if (normText) {
    return `txt::${normText}`;
  }
  return `id::${attempt.id}`;
}

export function buildDictionary(attempts) {
  const active = attempts.filter((a) => a.status !== 'cancelled');
  const groups = new Map();

  for (const a of active) {
    const key = getQuestionKey(a);
    let arr = groups.get(key);
    if (!arr) {
      arr = [];
      groups.set(key, arr);
    }
    arr.push(a);
  }

  const entries = [];
  for (const [key, list] of groups.entries()) {
    // Newest first
    list.sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());
    const latest = list[0];

    // Pick best non-empty metadata across attempts (prefer latest)
    const subject = (list.find((a) => a.subject && a.subject.trim())?.subject || 'General').trim();
    const topic = (list.find((a) => a.topic && a.topic.trim())?.topic || '').trim();
    const questionText = list.find((a) => a.questionText && a.questionText.trim())?.questionText || '';
    const imageAttempt = list.find((a) => a.imageUrl || a.imageFile) || null;
    const correctAnswer = list.find((a) => a.correctAnswer && a.correctAnswer.trim())?.correctAnswer || '';
    const reviewNote = list.find((a) => a.reviewNote && a.reviewNote.trim())?.reviewNote || '';

    let onTimeRights = 0;
    let totalScored = 0;
    let bestTimeSeconds = null;
    const reasonSet = new Map();

    for (const a of list) {
      const late = isLateAttempt(a);
      if (a.status === 'right') {
        totalScored++;
        if (!late) {
          onTimeRights++;
          if (typeof a.timeSpentSeconds === 'number' && a.timeSpentSeconds > 0) {
            if (bestTimeSeconds === null || a.timeSpentSeconds < bestTimeSeconds) {
              bestTimeSeconds = a.timeSpentSeconds;
            }
          }
        }
      } else if (a.status === 'wrong' || a.status === 'missed' || a.status === 'partial') {
        totalScored++;
      }

      if (Array.isArray(a.failureReasons)) {
        for (const r of a.failureReasons) {
          if (!r) continue;
          reasonSet.set(r, (reasonSet.get(r) || 0) + 1);
        }
      }
    }

    const latestLate = isLateAttempt(latest);
    let mastery = 'unreviewed';
    if (latest.status === 'right' && !latestLate) {
      mastery = 'mastered';
    } else if (
      latest.status === 'wrong' ||
      latest.status === 'missed' ||
      latest.status === 'partial' ||
      (latest.status === 'right' && latestLate)
    ) {
      mastery = 'needs_work';
    }

    const topReasons = Array.from(reasonSet.entries())
      .sort((x, y) => y[1] - x[1])
      .map(([reason]) => reason);

    entries.push({
      key,
      subject,
      topic: topic || 'General',
      hasExplicitTopic: Boolean(topic),
      questionText,
      imageFile: imageAttempt?.imageFile || null,
      imageUrl: imageAttempt?.imageUrl || null,
      sourceAttemptId: imageAttempt?.id || latest.id,
      correctAnswer,
      reviewNote,
      attemptCount: list.length,
      onTimeRights,
      totalScored,
      bestTimeSeconds,
      mastery,
      latestAttempt: latest,
      latestStatus: latest.status,
      latestLate,
      lastPracticedAt: latest.createdAt,
      topReasons,
      attempts: list
    });
  }

  entries.sort((a, b) => new Date(b.lastPracticedAt).getTime() - new Date(a.lastPracticedAt).getTime());

  // Build Subject -> Topic counts tree
  const subjectMap = new Map();
  for (const e of entries) {
    let sObj = subjectMap.get(e.subject);
    if (!sObj) {
      sObj = { subject: e.subject, count: 0, mastered: 0, needsWork: 0, topics: new Map() };
      subjectMap.set(e.subject, sObj);
    }
    sObj.count++;
    if (e.mastery === 'mastered') sObj.mastered++;
    if (e.mastery === 'needs_work') sObj.needsWork++;

    const tEntry = sObj.topics.get(e.topic) || { topic: e.topic, count: 0, mastered: 0, needsWork: 0 };
    tEntry.count++;
    if (e.mastery === 'mastered') tEntry.mastered++;
    if (e.mastery === 'needs_work') tEntry.needsWork++;
    sObj.topics.set(e.topic, tEntry);
  }

  const subjectTree = Array.from(subjectMap.values())
    .map((sObj) => ({
      subject: sObj.subject,
      count: sObj.count,
      mastered: sObj.mastered,
      needsWork: sObj.needsWork,
      topics: Array.from(sObj.topics.values()).sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
    }))
    .sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject));

  return {
    totalUnique: entries.length,
    entries,
    subjectTree
  };
}
