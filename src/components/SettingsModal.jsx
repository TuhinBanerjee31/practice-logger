import React, { useEffect, useRef, useState } from 'react';
import { X, Plus, Volume2, Download, ShieldCheck, Upload, LogOut, Cloud } from 'lucide-react';
import { playTimerEndChime } from '../lib/audio.js';
import { api } from '../lib/api.js';
import { downloadCsv, downloadJson } from '../lib/export.js';

export default function SettingsModal({
  settings,
  attempts,
  user,
  onSave,
  onImported,
  onSignOut,
  onNotify,
  onClose
}) {
  const [solveSeconds, setSolveSeconds] = useState(settings.solveDurationSeconds);
  const [answerSeconds, setAnswerSeconds] = useState(settings.answerWindowSeconds);
  const [soundEnabled, setSoundEnabled] = useState(settings.soundEnabled);
  const [notificationsEnabled, setNotificationsEnabled] = useState(settings.notificationsEnabled);
  const [subjects, setSubjects] = useState(() => [...settings.subjects]);
  const [topicsBySubject, setTopicsBySubject] = useState(() => {
    const src = settings.topicsBySubject || {};
    const copy = {};
    for (const [k, v] of Object.entries(src)) {
      if (Array.isArray(v)) copy[k] = [...v];
    }
    return copy;
  });
  const [activeTopicSubject, setActiveTopicSubject] = useState(() => settings.subjects[0] || 'Maths');
  const [newTopic, setNewTopic] = useState('');
  const [reasons, setReasons] = useState(() => [...settings.failureReasons]);
  const [newSubject, setNewSubject] = useState('');
  const [newReason, setNewReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [dbInfo, setDbInfo] = useState(null);
  const [importing, setImporting] = useState(false);
  const importInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    api.getDbInfo()
      .then((info) => {
        if (active) setDbInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.importAttemptsJson(parsed);
      onNotify?.(`Imported ${res.imported} attempts to Supabase!`, 'success');
      onImported?.();
      const updatedInfo = await api.getDbInfo();
      setDbInfo(updatedInfo);
    } catch (err) {
      onNotify?.(`Import failed: ${err.message}`, 'error');
    } finally {
      setImporting(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const addSubject = () => {
    const val = newSubject.trim().slice(0, 48);
    if (val && !subjects.some((s) => s.toLowerCase() === val.toLowerCase())) {
      setSubjects((prev) => [...prev, val]);
    }
    setNewSubject('');
  };

  const addReason = () => {
    const val = newReason.trim().slice(0, 48);
    if (val && !reasons.some((r) => r.toLowerCase() === val.toLowerCase())) {
      setReasons((prev) => [...prev, val]);
    }
    setNewReason('');
  };

  const findTopicKey = (subj) =>
    Object.keys(topicsBySubject).find((k) => k.toLowerCase() === (subj || '').toLowerCase()) || subj;

  const currentSubjectTopics = (() => {
    const key = findTopicKey(activeTopicSubject);
    return topicsBySubject[key] || [];
  })();

  const addTopic = () => {
    const val = newTopic.trim().slice(0, 80);
    if (!val || !activeTopicSubject) return;
    setTopicsBySubject((prev) => {
      const key = Object.keys(prev).find((k) => k.toLowerCase() === activeTopicSubject.toLowerCase()) || activeTopicSubject;
      const list = prev[key] ? [...prev[key]] : [];
      if (list.some((t) => t.toLowerCase() === val.toLowerCase())) return prev;
      return { ...prev, [key]: [...list, val] };
    });
    setNewTopic('');
  };

  const removeTopic = (idx) => {
    setTopicsBySubject((prev) => {
      const key = Object.keys(prev).find((k) => k.toLowerCase() === activeTopicSubject.toLowerCase());
      if (!key) return prev;
      const nextList = prev[key].filter((_, i) => i !== idx);
      const next = { ...prev };
      if (nextList.length > 0) next[key] = nextList;
      else delete next[key];
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        solveDurationSeconds: Math.max(10, Math.min(7200, Math.round(Number(solveSeconds) || 180))),
        answerWindowSeconds: Math.max(5, Math.min(120, Math.round(Number(answerSeconds) || 15))),
        soundEnabled,
        notificationsEnabled,
        subjects,
        topicsBySubject,
        failureReasons: reasons
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settingsModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-settings">
        <div className="modal-header-row">
          <h2 id="settingsModalTitle">Settings</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="settings-section">
          <h3>Timers</h3>
          <div className="settings-grid-2">
            <div className="field-group">
              <label>Default solve timer (seconds)</label>
              <input
                type="number"
                min="10"
                max="7200"
                step="10"
                value={solveSeconds}
                onChange={(e) => setSolveSeconds(e.target.value)}
              />
              <div className="preset-row">
                {[
                  [60, '1m'],
                  [120, '2m'],
                  [180, '3m'],
                  [300, '5m']
                ].map(([sec, label]) => (
                  <button
                    key={sec}
                    type="button"
                    className={`preset-chip ${Number(solveSeconds) === sec ? 'active' : ''}`}
                    onClick={() => setSolveSeconds(sec)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <label>Answer window (seconds)</label>
              <input
                type="number"
                min="5"
                max="120"
                step="1"
                value={answerSeconds}
                onChange={(e) => setAnswerSeconds(e.target.value)}
              />
              <div className="preset-row">
                {[10, 15, 20, 30].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={`preset-chip ${Number(answerSeconds) === sec ? 'active' : ''}`}
                    onClick={() => setAnswerSeconds(sec)}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="settings-section">
          <h3>Alerts</h3>
          <div className="toggle-row">
            <div>
              <div className="toggle-title">Sound chimes</div>
              <div className="toggle-desc">
                Gentle chime when solve timer ends and ticks in final 3s of answer window.
              </div>
            </div>
            <div className="toggle-controls">
              <button
                type="button"
                className="btn btn-surface btn-xs"
                onClick={() => playTimerEndChime(true)}
              >
                <Volume2 size={13} /> Test
              </button>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                />
                <span className="slider" />
              </label>
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <div className="toggle-title">Browser notifications</div>
              <div className="toggle-desc">
                Alert you if you're in another tab when the countdown hits 0:00.
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>
        </div>

        <div className="settings-section">
          <h3>Subjects</h3>
          <div className="tag-editor">
            {subjects.map((s, idx) => (
              <span key={s} className="editable-tag">
                {s}
                <button
                  type="button"
                  title="Remove"
                  onClick={() => {
                    if (subjects.length <= 1) return;
                    setSubjects((prev) => prev.filter((_, i) => i !== idx));
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="inline-add-row">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSubject();
                }
              }}
              placeholder="Add subject (e.g. Organic Chem)"
              maxLength={48}
            />
            <button type="button" className="btn btn-surface btn-sm" onClick={addSubject}>
              <Plus size={14} /> Add
            </button>
          </div>
        </div>

        <div className="settings-section">
          <h3>Saved Topics (Per Subject)</h3>
          <div className="preset-row" style={{ marginBottom: 10 }}>
            {subjects.map((s) => (
              <button
                key={s}
                type="button"
                className={`preset-chip ${activeTopicSubject === s ? 'active' : ''}`}
                onClick={() => setActiveTopicSubject(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="tag-editor">
            {currentSubjectTopics.length === 0 ? (
              <span className="muted small-text">
                No saved topics for {activeTopicSubject} yet — they save automatically as you practice.
              </span>
            ) : (
              currentSubjectTopics.map((t, idx) => (
                <span key={t} className="editable-tag">
                  {t}
                  <button type="button" title="Remove" onClick={() => removeTopic(idx)}>
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
          <div className="inline-add-row">
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTopic();
                }
              }}
              placeholder={`Add topic under ${activeTopicSubject}…`}
              maxLength={80}
            />
            <button type="button" className="btn btn-surface btn-sm" onClick={addTopic}>
              <Plus size={14} /> Add
            </button>
          </div>
        </div>

        <div className="settings-section">
          <h3>Default Failure Reasons</h3>
          <div className="tag-editor">
            {reasons.map((r, idx) => (
              <span key={r} className="editable-tag">
                {r}
                <button
                  type="button"
                  title="Remove"
                  onClick={() => {
                    if (reasons.length <= 1) return;
                    setReasons((prev) => prev.filter((_, i) => i !== idx));
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="inline-add-row">
            <input
              type="text"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addReason();
                }
              }}
              placeholder="Add reason (e.g. Silly sign error)"
              maxLength={48}
            />
            <button type="button" className="btn btn-surface btn-sm" onClick={addReason}>
              <Plus size={14} /> Add
            </button>
          </div>
        </div>

        <div className="settings-section">
          <h3>Cloud Account &amp; Backups</h3>
          <div className="db-status-card">
            <div className="db-status-head">
              <div className="db-engine-pill">
                <Cloud size={14} />
                <span>{dbInfo?.engine || 'Supabase Cloud (Postgres + RLS)'}</span>
              </div>
              <span className="db-safe-tag">
                <ShieldCheck size={13} /> RLS Protected
              </span>
            </div>

            <div className="db-metrics-grid">
              <div>
                <div className="db-metric-label">Attempts</div>
                <div className="db-metric-value">{dbInfo ? dbInfo.attemptsCount : '—'}</div>
              </div>
              <div>
                <div className="db-metric-label">Screenshots</div>
                <div className="db-metric-value">{dbInfo ? dbInfo.imagesCount : '—'}</div>
              </div>
              <div>
                <div className="db-metric-label">Account</div>
                <div className="db-metric-value" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  {user?.email ? user.email.split('@')[0] : 'Signed in'}
                </div>
              </div>
              <div>
                <div className="db-metric-label">Storage</div>
                <div className="db-metric-value" style={{ fontSize: 12.5, fontWeight: 600 }}>Private</div>
              </div>
            </div>

            <p className="muted small-text" style={{ marginTop: 10 }}>
              Signed in as <strong>{user?.email || '—'}</strong>. All questions, reflections, and screenshots are synced privately to Supabase.
            </p>
          </div>

          <div className="header-actions" style={{ marginTop: 12 }}>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportJson}
            />
            <button
              type="button"
              className="btn btn-surface btn-sm"
              disabled={importing}
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={14} /> {importing ? 'Importing…' : 'Import JSON Backup'}
            </button>
            <button
              type="button"
              className="btn btn-surface btn-sm"
              onClick={() => downloadCsv(attempts || [])}
            >
              <Download size={14} /> CSV
            </button>
            <button
              type="button"
              className="btn btn-surface btn-sm"
              onClick={() => downloadJson(attempts || [], settings)}
            >
              <Download size={14} /> JSON
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={onSignOut}
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSave}>
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}
