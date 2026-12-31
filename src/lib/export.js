function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dateStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function downloadCsv(attempts) {
  const headers = [
    'id',
    'createdAt',
    'subject',
    'topic',
    'status',
    'outcome',
    'solveDurationSeconds',
    'answerWindowSeconds',
    'timeSpentSeconds',
    'questionText',
    'imageFile',
    'userAnswer',
    'correctAnswer',
    'failureReasons',
    'failureNote',
    'reviewNote'
  ];
  const rows = [headers.join(',')];
  for (const a of attempts) {
    rows.push(
      [
        a.id,
        a.createdAt,
        a.subject || '',
        a.topic || '',
        a.status || '',
        a.outcome || '',
        a.solveDurationSeconds ?? '',
        a.answerWindowSeconds ?? '',
        a.timeSpentSeconds ?? '',
        a.questionText || '',
        a.imageFile || '',
        a.userAnswer || '',
        a.correctAnswer || '',
        Array.isArray(a.failureReasons) ? a.failureReasons.join('; ') : '',
        a.failureNote || '',
        a.reviewNote || ''
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `practice-log-${dateStamp()}.csv`);
}

export function downloadJson(attempts, settings) {
  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      settings,
      attempts: attempts.map(({ imageUrl, ...rest }) => rest)
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `practice-log-${dateStamp()}.json`);
}
