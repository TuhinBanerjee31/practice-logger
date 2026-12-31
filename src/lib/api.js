import { supabase, isCloudMode, SCREENSHOTS_BUCKET } from './supabase.js';
import { computeStats } from './stats.js';

export const DEFAULT_SETTINGS = {
  solveDurationSeconds: 180,
  answerWindowSeconds: 15,
  soundEnabled: true,
  notificationsEnabled: false,
  theme: 'dark',
  subjects: ['Maths', 'LR/Quant', 'English', 'Computer', 'DSA'],
  topicsBySubject: {},
  failureReasons: [
    'Time ran out',
    'Concept gap',
    'Forgot formula',
    'Calculation error',
    'No approach found',
    'Misread question',
    'Distracted',
    'Too hard'
  ]
};

const LEGACY_DEFAULT_SUBJECTS = ['Maths', 'Physics', 'Chemistry', 'DSA', 'General'];

const EXT_BY_MIME = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp'
};

// In-memory cache of signed URLs so screenshots don't flicker on re-renders
const signedUrlCache = new Map();
const SIGNED_URL_TTL_SEC = 60 * 60; // 1 hour

function normalizeStringList(value, fallback) {
  if (!Array.isArray(value)) return [...fallback];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 48);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out.length > 0 ? out : [...fallback];
}

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function normalizeTopicsBySubject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  for (const [subj, topics] of Object.entries(value)) {
    const cleanSubj = String(subj || '').trim().slice(0, 48);
    if (!cleanSubj || !Array.isArray(topics)) continue;
    const seen = new Set();
    const list = [];
    for (const t of topics) {
      if (typeof t !== 'string') continue;
      const cleanTopic = t.trim().slice(0, 80);
      if (!cleanTopic) continue;
      const key = cleanTopic.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(cleanTopic);
    }
    if (list.length > 0) out[cleanSubj] = list;
  }
  return out;
}

function addTopicToMap(map, subject, topic) {
  const cleanSubj = String(subject || '').trim().slice(0, 48);
  const cleanTopic = String(topic || '').trim().slice(0, 80);
  if (!cleanSubj || !cleanTopic) return { map, changed: false };
  const next = { ...normalizeTopicsBySubject(map) };
  const existingKey = Object.keys(next).find((k) => k.toLowerCase() === cleanSubj.toLowerCase()) || cleanSubj;
  const currentList = next[existingKey] ? [...next[existingKey]] : [];
  if (currentList.some((t) => t.toLowerCase() === cleanTopic.toLowerCase())) {
    return { map: next, changed: false };
  }
  currentList.push(cleanTopic);
  next[existingKey] = currentList;
  return { map: next, changed: true };
}

function isExactLegacyDefaultSubjects(subjects) {
  return (
    Array.isArray(subjects) &&
    subjects.length === LEGACY_DEFAULT_SUBJECTS.length &&
    subjects.every((s, idx) => s === LEGACY_DEFAULT_SUBJECTS[idx])
  );
}

function normalizeSettings(input) {
  const s = input && typeof input === 'object' ? input : {};
  return {
    solveDurationSeconds: clampInt(s.solveDurationSeconds, 10, 7200, DEFAULT_SETTINGS.solveDurationSeconds),
    answerWindowSeconds: clampInt(s.answerWindowSeconds, 5, 120, DEFAULT_SETTINGS.answerWindowSeconds),
    soundEnabled: typeof s.soundEnabled === 'boolean' ? s.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    notificationsEnabled: typeof s.notificationsEnabled === 'boolean' ? s.notificationsEnabled : DEFAULT_SETTINGS.notificationsEnabled,
    theme: s.theme === 'light' ? 'light' : 'dark',
    subjects: normalizeStringList(s.subjects, DEFAULT_SETTINGS.subjects),
    topicsBySubject: normalizeTopicsBySubject(s.topicsBySubject),
    failureReasons: normalizeStringList(s.failureReasons, DEFAULT_SETTINGS.failureReasons)
  };
}

function ensureClient() {
  if (!isCloudMode || !supabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
  }
}

async function requireUser() {
  ensureClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    throw new Error('Please sign in to access your data.');
  }
  return data.user;
}

