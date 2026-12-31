import React from 'react';
import { formatCompactDuration } from '../lib/format.js';

export default function InsightsView({ stats }) {
  if (!stats) {
    return (
      <section className="view-section">
        <div className="empty-state">
          <h3>Loading insights…</h3>
        </div>
      </section>
    );
  }

  const maxDay = Math.max(1, ...stats.daily.map((d) => d.total));
  const maxReason = stats.reasons.length ? Math.max(1, stats.reasons[0].count) : 1;
  const totalReasonTags = stats.reasons.reduce((acc, r) => acc + r.count, 0);

  return (
    <section className="view-section">
      <div className="view-header">
        <div>
          <h1>Insights</h1>
          <p className="subtitle">Spot patterns in what slows you down and where mistakes happen.</p>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Practiced</div>
          <div className="kpi-value">{stats.total}</div>
          <div className="kpi-sub">{stats.todayCount} today</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Accuracy</div>
          <div
            className="kpi-value"
            style={{
              color:
                stats.accuracy !== null && stats.accuracy >= 70
                  ? 'var(--emerald)'
                  : stats.accuracy !== null && stats.accuracy >= 45
                    ? 'var(--amber)'
                    : 'inherit'
            }}
          >
            {stats.accuracy === null ? '—' : `${stats.accuracy}%`}
          </div>
          <div className="kpi-sub">
            {stats.right} right
            {stats.lateRight > 0 ? ` (${stats.lateRight} late, 0 credit)` : ''} · {stats.wrong} wrong · {stats.missed} missed
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Avg Solve Time</div>
          <div className="kpi-value">{formatCompactDuration(stats.avgTimeSeconds)}</div>
          <div className="kpi-sub">Per completed attempt</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Missed</div>
          <div className="kpi-value" style={{ color: stats.missed > 0 ? 'var(--rose)' : 'inherit' }}>
            {stats.missed}
          </div>
          <div className="kpi-sub">Unanswered / timed out</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Current Streak</div>
          <div className="kpi-value" style={{ color: 'var(--accent)' }}>
            {stats.streak}d
          </div>
          <div className="kpi-sub">{stats.pendingReview} pending review</div>
        </div>
      </div>

      <div className="insights-grid">
        <div className="panel-card">
          <div className="panel-title-row">
            <span className="panel-title">Last 14 Days Activity</span>
            <div className="chart-legend">
              <span><i className="dot dot-right" />Right</span>
              <span><i className="dot dot-partial" />Partial</span>
              <span><i className="dot dot-wrong" />Wrong</span>
              <span><i className="dot dot-missed" />Missed</span>
            </div>
          </div>

          <div className="daily-chart">
            {stats.daily.map((d, idx) => {
              const pct = d.total > 0 ? Math.max(8, Math.round((d.total / maxDay) * 100)) : 2;
              const shortLabel = idx % 2 === 1 || idx === 13 ? d.label.split(' ')[1] : '';
              return (
                <div
                  key={d.date}
                  className="day-col"
                  title={`${d.label}: ${d.total} total (${d.right} right, ${d.wrong} wrong, ${d.missed} missed, ${d.pending} pending)`}
                >
                  <span className="day-count">{d.total > 0 ? d.total : ''}</span>
                  <div className="day-bar-wrap">
                    <div className="day-bar" style={{ height: `${pct}%` }}>
                      {d.right > 0 && <div className="day-seg-right" style={{ flex: d.right }} />}
                      {d.partial > 0 && <div className="day-seg-partial" style={{ flex: d.partial }} />}
                      {d.pending > 0 && <div className="day-seg-pending" style={{ flex: d.pending }} />}
                      {d.wrong > 0 && <div className="day-seg-wrong" style={{ flex: d.wrong }} />}
                      {d.missed > 0 && <div className="day-seg-missed" style={{ flex: d.missed }} />}
                    </div>
                  </div>
                  <span className="day-label">{shortLabel}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel-card">
          <div className="panel-title" style={{ marginBottom: 14 }}>
            Why You Miss Questions
          </div>
          {stats.reasons.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No failure reasons logged yet. They'll appear here as you reflect on missed or wrong questions.
            </p>
          ) : (
            <div className="bars-list">
              {stats.reasons.slice(0, 8).map((r) => {
                const widthPct = Math.max(4, Math.round((r.count / maxReason) * 100));
                const sharePct = Math.round((r.count / totalReasonTags) * 100);
                return (
                  <div key={r.reason} className="bar-item">
                    <div className="bar-item-head">
                      <strong>{r.reason}</strong>
                      <span className="muted">
                        {r.count} ({sharePct}%)
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="panel-card" style={{ marginTop: 16 }}>
        <div className="panel-title" style={{ marginBottom: 12 }}>
          Performance by Subject
        </div>
        {stats.subjects.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            Practice a few questions to see subject-level stats.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Total</th>
                  <th>Right</th>
                  <th>Partial</th>
                  <th>Wrong</th>
                  <th>Missed</th>
                  <th>Pending</th>
                  <th>Accuracy</th>
                  <th>Avg Time</th>
                </tr>
              </thead>
              <tbody>
                {stats.subjects.map((sb) => (
                  <tr key={sb.subject}>
                    <td>
                      <strong>{sb.subject}</strong>
                    </td>
                    <td>{sb.total}</td>
                    <td style={{ color: 'var(--emerald)' }}>{sb.right}</td>
                    <td style={{ color: 'var(--amber)' }}>{sb.partial}</td>
                    <td style={{ color: 'var(--rose)' }}>{sb.wrong}</td>
                    <td style={{ color: 'var(--rose)' }}>{sb.missed}</td>
                    <td style={{ color: 'var(--accent)' }}>{sb.pendingReview}</td>
                    <td>
                      <strong>{sb.accuracy === null ? '—' : `${sb.accuracy}%`}</strong>
                    </td>
                    <td>{formatCompactDuration(sb.avgTimeSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
