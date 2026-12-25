import React, { useState, useRef, useEffect } from 'react';
import { UserProgress, UserSettings, VoiceProfileId } from '../types';
import { 
  User, 
  Volume2, 
  Languages, 
  Download, 
  Upload, 
  Check, 
  Save, 
  Sparkles, 
  Gauge, 
  ShieldCheck,
  Database,
  Trash2,
  RefreshCw,
  Radio,
  Clock,
  VolumeX,
  AlertCircle
} from 'lucide-react';
import { 
  NATURAL_VOICE_OPTIONS, 
  playNaturalVoice, 
  stopCurrentAudio 
} from '../services/speech';
import { normalizeUserProgress } from '../services/storage';
import { useTTS } from '../context/TTSContext';
import { uiLabel, isChineseVisible } from './BilingualText';

interface SettingsViewProps {
  progress: UserProgress;
  onUpdateProgress: (updater: UserProgress | ((prev: UserProgress) => UserProgress)) => void;
  onLogActivity: (title: string, titleZh: string, details?: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  progress,
  onUpdateProgress,
  onLogActivity,
}) => {
  const {
    cacheStats,
    refreshCacheStats,
    clearCache,
    availableSystemVoices,
    preferredSystemVoice,
    setPreferredSystemVoice,
    queueState,
    setVoiceId,
    setSpeed
  } = useTTS();

  const [settings, setSettings] = useState<UserSettings>({
    ...progress.settings,
    voiceId: progress.settings.voiceId || 'us-female',
    soundEffects: progress.settings.soundEffects !== false,
  });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [previewingSystemVoice, setPreviewingSystemVoice] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [showClearCacheConfirm, setShowClearCacheConfirm] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setStatusNotice({ type, text });
    setTimeout(() => {
      setStatusNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  // Keep voice/speed synced when updated externally (e.g. Global Player or Listening View)
  useEffect(() => {
    setSettings((prev) => {
      if (
        prev.voiceId === (progress.settings.voiceId || 'us-female') &&
        prev.voiceAccent === progress.settings.voiceAccent &&
        prev.voiceGender === progress.settings.voiceGender &&
        prev.speechRate === progress.settings.speechRate
      ) {
        return prev;
      }
      return {
        ...prev,
        voiceId: progress.settings.voiceId || 'us-female',
        voiceAccent: progress.settings.voiceAccent,
        voiceGender: progress.settings.voiceGender,
        speechRate: progress.settings.speechRate,
      };
    });
  }, [
    progress.settings.voiceId,
    progress.settings.voiceAccent,
    progress.settings.voiceGender,
    progress.settings.speechRate,
  ]);

  const handleSave = () => {
    const cleanName = settings.userName.trim() || 'Learner';
    const matchedVoice =
      NATURAL_VOICE_OPTIONS.find((v) => v.id === (settings.voiceId || 'us-female')) ||
      NATURAL_VOICE_OPTIONS[0];

    const finalSettings: UserSettings = {
      ...settings,
      userName: cleanName,
      voiceId: matchedVoice.id,
      voiceAccent: matchedVoice.accent,
      voiceGender: matchedVoice.gender,
      soundEffects: settings.soundEffects !== false,
    };

    setSettings(finalSettings);
    setVoiceId(matchedVoice.id);
    setSpeed(finalSettings.speechRate);

    onUpdateProgress((prev) => ({
      ...prev,
      settings: finalSettings,
    }));

    onLogActivity(
      'Updated App Settings',
      '更新学习偏好设置',
      `Voice: ${matchedVoice.name}, Goal: ${finalSettings.dailyGoalMinutes}m, Speed: ${finalSettings.speechRate}x`
    );
    setSaveSuccess(true);
    showNotice('success', 'Settings saved and applied across the app.');
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handlePreviewVoice = async (voiceId: VoiceProfileId, previewText: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    stopCurrentAudio();
    setPreviewingVoiceId(voiceId);

    const matched = NATURAL_VOICE_OPTIONS.find((v) => v.id === voiceId);
    const updatedVoiceSettings = {
      voiceId,
      voiceGender: matched?.gender || 'female',
      voiceAccent: matched?.accent || 'en-US',
    } as const;

    setSettings((prev) => ({
      ...prev,
      ...updatedVoiceSettings,
    }));
    setVoiceId(voiceId);

    await playNaturalVoice(previewText, {
      voiceId,
      accent: updatedVoiceSettings.voiceAccent,
      speed: settings.speechRate,
      onEnd: () => setPreviewingVoiceId(null),
      onError: () => setPreviewingVoiceId(null),
    });
  };

  const handlePreviewSystemVoice = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    stopCurrentAudio();
    setPreviewingSystemVoice(true);

    playNaturalVoice('Hello! This is your local system natural voice preview.', {
      forceBrowserFallback: true,
      speed: settings.speechRate,
      onEnd: () => setPreviewingSystemVoice(false),
      onError: () => setPreviewingSystemVoice(false),
    });
  };

  const handleConfirmClearCache = async () => {
    setClearingCache(true);
    await clearCache();
    setClearingCache(false);
    setShowClearCacheConfirm(false);
    showNotice('success', 'Cached audio cleared. New requests will re-download as needed.');
  };

  const selectVoice = (voiceId: VoiceProfileId) => {
    const matched = NATURAL_VOICE_OPTIONS.find((v) => v.id === voiceId);
    const voicePatch: Partial<UserSettings> = {
      voiceId,
      voiceGender: matched?.gender || 'female',
      voiceAccent: matched?.accent || 'en-US',
    };
    setSettings((prev) => ({ ...prev, ...voicePatch }));
    setVoiceId(voiceId);
    onUpdateProgress((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...voicePatch,
      },
    }));
  };

  const selectSpeed = (rate: number) => {
    setSettings((prev) => ({ ...prev, speechRate: rate }));
    setSpeed(rate);
    onUpdateProgress((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        speechRate: rate,
      },
    }));
  };

  // Export progress as JSON file
  const handleExportData = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(progress, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `my_english_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    onLogActivity('Exported Learning Backup', '导出学习进度备份');
    showNotice('success', 'Learning backup exported as JSON.');
  };

  // Import JSON backup
  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const raw = JSON.parse(event.target?.result as string) as Partial<UserProgress>;
        if (raw && Array.isArray(raw.learnedWords) && raw.settings && typeof raw.settings === 'object') {
          const normalized = normalizeUserProgress(raw);
          onUpdateProgress(normalized);
          setSettings(normalized.settings);
          setVoiceId(normalized.settings.voiceId || 'us-female');
          setSpeed(normalized.settings.speechRate || 1.0);
          onLogActivity('Imported Learning Backup', '导入学习进度备份');
          showNotice('success', 'Learning progress restored successfully from backup file!');
        } else {
          showNotice('error', 'Invalid backup file format.');
        }
      } catch {
        showNotice('error', 'Failed to parse backup JSON file.');
      } finally {
        if (importFileRef.current) {
          importFileRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const uiMode = progress.settings.bilingualMode;
  const showUiZh = isChineseVisible(uiMode);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      
      {/* 1. Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {uiLabel('Settings & Voice Preferences', '学习设置', uiMode)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Choose high-quality human-like teacher voices, manage audio cache, and customize your study plan.
          </p>
        </div>

        <button
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
        >
          {saveSuccess ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{saveSuccess ? 'Saved!' : 'Save Settings'}</span>
        </button>
      </div>

      {/* Inline Status Notice */}
      {statusNotice && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-2xl border text-xs font-medium animate-in fade-in duration-150 ${
            statusNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusNotice.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{statusNotice.text}</span>
        </div>
      )}

      {/* 2. High-Quality Natural Human-like Voice Selection */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-bold text-slate-900">
              {uiLabel('Teacher Voice Selection', '英语名师原声', uiMode)}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full">
            High-Quality Neural Voices
          </span>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          Select between American and British English neural teacher voices. Click "Preview" to audition each voice with natural intonation, pauses, and expressive rhythm.
        </p>

        {/* 4 Voice Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {NATURAL_VOICE_OPTIONS.map((voice) => {
            const isSelected = (settings.voiceId || 'us-female') === voice.id;
            const isPreviewing = previewingVoiceId === voice.id;

            return (
              <div
                key={voice.id}
                onClick={() => selectVoice(voice.id)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between space-y-3 ${
                  isSelected
                    ? 'bg-sky-50/70 border-sky-400 shadow-2xs ring-1 ring-sky-300'
                    : 'bg-slate-50/70 border-slate-200/90 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                        isSelected ? 'border-sky-500 bg-sky-500' : 'border-slate-300 bg-white'
                      }`}>
                        {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                      <span className="font-bold text-sm text-slate-900">{voice.name}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {voice.accentLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    {voice.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 capitalize">
                    {voice.gender} · {voice.accent}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => handlePreviewVoice(voice.id, voice.previewText, e)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      isPreviewing
                        ? 'bg-amber-500 text-white animate-pulse'
                        : 'bg-white border border-slate-200 text-slate-700 hover:text-sky-600 hover:bg-sky-50'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{isPreviewing ? 'Playing...' : uiLabel('Preview', '试听', uiMode, 'parens')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Speed Controls with Pitch Preservation */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              {showUiZh
                ? 'Playback Speed · 语速控制 (Natural Pitch Preserved)'
                : 'Playback Speed (Natural Pitch Preserved)'}
            </span>
            <span className="font-bold text-sky-600">{settings.speechRate}x</span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[0.75, 1.0, 1.25, 1.5].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => selectSpeed(rate)}
                className={`py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                  settings.speechRate === rate
                    ? 'bg-sky-500 text-white border-sky-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {rate}x {rate === 0.75 ? '(Learner)' : rate === 1.0 ? '(Normal)' : '(Fast)'}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400">
            Speed adjustments preserve the natural vocal pitch and rhythm without chipmunk or robotic distortion.
          </p>
        </div>
      </div>

      {/* 3. Audio Cache & Gemini Rate-Limit Management */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">
              {uiLabel('Persistent Audio Cache & Free-Tier Optimization', '离线音频缓存与限额保护', uiMode)}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
            IndexedDB Active
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Google Gemini Free Tier allows <strong>3 requests per minute (3 RPM)</strong>. To keep the app 100% free and lightning fast:
        </p>
        <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
          <li><strong>Persistent IndexedDB Storage:</strong> Every sentence and vocabulary word synthesized by Gemini is cached permanently in your browser. Replaying it uses 0 API calls and loads instantly (0ms latency).</li>
          <li><strong>Rate-Limiting Queue (21s interval):</strong> Enforces a safe 21-second delay between new API requests to mathematically avoid HTTP 429 quota exhaustion.</li>
          <li><strong>Smart Fallback:</strong> While cooling down or if you prefer not to wait, the player automatically plays using your device's natural voice.</li>
        </ul>

        {/* Cache status metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/70">
            <div className="text-[11px] text-slate-500">Cached Audio Tracks</div>
            <div className="text-lg font-bold text-slate-900 mt-0.5">{cacheStats.count} items</div>
          </div>
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/70">
            <div className="text-[11px] text-slate-500">Estimated Cache Size</div>
            <div className="text-lg font-bold text-slate-900 mt-0.5">{formatBytes(cacheStats.totalEstimatedBytes)}</div>
          </div>
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/70">
            <div className="text-[11px] text-slate-500">Queue Cooldown Status</div>
            <div className="text-lg font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
              {queueState.cooldownRemainingSeconds > 0 ? (
                <span className="text-amber-600 flex items-center gap-1">
                  <Clock className="w-4 h-4 animate-spin" />
                  {queueState.cooldownRemainingSeconds}s wait
                </span>
              ) : (
                <span className="text-emerald-600">Ready (0s wait)</span>
              )}
            </div>
          </div>
        </div>

        {/* Cache Actions */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={refreshCacheStats}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Stats</span>
          </button>

          {!showClearCacheConfirm ? (
            <button
              type="button"
              onClick={() => setShowClearCacheConfirm(true)}
              disabled={cacheStats.count === 0 || clearingCache}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-50 text-xs font-medium rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{clearingCache ? 'Clearing...' : 'Clear Audio Cache'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-rose-700 font-medium">Clear all cached audio?</span>
              <button
                type="button"
                onClick={handleConfirmClearCache}
                disabled={clearingCache}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {clearingCache ? 'Clearing...' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setShowClearCacheConfirm(false)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* 4. Natural Fallback System Voice Selector */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-800">
              <Radio className="w-3.5 h-3.5 text-sky-600" />
              <span>{uiLabel('Preferred Fallback System Voice', '本地系统备用语音', uiMode)}</span>
            </div>
            <button
              type="button"
              onClick={handlePreviewSystemVoice}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                previewingSystemVoice
                  ? 'bg-amber-500 text-white animate-pulse'
                  : 'bg-white border border-slate-200 text-slate-700 hover:text-sky-600 hover:bg-sky-50'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{previewingSystemVoice ? 'Playing...' : uiLabel('Test Voice', '测试系统音', uiMode, 'parens')}</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500">
            When Gemini quota is cooling down or offline, this system voice provides instant pronunciation. We automatically prioritize natural/neural voices installed on your operating system.
          </p>

          <select
            value={preferredSystemVoice || ''}
            onChange={(e) => setPreferredSystemVoice(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-hidden focus:border-sky-500 cursor-pointer"
          >
            <option value="">Auto (Best detected natural English voice)</option>
            {availableSystemVoices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang}) {v.localService ? '· Local' : '· Online'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 5. Learner Profile & Daily Goal */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <User className="w-4 h-4 text-sky-600" />
          <h2 className="text-sm font-bold text-slate-900">
            {uiLabel('Learner Profile & Goals', '学习者档案与每日目标', uiMode)}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              {uiLabel('Your Name / Nickname', '称呼', uiMode, 'parens')}
            </label>
            <input
              type="text"
              value={settings.userName}
              onChange={(e) => setSettings({ ...settings, userName: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-sky-500 text-sm font-medium"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              {uiLabel('Daily Study Goal', '每日学习目标时长', uiMode, 'parens')}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[10, 15, 20, 30].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setSettings({ ...settings, dailyGoalMinutes: min })}
                  className={`py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                    settings.dailyGoalMinutes === min
                      ? 'bg-sky-500 text-white border-sky-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 6. Bilingual Display Mode & Sound Effects */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Languages className="w-4 h-4 text-sky-600" />
          <h2 className="text-sm font-bold text-slate-900">
            {uiLabel('Bilingual Preference & Sound Effects', '双语显示与音效', uiMode)}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {[
            { id: 'both', label: 'Bilingual (Default)', zh: '总是显示中英双语', desc: 'Always show English & Chinese' },
            { id: 'click', label: 'Click to Reveal', zh: '点击才显示中文', desc: 'Hide Chinese until clicked' },
            { id: 'english-only', label: 'English Immersion', zh: '纯英文沉浸模式', desc: 'Pure English everywhere' },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setSettings({ ...settings, bilingualMode: mode.id as UserSettings['bilingualMode'] })}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                settings.bilingualMode === mode.id
                  ? 'bg-sky-50 border-sky-400 text-sky-900 shadow-2xs font-semibold'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="font-bold text-xs">{mode.label}</div>
              <div className="text-[11px] text-slate-500">{showUiZh ? mode.zh : mode.desc}</div>
            </button>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {settings.soundEffects !== false ? (
              <Volume2 className="w-4 h-4 text-sky-600 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <div>
              <div className="text-xs font-bold text-slate-800">
                {uiLabel('Quiz Sound Effects', '练习提示音效', uiMode)}
              </div>
              <div className="text-[11px] text-slate-500">
                Play gentle chimes for correct, incorrect, and completed quizzes.
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEffects !== false}
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                soundEffects: prev.soundEffects === false ? true : false,
              }))
            }
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              settings.soundEffects !== false ? 'bg-sky-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-xs ${
                settings.soundEffects !== false ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 7. Data Backup & Local Storage */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Download className="w-4 h-4 text-sky-600" />
          <h2 className="text-sm font-bold text-slate-900">
            {uiLabel('Backup & Export Data', '数据备份与恢复', uiMode)}
          </h2>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          Your learning progress and custom lessons are preserved in your browser's local storage and IndexedDB. You can export a JSON backup at any time to preserve your vocabulary mastery and streaks.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            onClick={handleExportData}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-sky-600" />
            <span>{uiLabel('Export Learning Progress', '导出 JSON', uiMode, 'parens')}</span>
          </button>

          <input
            ref={importFileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportData}
            className="hidden"
          />
          <button
            onClick={() => importFileRef.current?.click()}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-sky-600" />
            <span>{uiLabel('Import Backup', '恢复数据', uiMode, 'parens')}</span>
          </button>
        </div>
      </div>

    </div>
  );
};