function dataUrlToBlob(dataUrl) {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Unsupported image format. Please paste PNG, JPEG, WebP, or GIF.');
  }
  const mime = match[1].toLowerCase();
  const ext = EXT_BY_MIME[mime];
  if (!ext) {
    throw new Error(`Unsupported image type: ${mime}`);
  }
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mime }), mime, ext };
}

function mapSupabaseRow(row, imageUrl = null) {
  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    subject: row.subject || 'General',
    topic: row.topic || '',
    questionText: row.question_text || '',
    imageFile: row.image_path || null,
    imageUrl,
    solveDurationSeconds: row.solve_duration_seconds ?? 180,
    answerWindowSeconds: row.answer_window_seconds ?? 15,
    timeSpentSeconds: row.time_spent_seconds == null ? null : row.time_spent_seconds,
    status: row.status || 'pending_review',
    outcome: row.outcome || 'answered',
    userAnswer: row.user_answer || '',
    correctAnswer: row.correct_answer || '',
    failureReasons: Array.isArray(row.failure_reasons) ? row.failure_reasons : [],
    failureNote: row.failure_note || '',
    reviewNote: row.review_note || '',
    answeredAt: row.answered_at || null,
    reviewedAt: row.reviewed_at || null
  };
}

async function resolveSignedUrls(paths) {
  const now = Date.now();
  const uniqueMissing = [];
  const result = new Map();

  for (const p of paths) {
    if (!p) continue;
    const cached = signedUrlCache.get(p);
    if (cached && cached.expiresAt > now + 60_000) {
      result.set(p, cached.url);
    } else if (!uniqueMissing.includes(p)) {
      uniqueMissing.push(p);
    }
  }

  if (uniqueMissing.length > 0) {
    const { data, error } = await supabase.storage
      .from(SCREENSHOTS_BUCKET)
      .createSignedUrls(uniqueMissing, SIGNED_URL_TTL_SEC);
    if (!error && Array.isArray(data)) {
      const expiresAt = now + SIGNED_URL_TTL_SEC * 1000;
      for (const entry of data) {
        if (entry?.path && entry?.signedUrl) {
          signedUrlCache.set(entry.path, { url: entry.signedUrl, expiresAt });
          result.set(entry.path, entry.signedUrl);
        }
      }
    }
  }

  return result;
}

function generateId() {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(16).slice(2, 10);
  return `q_${Date.now()}_${rand}`;
}

