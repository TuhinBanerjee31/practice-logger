import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Target,
  ClipboardCheck,
  CalendarCheck2,
  Clock,
  ImagePlus,
  ZoomIn,
  Trash2,
  Play,
  ArrowRight,
  Upload
} from 'lucide-react';
import AttemptRow from './AttemptRow.jsx';
import TopicCombobox from './TopicCombobox.jsx';
import { formatCompactDuration } from '../lib/format.js';

export default function PracticeView({
  stats,
  recentAttempts,
  subjects,
  subject,
  onSubjectChange,
  topic,
  onTopicChange,
  topicsForSubject = [],
  questionText,
  onQuestionTextChange,
  draftImageDataUrl,
  onImageFile,
  onRemoveImage,
  sessionSolveSeconds,
  onSessionSolveChange,
  sessionAnswerSeconds,
  onSessionAnswerChange,
  onSaveTimerDefault,
  onStart,
  starting,
  onZoom,
  onOpenDetail,
  onSwitchTab,
  textareaRef
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const onDocClick = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [popoverOpen]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) onImageFile(file);
  };

  return (
    <section className="view-section">
      {/* Bento stats strip */}
      <div className="stats-strip">
        <div className="mini-stat">
          <div className="mini-stat-top">
            <span className="mini-stat-label">Today</span>
            <span className="stat-icon stat-icon-indigo">
              <CalendarCheck2 size={15} />
            </span>
          </div>
          <span className="mini-stat-value">{stats?.todayCount ?? 0}</span>
        </div>

        <div className="mini-stat">
          <div className="mini-stat-top">
            <span className="mini-stat-label">Accuracy</span>
            <span className="stat-icon stat-icon-emerald">
              <Target size={15} />
            </span>
          </div>
          <span className="mini-stat-value">
            {stats?.accuracy == null ? '—' : `${stats.accuracy}%`}
          </span>
        </div>

        <div className="mini-stat">
          <div className="mini-stat-top">
            <span className="mini-stat-label">Streak</span>
            <span className="stat-icon stat-icon-amber">
              <Flame size={15} />
            </span>
          </div>
          <span className="mini-stat-value">{stats?.streak ?? 0}d</span>
        </div>

        <button
          type="button"
          className="mini-stat mini-stat-clickable"
          onClick={() => onSwitchTab('review')}
          title="Open Review Queue"
        >
          <div className="mini-stat-top">
            <span className="mini-stat-label">To Review</span>
            <span className="stat-icon stat-icon-rose">
              <ClipboardCheck size={15} />
            </span>
          </div>
          <span className="mini-stat-value accent-text">
            {stats?.needsReview ?? stats?.pendingReview ?? 0}
          </span>
        </button>
      </div>

      {/* Hero Capture Composer */}
      <div className="capture-card">
        <div className="capture-meta-bar">
          <div className="meta-inputs">
            <div className="input-pill input-pill-select">
              <span className="pill-label">Subject</span>
              <select
                value={subject}
                onChange={(e) => onSubjectChange(e.target.value)}
                aria-label="Subject"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                {subject && !subjects.some((s) => s.toLowerCase() === subject.toLowerCase()) && (
                  <option value={subject}>{subject}</option>
                )}
              </select>
            </div>
            <div className="input-pill input-pill-topic">
              <span className="pill-label">Topic</span>
              <TopicCombobox
                value={topic}
                onChange={onTopicChange}
                topics={topicsForSubject}
                placeholder={topicsForSubject.length ? 'Pick or type topic' : 'e.g. Percentages'}
              />
            </div>
          </div>

          <div className="timer-config-pill" ref={popoverRef}>
            <button
              type="button"
              className="timer-pill-btn"
              onClick={(e) => {
                e.stopPropagation();
                setPopoverOpen((v) => !v);
              }}
            >
              <Clock size={14} />
              <span>
                {formatCompactDuration(sessionSolveSeconds)} solve · {sessionAnswerSeconds}s answer
              </span>
            </button>

            {popoverOpen && (
              <div className="quick-timer-popover">
                <div className="popover-row">
                  <label htmlFor="sessionSolveInput">Solve timer</label>
                  <div className="inline-stepper">
                    <input
                      id="sessionSolveInput"
                      type="number"
                      min="10"
                      max="7200"
                      step="10"
                      value={sessionSolveSeconds}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) onSessionSolveChange(Math.max(10, Math.min(7200, Math.round(v))));
                      }}
                    />
                    <span className="unit">sec</span>
                  </div>
                </div>
                <div className="preset-row">
                  {[
                    [60, '1m'],
                    [120, '2m'],
                    [180, '3m'],
                    [300, '5m'],
                    [600, '10m']
                  ].map(([sec, label]) => (
                    <button
                      key={sec}
                      type="button"
                      className={`preset-chip ${sessionSolveSeconds === sec ? 'active' : ''}`}
                      onClick={() => onSessionSolveChange(sec)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="popover-row" style={{ marginTop: 12 }}>
                  <label htmlFor="sessionAnswerInput">Answer window</label>
                  <div className="inline-stepper">
                    <input
                      id="sessionAnswerInput"
                      type="number"
                      min="5"
                      max="120"
                      step="1"
                      value={sessionAnswerSeconds}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) onSessionAnswerChange(Math.max(5, Math.min(120, Math.round(v))));
                      }}
                    />
                    <span className="unit">sec</span>
                  </div>
                </div>
                <div className="preset-row">
                  {[10, 15, 20, 30].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className={`preset-chip ${sessionAnswerSeconds === sec ? 'active' : ''}`}
                      onClick={() => onSessionAnswerChange(sec)}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn btn-surface btn-xs btn-block"
                  style={{ marginTop: 12 }}
                  onClick={() => {
                    onSaveTimerDefault();
                    setPopoverOpen(false);
                  }}
                >
                  Save as default
                </button>
              </div>
            )}
          </div>
        </div>

        <div
          className={`dropzone ${dragOver ? 'drag-over' : ''}`}
          onDragEnter={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragOver(false);
          }}
          onDrop={handleDrop}
        >
          {draftImageDataUrl && (
            <div className="image-preview-wrap">
              <img
                src={draftImageDataUrl}
                alt="Pasted question screenshot"
                onClick={() => onZoom(draftImageDataUrl)}
              />
              <div className="image-preview-actions">
                <button
                  type="button"
                  className="btn btn-surface btn-xs"
                  onClick={() => onZoom(draftImageDataUrl)}
                >
                  <ZoomIn size={13} /> Zoom
                </button>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-xs"
                  onClick={() => {
                    onRemoveImage();
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  <Trash2 size={13} /> Remove
                </button>
              </div>
            </div>
          )}

          <textarea
            ref={textareaRef}
            className="question-textarea"
            rows={5}
            value={questionText}
            onChange={(e) => onQuestionTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                onStart();
              }
            }}
            placeholder="Paste a screenshot (Ctrl+V) anywhere, drag an image here, or type/paste your question text…"
          />

          {dragOver && (
            <div className="drop-hint-overlay">
              <Upload size={26} />
              <span>Drop screenshot here</span>
            </div>
          )}
        </div>

        <div className="capture-footer">
          <div className="capture-footer-left">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImageFile(file);
              }}
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={16} />
              <span>Attach image</span>
            </button>
            <span className="kbd-hint">
              <kbd>Ctrl</kbd>+<kbd>V</kbd> paste SS · <kbd>Enter</kbd> start · <kbd>Shift</kbd>+<kbd>Enter</kbd> newline
            </span>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => onStart()}
            disabled={starting}
          >
            <Play size={16} fill="currentColor" />
            <span>{starting ? 'Starting…' : 'Start Timer'}</span>
            <span className="btn-kbd">↵</span>
          </button>
        </div>
      </div>

      {/* Recent Attempts */}
      <div className="recent-section">
        <div className="section-header">
          <h2>Recent Attempts</h2>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => onSwitchTab('history')}
          >
            <span>View all</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {recentAttempts.length === 0 ? (
          <div className="empty-state">
            <h3>No attempts logged yet</h3>
            <p>
              Paste a screenshot or type a question above and press <kbd>Enter</kbd> to start your first{' '}
              {formatCompactDuration(sessionSolveSeconds)} sprint.
            </p>
          </div>
        ) : (
          <div className="recent-list">
            {recentAttempts.map((a) => (
              <AttemptRow key={a.id} attempt={a} onClick={() => onOpenDetail(a.id)} />
            ))}
          </div>
        )}
      </div>

    </section>
  );
}
