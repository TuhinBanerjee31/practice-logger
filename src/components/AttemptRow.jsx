import React from 'react';
import { FileText, Clock } from 'lucide-react';
import { STATUS_LABELS, formatCompactDuration, formatRelativeTime, getAttemptImageUrl } from '../lib/format.js';

export default function AttemptRow({ attempt, onClick }) {
  const statusLabel = STATUS_LABELS[attempt.status] || attempt.status;
  const excerpt = attempt.questionText
    ? attempt.questionText.replace(/\s+/g, ' ').slice(0, 140)
    : null;
  const reasons = Array.isArray(attempt.failureReasons) ? attempt.failureReasons : [];
  const imgUrl = getAttemptImageUrl(attempt);

  return (
    <div
      className="attempt-row"
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div className="attempt-thumb">
        {imgUrl ? (
          <img src={imgUrl} alt="Question thumbnail" loading="lazy" />
        ) : (
          <FileText size={18} className="muted" />
        )}
      </div>

      <div className="attempt-body">
        <div className="attempt-meta-line">
          <span className="attempt-subject">{attempt.subject || 'General'}</span>
          {attempt.topic && <span className="attempt-topic">· {attempt.topic}</span>}
          <span className="attempt-time">{formatRelativeTime(attempt.createdAt)}</span>
        </div>

        <div className="attempt-excerpt">
          {excerpt || <span className="muted">Screenshot question</span>}
        </div>

        {(attempt.userAnswer || attempt.correctAnswer || reasons.length > 0) && (
          <div className="attempt-sub-line">
            {attempt.userAnswer && (
              <span>
                Your ans: <strong>{attempt.userAnswer.slice(0, 48)}</strong>
              </span>
            )}
            {attempt.correctAnswer && (
              <span>
                Correct: <strong>{attempt.correctAnswer.slice(0, 48)}</strong>
              </span>
            )}
            {reasons.slice(0, 3).map((r) => (
              <span key={r} className="mini-reason-tag">
                {r}
              </span>
            ))}
            {reasons.length > 3 && <span className="muted">+{reasons.length - 3}</span>}
          </div>
        )}
      </div>

      <div className="attempt-right">
        <span className={`badge badge-${attempt.status}`}>
          {attempt.status === 'right' && (attempt.outcome === 'timed_out' || attempt.outcome === 'skipped')
            ? 'Right (Late)'
            : attempt.status === 'partial' && (attempt.outcome === 'timed_out' || attempt.outcome === 'skipped')
              ? 'Partial (Late)'
              : statusLabel}
        </span>
        <span className="attempt-duration">
          <Clock size={12} />
          {formatCompactDuration(attempt.timeSpentSeconds)}
        </span>
      </div>
    </div>
  );
}