export const api = {
  async getDbInfo() {
    const user = await requireUser();
    const [{ count: attemptsCount }, { data: imgs }] = await Promise.all([
      supabase.from('attempts').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.storage.from(SCREENSHOTS_BUCKET).list(user.id, { limit: 1000 })
    ]);
    const imagesCount = Array.isArray(imgs) ? imgs.filter((f) => f.name && !f.name.startsWith('.')).length : 0;
    return {
      engine: 'Supabase Cloud (Postgres + RLS)',
      attemptsCount: attemptsCount || 0,
      imagesCount
    };
  },

  async getSettings() {
    const user = await requireUser();
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('user_id', user.id)
      .eq('key', 'app')
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data?.value) {
      const normalized = normalizeSettings(DEFAULT_SETTINGS);
      await supabase.from('settings').upsert({
        user_id: user.id,
        key: 'app',
        value: normalized,
        updated_at: new Date().toISOString()
      });
      return normalized;
    }
    const normalized = normalizeSettings(data.value);
    if (isExactLegacyDefaultSubjects(normalized.subjects)) {
      normalized.subjects = [...DEFAULT_SETTINGS.subjects];
      await supabase.from('settings').upsert({
        user_id: user.id,
        key: 'app',
        value: normalized,
        updated_at: new Date().toISOString()
      });
    }
    return normalized;
  },

  async updateSettings(payload) {
    const user = await requireUser();
    const current = await api.getSettings();
    const updated = normalizeSettings({ ...current, ...payload });
    const { error } = await supabase.from('settings').upsert({
      user_id: user.id,
      key: 'app',
      value: updated,
      updated_at: new Date().toISOString()
    });
    if (error) throw new Error(error.message);
    return updated;
  },

  async getAttempts() {
    const user = await requireUser();
    const { data, error } = await supabase
      .from('attempts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    const rows = data || [];
    const urlMap = await resolveSignedUrls(rows.map((r) => r.image_path).filter(Boolean));
    return {
      attempts: rows.map((r) => mapSupabaseRow(r, r.image_path ? urlMap.get(r.image_path) || null : null))
    };
  },

  async getStats(cachedAttempts = null) {
    const list = cachedAttempts || (await api.getAttempts()).attempts;
    return computeStats(list);
  },

  async createAttempt(payload) {
    const user = await requireUser();
    const settings = await api.getSettings();
    const id = generateId();
    const questionText = typeof payload.questionText === 'string' ? payload.questionText.trim().slice(0, 20000) : '';
    let imagePath = null;

    if (payload.imageDataUrl) {
      const { blob, mime, ext } = dataUrlToBlob(payload.imageDataUrl);
      imagePath = `${user.id}/${id}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from(SCREENSHOTS_BUCKET)
        .upload(imagePath, blob, { contentType: mime, upsert: true });
      if (uploadErr) {
        throw new Error(`Screenshot upload failed: ${uploadErr.message}`);
      }
    } else if (payload.copyImageFromAttemptId) {
      const { data: source } = await supabase
        .from('attempts')
        .select('image_path')
        .eq('id', payload.copyImageFromAttemptId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (source?.image_path) {
        const ext = source.image_path.split('.').pop() || 'png';
        const destPath = `${user.id}/${id}.${ext}`;
        const { error: copyErr } = await supabase.storage
          .from(SCREENSHOTS_BUCKET)
          .copy(source.image_path, destPath);
        if (!copyErr) {
          imagePath = destPath;
        }
      }
    }

    if (!questionText && !imagePath) {
      throw new Error('Please paste a screenshot or enter a question.');
    }

    const subject = (payload.subject && payload.subject.trim()) || settings.subjects[0] || 'Maths';
    const topic = (payload.topic && payload.topic.trim()) || '';

    const settingsPatch = {};
    let needsSettingsUpdate = false;
    if (!settings.subjects.some((s) => s.toLowerCase() === subject.toLowerCase())) {
      settingsPatch.subjects = [...settings.subjects, subject];
      needsSettingsUpdate = true;
    }
    if (topic) {
      const { map: nextTopicsMap, changed } = addTopicToMap(settings.topicsBySubject, subject, topic);
      if (changed) {
        settingsPatch.topicsBySubject = nextTopicsMap;
        needsSettingsUpdate = true;
      }
    }
    if (needsSettingsUpdate) {
      await api.updateSettings(settingsPatch);
    }

    const nowIso = new Date().toISOString();
    const row = {
      id,
      user_id: user.id,
      created_at: nowIso,
      updated_at: nowIso,
      subject,
      topic,
      question_text: questionText,
      image_path: imagePath,
      solve_duration_seconds: clampInt(payload.solveDurationSeconds, 10, 7200, settings.solveDurationSeconds),
      answer_window_seconds: clampInt(payload.answerWindowSeconds, 5, 120, settings.answerWindowSeconds),
      time_spent_seconds: null,
      status: 'in_progress',
      outcome: 'in_progress',
      user_answer: '',
      correct_answer: '',
      failure_reasons: [],
      failure_note: '',
      review_note: '',
      answered_at: null,
      reviewed_at: null
    };

    const { data, error } = await supabase.from('attempts').insert(row).select('*').single();
    if (error) throw new Error(error.message);
    const urlMap = await resolveSignedUrls(imagePath ? [imagePath] : []);
    return { attempt: mapSupabaseRow(data, imagePath ? urlMap.get(imagePath) || null : null) };
  },

  async updateAttempt(id, payload) {
    const user = await requireUser();
    const update = { updated_at: new Date().toISOString() };

    if (typeof payload.subject === 'string' && payload.subject.trim()) {
      update.subject = payload.subject.trim().slice(0, 48);
    }
    if (typeof payload.topic === 'string') update.topic = payload.topic.trim().slice(0, 80);
    if (typeof payload.questionText === 'string') update.question_text = payload.questionText.trim().slice(0, 20000);
    if (typeof payload.userAnswer === 'string') update.user_answer = payload.userAnswer.trim().slice(0, 4000);
    if (typeof payload.correctAnswer === 'string') update.correct_answer = payload.correctAnswer.trim().slice(0, 4000);
    if (typeof payload.failureNote === 'string') update.failure_note = payload.failureNote.trim().slice(0, 4000);
    if (typeof payload.reviewNote === 'string') update.review_note = payload.reviewNote.trim().slice(0, 4000);
    if (Array.isArray(payload.failureReasons)) {
      update.failure_reasons = payload.failureReasons.length === 0 ? [] : normalizeStringList(payload.failureReasons, []);
    }
    if (typeof payload.timeSpentSeconds === 'number' && Number.isFinite(payload.timeSpentSeconds)) {
      update.time_spent_seconds = Math.max(0, Math.round(payload.timeSpentSeconds));
    }
    if (typeof payload.status === 'string') update.status = payload.status;
    if (typeof payload.outcome === 'string') update.outcome = payload.outcome;
    if (payload.answeredAt !== undefined) update.answered_at = payload.answeredAt || null;
    if (payload.reviewedAt !== undefined) update.reviewed_at = payload.reviewedAt || null;

    const { data, error } = await supabase
      .from('attempts')
      .update(update)
      .eq('id', id)
      .eq('user_id', user.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);

    // Save newly typed subject/topic so they appear in future dropdowns
    if (data.subject || data.topic) {
      const settings = await api.getSettings();
      const patch = {};
      let dirty = false;
      if (data.subject && !settings.subjects.some((s) => s.toLowerCase() === data.subject.toLowerCase())) {
        patch.subjects = [...settings.subjects, data.subject];
        dirty = true;
      }
      if (data.subject && data.topic) {
        const { map: nextTopicsMap, changed } = addTopicToMap(settings.topicsBySubject, data.subject, data.topic);
        if (changed) {
          patch.topicsBySubject = nextTopicsMap;
          dirty = true;
        }
      }
      if (dirty) {
        await api.updateSettings(patch);
      }
    }

    const urlMap = await resolveSignedUrls(data.image_path ? [data.image_path] : []);
    return { attempt: mapSupabaseRow(data, data.image_path ? urlMap.get(data.image_path) || null : null) };
  },

  async deleteAttempt(id) {
    const user = await requireUser();
    const { data: existing } = await supabase
      .from('attempts')
      .select('image_path')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    const { error } = await supabase
      .from('attempts')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) throw new Error(error.message);

    if (existing?.image_path) {
      signedUrlCache.delete(existing.image_path);
      const { count } = await supabase
        .from('attempts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('image_path', existing.image_path);
      if (!count) {
        await supabase.storage.from(SCREENSHOTS_BUCKET).remove([existing.image_path]);
      }
    }
    return { ok: true, id };
  },

  async importAttemptsJson(jsonData) {
    const user = await requireUser();
    const list = Array.isArray(jsonData) ? jsonData : jsonData?.attempts;
    if (!Array.isArray(list)) {
      throw new Error('Invalid JSON file. Expected an export from Practice Logger.');
    }

    const rows = list
      .filter((a) => a && a.id)
      .map((a) => ({
        id: String(a.id),
        user_id: user.id,
        created_at: a.createdAt || new Date().toISOString(),
        updated_at: a.updatedAt || a.createdAt || new Date().toISOString(),
        subject: a.subject || 'General',
        topic: a.topic || '',
        question_text: a.questionText || '',
        image_path: null,
        solve_duration_seconds: Number(a.solveDurationSeconds) || 180,
        answer_window_seconds: Number(a.answerWindowSeconds) || 15,
        time_spent_seconds: a.timeSpentSeconds == null ? null : Number(a.timeSpentSeconds),
        status: a.status || 'pending_review',
        outcome: a.outcome || 'answered',
        user_answer: a.userAnswer || '',
        correct_answer: a.correctAnswer || '',
        failure_reasons: Array.isArray(a.failureReasons) ? a.failureReasons : [],
        failure_note: a.failureNote || '',
        review_note: a.reviewNote || '',
        answered_at: a.answeredAt || null,
        reviewed_at: a.reviewedAt || null
      }));

    if (rows.length > 0) {
      const { error } = await supabase.from('attempts').upsert(rows, { onConflict: 'id' });
      if (error) throw new Error(error.message);
    }

    if (jsonData?.settings && typeof jsonData.settings === 'object') {
      await api.updateSettings(jsonData.settings);
    }

    return { imported: rows.length };
  }
};
