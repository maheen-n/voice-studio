import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileAudio,
  Languages,
  Mic,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { MODELS, langName } from './tinyasr/models';
import { WordToken, useTinyAsr } from './hooks/useTinyAsr';
import { MalayalamTtsTab } from './components/MalayalamTtsTab';

function formatWords(ws: WordToken[]) {
  return ws
    .map((w, i) => {
      if (w.text === '\n' || w.text === '\n\n') return w.text;
      return (i && !w.join ? ' ' : '') + w.text;
    })
    .join('');
}

export function App() {
  const {
    ready,
    threadsCount,
    busy,
    isRecording,
    audioLevel,
    selectedModel,
    setSelectedModel,
    selectedLang,
    setSelectedLang,
    status,
    download,
    lidInfo,
    paragraphs,
    paraSources,
    openWords,
    tailWords,
    fileProgress,
    hasRecordingAudio,
    activeAudioSrc,
    setActiveAudioSrc,
    toggleRecord,
    clearTranscript,
    transcribeFile,
    downloadWav,
  } = useTinyAsr();

  const [activeTab, setActiveTab] = useState<'asr' | 'tts'>('asr');
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [playbackTime, setPlaybackTime] = useState<number | null>(null);

  const playerRef = useRef<HTMLVideoElement | null>(null);
  const transcriptRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentModel = selectedModel === 'auto' ? null : MODELS[Number(selectedModel)];

  const fullText = useMemo(() => {
    const committed = paragraphs
      .filter((p) => p.length > 0)
      .map((p) => formatWords(p))
      .join('\n\n');
    const open = openWords.length ? (committed ? ' ' : '') + formatWords(openWords) : '';
    const tail = tailWords.length ? ((committed || open) ? ' ' : '') + formatWords(tailWords) : '';
    return committed + open + tail;
  }, [paragraphs, openWords, tailWords]);

  useEffect(() => {
    const el = transcriptRef.current;
    if (!el) return;
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 60;
    if (nearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  }, [fullText]);

  const handleCopy = async () => {
    if (!fullText.trim()) return;
    await navigator.clipboard.writeText(fullText.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleWordClick = (paraIdx: number, timeSec: number) => {
    const src = paraSources[paraIdx];
    const pl = playerRef.current;
    if (!src || !pl) return;
    if (activeAudioSrc?.paraIndex !== paraIdx) {
      setActiveAudioSrc({ src, paraIndex: paraIdx, isVideo: false });
      pl.addEventListener(
        'loadedmetadata',
        () => {
          pl.currentTime = timeSec;
          pl.play().catch(() => {});
        },
        { once: true }
      );
    } else {
      pl.currentTime = timeSec;
      pl.play().catch(() => {});
    }
  };

  // Compute which word is highlighted during playback
  const activeWordKey = useMemo(() => {
    if (playbackTime === null || !activeAudioSrc) return null;
    const p = paragraphs[activeAudioSrc.paraIndex];
    if (!p) return null;
    let bestIdx = -1;
    for (let i = 0; i < p.length; i++) {
      if (p[i].start <= playbackTime) bestIdx = i;
    }
    return bestIdx >= 0 ? `${activeAudioSrc.paraIndex}-${bestIdx}` : null;
  }, [activeAudioSrc, paragraphs, playbackTime]);

  const waveBars = useMemo(() => {
    return Array.from({ length: 18 }, (_, i) => {
      const dist = Math.abs(i - 8.5) / 8.5;
      const base = isRecording ? 0.25 + audioLevel * (1 - dist * 0.65) : 0.14;
      return Math.max(0.12, Math.min(1, base));
    });
  }, [audioLevel, isRecording]);

  return (
    <div
      className={`app-shell ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files[0];
        if (f) transcribeFile(f);
      }}
    >
      <div className="container">
        <header className="header">
          <div className="brand">
            <div className="brand-icon">
              <Volume2 size={20} />
            </div>
            <div>
              <h1>Voice Studio</h1>
              <p className="subtitle">
                <a href="https://github.com/dkaraush/tinyasr" target="_blank" rel="noreferrer">
                  TinyASR
                </a>{' '}
                (75-language Speech-to-Text) &bull;{' '}
                <a href="https://github.com/AslamSDM/malayalam-tiny-voca" target="_blank" rel="noreferrer">
                  Malayalam Tiny Voca
                </a>{' '}
                (Text-to-Speech)
              </p>
            </div>
          </div>

          <div className="pill-row">
            <span className={`pill ${ready ? 'pill-ready' : ''}`}>
              <span className={`dot ${ready ? 'dot-green' : 'dot-amber'}`} />
              {ready ? `Engine Ready (${threadsCount}T)` : 'Loading Engine…'}
            </span>
          </div>
        </header>

        <nav className="tab-bar" role="tablist" aria-label="Studio modes">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'asr'}
            className={`tab-btn ${activeTab === 'asr' ? 'active' : ''}`}
            onClick={() => setActiveTab('asr')}
          >
            <Mic size={15} /> Speech to Text (75 Languages)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tts'}
            className={`tab-btn ${activeTab === 'tts' ? 'active' : ''}`}
            onClick={() => setActiveTab('tts')}
          >
            <Volume2 size={15} /> Malayalam TTS (Tiny Voca)
          </button>
        </nav>

        {activeTab === 'tts' ? (
          <MalayalamTtsTab />
        ) : (
          <>
        <section className="hero-card">
          <div className="record-stage">
            <button
              type="button"
              className={`record-btn ${isRecording ? 'recording' : ''}`}
              disabled={!ready || (busy && !isRecording)}
              onClick={toggleRecord}
              aria-label={isRecording ? 'Stop recording' : 'Start recording'}
              style={{
                boxShadow: isRecording
                  ? `0 0 0 ${8 + audioLevel * 22}px rgba(239, 68, 68, ${0.15 + audioLevel * 0.25})`
                  : undefined,
              }}
            >
              {isRecording ? <Square size={28} fill="currentColor" /> : <Mic size={30} />}
            </button>

            <div className="record-meta">
              <div className="record-title">
                {isRecording ? 'Recording Live — Click to Stop' : 'Click to Record Audio'}
              </div>
              <div className="waveform" aria-hidden="true">
                {waveBars.map((h, i) => (
                  <span
                    key={i}
                    className={`wave-bar ${isRecording ? 'active' : ''}`}
                    style={{ transform: `scaleY(${h})` }}
                  />
                ))}
              </div>
              <div className="status-line">{status}</div>
            </div>
          </div>

          <div className="controls-bar">
            <div className="control-group">
              <label htmlFor="model-select" className="control-label">
                <Languages size={14} /> Model
              </label>
              <select
                id="model-select"
                value={selectedModel}
                disabled={!ready || busy || isRecording}
                onChange={(e) => setSelectedModel(e.target.value)}
              >
                <option value="auto">Auto-detect language</option>
                {MODELS.map((m, i) => (
                  <option key={m.file} value={String(i)}>
                    {m.name} ({m.mb} MB)
                  </option>
                ))}
              </select>
            </div>

            {currentModel && (
              <div className="control-group">
                <label htmlFor="lang-select" className="control-label">
                  Language
                </label>
                <select
                  id="lang-select"
                  value={selectedLang}
                  disabled={!ready || busy || isRecording}
                  onChange={(e) => {
                    const t = e.target.value;
                    setSelectedLang(t);
                    if (t.includes('-')) {
                      try {
                        localStorage.setItem('tinyasr.variant.' + t.split('-')[0].toLowerCase(), t);
                      } catch {
                        // ignore
                      }
                    }
                  }}
                >
                  {currentModel.langs.map((l) => (
                    <option key={l} value={l}>
                      {langName(l)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="actions-group">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) transcribeFile(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn-secondary"
                disabled={!ready || busy || isRecording}
                onClick={() => fileInputRef.current?.click()}
              >
                <FileAudio size={15} /> Transcribe File
              </button>

              {hasRecordingAudio && (
                <button type="button" className="btn-secondary" onClick={downloadWav}>
                  <Download size={15} /> Save WAV
                </button>
              )}

              <button
                type="button"
                className="btn-secondary"
                disabled={!fullText.trim()}
                onClick={handleCopy}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? 'Copied' : 'Copy'}
              </button>

              <button
                type="button"
                className="btn-secondary btn-ghost"
                disabled={!ready || !fullText.trim()}
                onClick={clearTranscript}
              >
                <Trash2 size={15} /> Clear
              </button>
            </div>
          </div>

          {download && (
            <div className="progress-banner">
              <div className="progress-text">
                <span>
                  {download.phase === 'downloading'
                    ? `Downloading ${download.name} model…`
                    : `Loading ${download.name} into memory…`}
                </span>
                <span>
                  {(download.loaded / 1e6).toFixed(1)} / {(download.total / 1e6).toFixed(1)} MB
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, (download.loaded / Math.max(download.total, 1)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {fileProgress !== null && (
            <div className="progress-banner">
              <div className="progress-text">
                <span>Transcribing audio file…</span>
                <span>{Math.round(fileProgress * 100)}%</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${Math.min(100, fileProgress * 100)}%` }} />
              </div>
            </div>
          )}

          {lidInfo && (
            <div className="lid-banner">
              <span className="lid-label">Detected ({lidInfo.sec.toFixed(1)}s speech):</span>
              {lidInfo.top.slice(0, 4).map((t) => (
                <span key={t.lang} className="lid-chip">
                  {t.lang} {Math.round(t.p * 100)}%
                </span>
              ))}
            </div>
          )}
        </section>

        {activeAudioSrc && (
          <div className="player-wrap">
            <video
              ref={playerRef}
              src={activeAudioSrc.src}
              controls
              className={activeAudioSrc.isVideo ? 'video-player' : 'audio-player'}
              onTimeUpdate={(e) => setPlaybackTime((e.target as HTMLVideoElement).currentTime)}
              onEnded={() => setPlaybackTime(null)}
            />
          </div>
        )}

        <section className="transcript-card">
          <div className="transcript-header">
            <span>Transcript</span>
            {fullText.trim() && (
              <span className="word-count">
                {fullText.trim().split(/\s+/).length} words
              </span>
            )}
          </div>
          <div ref={transcriptRef} className="transcript-body" dir="auto">
            {!fullText ? (
              <div className="empty-state">
                Press <strong>Record</strong> and speak into your microphone, or drag &amp; drop any audio or video file here.
              </div>
            ) : (
              <>
                {paragraphs.map((p, pi) => {
                  if (!p.length) return null;
                  const clickable = Boolean(paraSources[pi]);
                  return (
                    <p key={pi} className="para">
                      {p.map((w, wi) => {
                        if (w.text === '\n' || w.text === '\n\n') return w.text;
                        const prefix = wi > 0 && !w.join ? ' ' : '';
                        const isNow = activeWordKey === `${pi}-${wi}`;
                        return (
                          <span key={wi}>
                            {prefix}
                            {clickable ? (
                              <span
                                className={`word-click ${isNow ? 'word-now' : ''}`}
                                onClick={() => handleWordClick(pi, w.start)}
                                title={`Play from ${w.start.toFixed(2)}s`}
                              >
                                {w.text}
                              </span>
                            ) : (
                              w.text
                            )}
                          </span>
                        );
                      })}
                    </p>
                  );
                })}
                {openWords.length > 0 && (
                  <span className="open-words">
                    {paragraphs.some((p) => p.length > 0) && !openWords[0].join ? ' ' : ''}
                    {formatWords(openWords)}
                  </span>
                )}
                {tailWords.length > 0 && (
                  <span className="tail-words">
                    {(paragraphs.some((p) => p.length > 0) || openWords.length > 0) && !tailWords[0].join ? ' ' : ''}
                    {formatWords(tailWords)}
                  </span>
                )}
              </>
            )}
          </div>
        </section>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
