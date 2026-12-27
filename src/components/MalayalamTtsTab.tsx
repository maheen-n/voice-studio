import { useState } from 'react';
import { Download, Loader2, Play, Sparkles, Volume2 } from 'lucide-react';

const SAMPLE_PHRASES = [
  { label: 'Greeting', text: 'നമസ്കാരം, സുഖമാണോ?' },
  { label: 'Weather', text: 'ഇന്ന് നല്ല മഴയാണ്.' },
  { label: 'Numbers', text: 'ഇന്ന് തീയതി 27 ആണ്, സമയം 10 മണി.' },
  { label: 'Tech', text: 'ഇന്ന് വൈകുന്നേരം ഒരു മീറ്റിംഗ് ഉണ്ട്.' },
];

export function MalayalamTtsTab() {
  const [text, setText] = useState('നമസ്കാരം, സുഖമാണോ?');
  const [speed, setSpeed] = useState(1.0);
  const [pitchShift, setPitchShift] = useState(0.0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const handleSynthesize = async () => {
    if (!text.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim(), speed, pitchShift }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Server returned ${res.status}`);
      }

      const blob = await res.blob();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to synthesize speech');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="hero-card tts-card">
      <div className="tts-header">
        <div className="tts-title-group">
          <div className="tts-badge">
            <Sparkles size={14} /> Malayalam Tiny Voca (24 kHz)
          </div>
          <h2>Malayalam Text-to-Speech</h2>
          <p className="subtitle">
            Enter Malayalam script or numbers. English words should be written in Malayalam script (e.g. മീറ്റിംഗ്).
          </p>
        </div>
      </div>

      <div className="tts-samples">
        <span className="control-label">Samples:</span>
        {SAMPLE_PHRASES.map((s) => (
          <button
            key={s.label}
            type="button"
            className="sample-chip"
            onClick={() => setText(s.text)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <textarea
        className="tts-textarea"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="മലയാളത്തിൽ ടൈപ്പ് ചെയ്യുക…"
        dir="auto"
      />

      <div className="tts-controls">
        <div className="slider-group">
          <label className="control-label">
            Speed: <span className="mono">{speed.toFixed(2)}×</span>
          </label>
          <input
            type="range"
            min="0.6"
            max="1.5"
            step="0.05"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          />
        </div>

        <div className="slider-group">
          <label className="control-label">
            Pitch Shift: <span className="mono">{pitchShift >= 0 ? `+${pitchShift.toFixed(2)}` : pitchShift.toFixed(2)}</span>
          </label>
          <input
            type="range"
            min="-0.25"
            max="0.25"
            step="0.01"
            value={pitchShift}
            onChange={(e) => setPitchShift(Number(e.target.value))}
          />
        </div>

        <button
          type="button"
          className="btn-primary-tts"
          disabled={!text.trim() || loading}
          onClick={handleSynthesize}
        >
          {loading ? <Loader2 size={16} className="spin" /> : <Play size={16} fill="currentColor" />}
          {loading ? 'Synthesizing…' : 'Speak Malayalam'}
        </button>
      </div>

      {error && (
        <div className="tts-error" role="alert">
          <Volume2 size={16} />
          <span>{error}</span>
        </div>
      )}

      {audioUrl && (
        <div className="tts-player-box">
          <audio src={audioUrl} controls autoPlay className="audio-player" />
          <a href={audioUrl} download="malayalam-tiny-voca.wav" className="btn-secondary">
            <Download size={15} /> Download WAV
          </a>
        </div>
      )}
    </section>
  );
}
