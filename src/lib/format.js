export const STATUS_LABELS = {
  in_progress: 'In progress',
  pending_review: 'Pending Review',
  right: 'Right',
  wrong: 'Wrong',
  partial: 'Partial',
  missed: 'Missed',
  cancelled: 'Cancelled'
};

export function formatMMSS(totalSec) {
  const sec = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatCompactDuration(sec) {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.max(0, Math.round(sec));
  if (total < 60) return `${total}s`;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return s === 0 ? `${m}:00` : `${m}:${String(s).padStart(2, '0')}`;
}

export function formatRelativeTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffSec = Math.round((Date.now() - d.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return (
    d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(sameYear ? {} : { year: 'numeric' })
    }) +
    ' · ' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  );
}

export function getAttemptImageUrl(attempt) {
  return attempt?.imageUrl || null;
}
