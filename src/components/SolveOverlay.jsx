import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Pause, Play, CheckCircle2, X, ZoomIn } from 'lucide-react';
import { formatMMSS, getAttemptImageUrl } from '../lib/format.js';

const RING_RADIUS = 100;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function SolveOverlay({
  attempt,
  soundEnabled,
  onToggleSound,
  onTimeUp,
  onFinishEarly,
  onCancel,
  onZoom
}) {
  const totalMs = attempt.solveDurationSeconds * 1000;
  const [paused, setPaused] = useState(false);
  const [remainingMs, setRemainingMs] = useState(totalMs);

  const endAtRef = useRef(Date.now() + totalMs);
  const startedAtRef = useRef(Date.now());
  const accumulatedMsRef = useRef(0);
  const remainingRef = useRef(totalMs);
  const pausedRef = useRef(false);
  const firedRef = useRef(false);

  const computeTimeSpent = () => {
    let active = accumulatedMsRef.current;
    if (!pausedRef.current) {
      active += Math.max(0, Date.now() - startedAtRef.current);
    }
    return Math.min(attempt.solveDurationSeconds, Math.max(1, Math.round(active / 1000)));
  };

  const togglePause = () => {
    if (!pausedRef.current) {
      pausedRef.current = true;
      accumulatedMsRef.current += Math.max(0, Date.now() - startedAtRef.current);
      remainingRef.current = Math.max(0, endAtRef.current - Date.now());
      setPaused(true);
      setRemainingMs(remainingRef.current);
    } else {
      pausedRef.current = false;
      startedAtRef.current = Date.now();
      endAtRef.current = startedAtRef.current + remainingRef.current;
      setPaused(false);
    }
  };

  const handleFinishEarly = () => {
    if (firedRef.current) return;
    firedRef.current = true;
    const spent = computeTimeSpent();
    onFinishEarly(spent);
  };

  const handleCancel = () => {
    onCancel(computeTimeSpent());
  };

  useEffect(() => {
    const id = setInterval(() => {
      if (pausedRef.current || firedRef.current) return;
      const rem = endAtRef.current - Date.now();
      remainingRef.current = Math.max(0, rem);
      setRemainingMs(remainingRef.current);
      document.title = `[${formatMMSS(remainingRef.current / 1000)}] Solving… — Practice Logger`;
      if (rem <= 0) {
        firedRef.current = true;
        clearInterval(id);
        onTimeUp(attempt.solveDurationSeconds);
      }
    }, 100);
    return () => clearInterval(id);
  }, [attempt.solveDurationSeconds, onTimeUp]);

  useEffect(() => {
    if (paused) {
      document.title = `[${formatMMSS(remainingMs / 1000)}] Paused — Practice Logger`;
    }
  }, [paused, remainingMs]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleFinishEarly();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const remSec = remainingMs / 1000;
  const progress = totalMs > 0 ? Math.max(0, Math.min(1, 1 - remainingMs / totalMs)) : 1;
  const isUrgent = remSec <= 10;
  const isWarn = !isUrgent && remSec <= 30;
  const statusClass = isUrgent ? 'urgent' : isWarn ? 'warn' : '';

  const imgUrl = getAttemptImageUrl(attempt);

  return (
    <div className="solve-overlay" role="dialog" aria-modal="true" aria-label="Active Practice Timer">
      <div className="solve-topbar">
        <div className="solve-meta">
          <span className="badge badge-neutral">{attempt.subject || 'General'}</span>
          {attempt.topic && <span className="solve-topic-text">{attempt.topic}</span>}
        </div>
        <div className="solve-top-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onToggleSound}
            title="Toggle timer chime"
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleCancel}>
            <X size={15} />
            <span>Cancel</span>
            <kbd>Esc</kbd>
          </button>
        </div>
      </div>

      <div className="solve-body">
        <div className="solve-question-pane">
          {imgUrl && (
            <div className="solve-image-wrap">
              <img
                src={imgUrl}
                alt="Question screenshot"
                title="Click to zoom"
                onClick={() => onZoom(imgUrl)}
              />
              <span className="zoom-hint">
                <ZoomIn size={13} /> Click screenshot to zoom
              </span>
            </div>
          )}
          {attempt.questionText && <div className="solve-text-wrap">{attempt.questionText}</div>}
        </div>

        <aside className="solve-timer-pane">
          <div className={`timer-ring-wrap ${statusClass}`}>
            <svg className="timer-ring" viewBox="0 0 232 232">
              <circle className="timer-ring-bg" cx="116" cy="116" r={RING_RADIUS} />
              <circle
                className={`timer-ring-progress ${statusClass}`}
                cx="116"
                cy="116"
                r={RING_RADIUS}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * progress}
              />
            </svg>
            <div className="timer-ring-center">
              <div className={`timer-digits ${statusClass}`}>{formatMMSS(remSec)}</div>
              <div className="timer-phase-label">{paused ? 'Paused' : 'Solve on paper'}</div>
            </div>
          </div>

          <div className="solve-controls">
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={handleFinishEarly}>
              <CheckCircle2 size={17} />
              <span>I'm Done — Answer</span>
              <span className="btn-kbd">↵</span>
            </button>
            <button type="button" className="btn btn-surface btn-block" onClick={togglePause}>
              {paused ? <Play size={15} /> : <Pause size={15} />}
              <span>{paused ? 'Resume' : 'Pause'}</span>
              <span className="btn-kbd">Space</span>
            </button>
          </div>

          <div className="solve-subnote">
            When time ends, a <strong>{attempt.answerWindowSeconds}s</strong> answer window pops up.
          </div>
        </aside>
      </div>
    </div>
  );
}
