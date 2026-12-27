import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MODELS,
  MODEL_OF,
  LID_AT,
  LID_MOVE,
  codeForLang,
  langName,
  lastLang,
  saveLang,
  savedLang,
  variantOf,
} from '../tinyasr/models';
import {
  ASR_WORKER_SRC,
  HELPER_SRC,
  LID_WORKER_SRC,
  createEngineWorker,
  encodeWav,
  fetchModelFile,
  gunzip,
  pickWasm,
  speechOnly,
} from '../tinyasr/workers';

export interface WordToken {
  text: string;
  start: number;
  join?: boolean;
}

export interface DownloadState {
  name: string;
  loaded: number;
  total: number;
  phase: 'downloading' | 'loading';
}

export interface LidPrediction {
  lang: string;
  p: number;
}

interface RecordingSession {
  stream: MediaStream;
  ctx: AudioContext;
  analyser: AnalyserNode;
  rafId: number;
  lang: string | null;
  file: string;
  step: number;
  busy: boolean;
  done: boolean;
  confirmed: boolean;
  cleared: boolean;
  paraIndex: number;
}

export function useTinyAsr() {
  const [ready, setReady] = useState(false);
  const [threadsCount, setThreadsCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [selectedModel, setSelectedModel] = useState<string>('auto');
  const [selectedLang, setSelectedLang] = useState<string>('en');
  const [status, setStatus] = useState<string>('Initializing speech engine…');
  const [download, setDownload] = useState<DownloadState | null>(null);
  const [lidInfo, setLidInfo] = useState<{ sec: number; top: LidPrediction[]; sure: boolean; minP: number } | null>(null);
  const [paragraphs, setParagraphs] = useState<WordToken[][]>([[]]);
  const [paraSources, setParaSources] = useState<(string | null)[]>([null]);
  const [openWords, setOpenWords] = useState<WordToken[]>([]);
  const [tailWords, setTailWords] = useState<WordToken[]>([]);
  const [fileProgress, setFileProgress] = useState<number | null>(null);
  const [hasRecordingAudio, setHasRecordingAudio] = useState(false);
  const [activeAudioSrc, setActiveAudioSrc] = useState<{ src: string; paraIndex: number; isVideo: boolean } | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const lidWorkerRef = useRef<Worker | null>(null);
  const lidLangsRef = useRef<string[] | null>(null);
  const lidSeqRef = useRef(0);
  const lidWaitRef = useRef<Record<number, (probs: Float32Array | null) => void>>({});
  const loadedModelsRef = useRef<Record<string, boolean>>({});
  const loadingModelsRef = useRef<Record<string, { p: Promise<void>; done: () => void }>>({});
  const recRef = useRef<RecordingSession | null>(null);
  const recAudioRef = useRef<Float32Array[]>([]);
  const fileModeRef = useRef(false);
  const paragraphsRef = useRef<WordToken[][]>([[]]);
  paragraphsRef.current = paragraphs;

  const isAuto = selectedModel === 'auto';

  useEffect(() => {
    if (selectedModel !== 'auto') {
      const m = MODELS[Number(selectedModel)];
      if (m) {
        const ui = (navigator.language || 'en').slice(0, 2);
        const v = variantOf(m, ui);
        setSelectedLang((prev) => (m.langs.includes(prev) ? prev : m.langs.includes(v) ? v : m.langs[0]));
      }
    }
  }, [selectedModel]);

  useEffect(() => {
    let cancelled = false;
    const threads =
      self.crossOriginIsolated && typeof SharedArrayBuffer === 'function'
        ? Math.min(4, navigator.hardwareConcurrency || 1)
        : 1;

    async function bootLid() {
      try {
        const [wasm, model, mt] = await Promise.all([
          pickWasm('tinyasr'),
          fetchModelFile('/models/tinylid.bin')
            .then((r) => r.arrayBuffer())
            .then(gunzip),
          threads > 1 ? pickWasm('tinyasr-mt').catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        const lw = createEngineWorker(LID_WORKER_SRC);
        lidWorkerRef.current = lw;
        lw.onmessage = (ev) => {
          const m = ev.data;
          if (m.type === 'ready') lidLangsRef.current = m.langs;
          else if (m.type === 'probs') {
            lidWaitRef.current[m.id]?.(m.probs);
            delete lidWaitRef.current[m.id];
          }
        };
        lw.postMessage(
          { type: 'init', wasm, model, mt, threads, helper: HELPER_SRC },
          [wasm, model].concat(mt ? [mt] : [])
        );
      } catch (err) {
        console.warn('tinylid boot:', err);
      }
    }

    async function bootAsr() {
      try {
        bootLid();
        const [wasm, vad, para, mt] = await Promise.all([
          pickWasm('tinyasr'),
          fetchModelFile('/models/silero_vad.onnx')
            .then((r) => r.arrayBuffer())
            .then(gunzip),
          fetchModelFile('/models/tinypar.tpar')
            .then((r) => r.arrayBuffer())
            .then(gunzip)
            .catch(() => null),
          threads > 1 ? pickWasm('tinyasr-mt').catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        const w = createEngineWorker(ASR_WORKER_SRC);
        workerRef.current = w;
        w.onmessage = (ev) => {
          const m = ev.data;
          if (m.type === 'ready') {
            setThreadsCount(m.threads);
            setReady(true);
            setStatus(
              `Ready${m.threads > 1 ? ` (${m.threads} WASM threads)` : ''}. Click Record to start — the ~33 MB model downloads once on first use.`
            );
          } else if (m.type === 'loaded') {
            loadedModelsRef.current[m.file] = true;
            setDownload(null);
            loadingModelsRef.current[m.file]?.done();
          } else if (m.type === 'error') {
            setStatus('Error: ' + m.text);
            setBusy(false);
          } else if (m.type === 'events') {
            setParagraphs((prev) => {
              const next = prev.map((p) => [...p]);
              if (m.reset) {
                next[next.length - 1] = [];
              }
              for (const e of m.ev) {
                if (e.type === 'commit') {
                  next[next.length - 1].push(...e.words);
                } else if (e.type === 'replace') {
                  next[next.length - 1] = [...e.words];
                }
              }
              return next;
            });
            for (const e of m.ev) {
              if (e.type === 'commit' || e.type === 'replace') {
                setOpenWords([]);
                setTailWords([]);
              } else if (e.type === 'partial') {
                setOpenWords(e.open);
                setTailWords(e.tail);
              }
            }
          } else if (m.type === 'progress') {
            setFileProgress(m.done);
            setStatus(`Transcribing… ${Math.round(100 * m.done)}%`);
          } else if (m.type === 'filedone') {
            setFileProgress(null);
            setStatus(
              `Done (${langName(m.lang)}): ${(1 / m.rtf).toFixed(1)}× faster than real time. Click any word to play from there.`
            );
            setBusy(false);
          }
        };
        w.postMessage(
          { type: 'init', wasm, vad, para, mt, threads, helper: HELPER_SRC },
          [wasm, vad].concat(para ? [para] : []).concat(mt ? [mt] : [])
        );
      } catch (err: unknown) {
        setStatus('Failed to initialize speech engine: ' + (err instanceof Error ? err.message : String(err)));
      }
    }

    bootAsr();
    return () => {
      cancelled = true;
      workerRef.current?.terminate();
      lidWorkerRef.current?.terminate();
    };
  }, []);

  const getModel = useCallback((mi: number): Promise<void> => {
    const M = MODELS[mi];
    if (!M) return Promise.reject(new Error('Unknown model'));
    if (loadedModelsRef.current[M.file]) return Promise.resolve();
    if (loadingModelsRef.current[M.file]) return loadingModelsRef.current[M.file].p;

    let done!: () => void;
    const p = new Promise<void>((r) => {
      done = r;
    });
    loadingModelsRef.current[M.file] = { p, done };

    (async () => {
      try {
        const r = await fetchModelFile('https://dkaraush.github.io/tinyasr/models/' + M.file);
        const total = Number(r.headers.get('content-length')) || M.mb * 1e6;
        const rd = r.body?.getReader();
        if (!rd) throw new Error('ReadableStream unavailable');
        const parts: Uint8Array[] = [];
        let got = 0;
        setDownload({ name: M.name, loaded: 0, total, phase: 'downloading' });
        for (;;) {
          const { done: d, value } = await rd.read();
          if (d) break;
          if (value) {
            parts.push(value);
            got += value.length;
            setDownload({ name: M.name, loaded: got, total, phase: 'downloading' });
          }
        }
        setDownload({ name: M.name, loaded: total, total, phase: 'loading' });
        const buf = await gunzip(await new Blob(parts as BlobPart[]).arrayBuffer());
        workerRef.current?.postMessage({ type: 'model', file: M.file, buf }, [buf]);
      } catch (err: unknown) {
        setDownload(null);
        delete loadingModelsRef.current[M.file];
        setStatus(`Could not download ${M.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    })();

    return p;
  }, []);

  const detect = useCallback((x: Float32Array): Promise<{ lang: string; p: number; top: LidPrediction[] } | null> => {
    if (!lidWorkerRef.current || !lidLangsRef.current) return Promise.resolve(null);
    const id = ++lidSeqRef.current;
    return new Promise((res) => {
      lidWaitRef.current[id] = (probs) => {
        if (!probs || !lidLangsRef.current) return res(null);
        const top = [...probs]
          .map((p, i) => ({ lang: lidLangsRef.current![i], p }))
          .sort((a, b) => b.p - a.p)
          .slice(0, 5);
        res({ lang: top[0].lang, p: top[0].p, top });
      };
      lidWorkerRef.current!.postMessage({ type: 'predict', id, x }, [x.buffer]);
    });
  }, []);

  const verdict = useCallback(
    async (x: Float32Array, sec: number, minP: number) => {
      const sp = speechOnly(x);
      if (sp.length < sec * 16000) return undefined;
      const r = await detect(sp.slice(0, sec * 16000));
      if (r) {
        const sure = r.p >= minP && r.lang !== 'other';
        setLidInfo({ sec, top: r.top, sure, minP });
        return { ...r, sure };
      }
      return null;
    },
    [detect]
  );

  const switchTo = useCallback(
    async (rec: RecordingSession, r: { lang: string; p: number }, sure = true) => {
      const mi = MODEL_OF[r.lang];
      if (mi === undefined) return;
      if (recRef.current === rec) {
        setStatus(
          `Listening… switching to ${langName(r.lang)} (${Math.round(100 * r.p)}%)${
            loadedModelsRef.current[MODELS[mi].file] ? '' : ', downloading model'
          }`
        );
      }
      await getModel(mi);
      if ((recRef.current && recRef.current !== rec) || fileModeRef.current || rec.cleared) return;
      rec.lang = r.lang;
      rec.file = MODELS[mi].file;
      const live = recRef.current === rec;
      workerRef.current?.postMessage({
        type: 'replay',
        file: rec.file,
        lang: codeForLang(rec.file, r.lang),
        chunks: recAudioRef.current.map((c) => c.slice()),
        finish: !live,
      });
      const what = `${langName(r.lang)} (${sure ? 'detected' : 'likeliest'}, ${Math.round(100 * r.p)}%)`;
      setStatus(live ? `Listening… ${what}` : `Done: ${what}`);
    },
    [getModel]
  );

  const autoStep = useCallback(
    (rec: RecordingSession) => {
      if (rec.busy || rec.done || rec.step >= LID_AT.length) return;
      const [sec, minP] = LID_AT[rec.step];
      const n = recAudioRef.current.reduce((a, c) => a + c.length, 0);
      if (n < sec * 16000) return;
      rec.busy = true;
      const x = new Float32Array(n);
      let k = 0;
      for (const c of recAudioRef.current) {
        x.set(c, k);
        k += c.length;
      }
      verdict(x, sec, minP).then((r) => {
        rec.busy = false;
        if (r !== undefined) rec.step++;
        if (!r || !r.sure) return;
        if (!(r.lang in MODEL_OF)) {
          if (recRef.current === rec) {
            setStatus(`Listening… sounds like ${langName(r.lang)} (${Math.round(100 * r.p)}%), keeping ${langName(rec.lang || 'en')}`);
          }
          return;
        }
        if (r.lang === rec.lang) {
          rec.confirmed = true;
          saveLang(r.lang);
          if (recRef.current === rec) {
            setStatus(`Listening… ${langName(r.lang)} (detected, ${Math.round(100 * r.p)}%)`);
          }
          return;
        }
        if (rec.confirmed && r.p < 0.8) return;
        saveLang(r.lang);
        rec.confirmed = true;
        switchTo(rec, r);
      });
    },
    [switchTo, verdict]
  );

  const finalCheck = useCallback(
    async (rec: RecordingSession) => {
      if (rec.confirmed || !recAudioRef.current.length) return;
      const n = recAudioRef.current.reduce((a, c) => a + c.length, 0);
      const x = new Float32Array(n);
      let k = 0;
      for (const c of recAudioRef.current) {
        x.set(c, k);
        k += c.length;
      }
      const sec = speechOnly(x).length / 16000;
      if (sec < 0.5 || sec > 30) return;
      const r = await verdict(x, sec, 0.6);
      if (!r) return;
      if (r.sure) {
        if (!(r.lang in MODEL_OF)) return;
        saveLang(r.lang);
        if (r.lang !== rec.lang) switchTo(rec, r);
        return;
      }
      const t = r.top.find((item) => item.lang in MODEL_OF && item.p >= 0.1) || null;
      if (t && t.p >= LID_MOVE && t.lang !== rec.lang) switchTo(rec, t, false);
    },
    [switchTo, verdict]
  );

  async function openMic(raw: boolean, onChunk: (x: Float32Array) => void) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: raw ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : true,
    });
    const ctx = new AudioContext();
    const proc = `class P extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.t=0;this.p=0;this.q=0;this.o=[]}
process(i){const c=i[0][0];if(!c)return true;const r=this.r,n=c.length,x=new Float32Array(n);
for(let j=0;j<n;j++){const a=j>0?c[j-1]:this.p,b=c[j],d=j+1<n?c[j+1]:c[j];x[j]=r>=2?(a+b+d)/3:b}
let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];this.o.push(a+(x[k+1]-a)*f);t+=r}
this.t=t-n;this.p=c[n-1];this.q=x[n-1];
if(this.o.length>=640){const o=Float32Array.from(this.o);this.o=[];this.port.postMessage(o,[o.buffer])}return true}}
registerProcessor("p",P)`;
    const url = URL.createObjectURL(new Blob([proc], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    const node = new AudioWorkletNode(ctx, 'p');
    node.port.onmessage = (ev) => onChunk(ev.data);
    src.connect(analyser);
    src.connect(node);
    if (ctx.state === 'suspended') await ctx.resume();
    return { stream, ctx, analyser };
  }

  const closeMic = (m: { stream: MediaStream; ctx: AudioContext; rafId?: number }) => {
    if (m.rafId) cancelAnimationFrame(m.rafId);
    m.stream.getTracks().forEach((t) => t.stop());
    m.ctx.close().catch(() => {});
  };

  const stopMic = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    recRef.current = null;
    rec.done = true;
    closeMic(rec);
    setIsRecording(false);
    setAudioLevel(0);
    if (isAuto && !rec.cleared) finalCheck(rec);
    workerRef.current?.postMessage({ type: 'stop' });
    setBusy(false);
    setStatus('Stopped. Click any word to play from there.');
    setHasRecordingAudio(recAudioRef.current.length > 0);

    if (recAudioRef.current.length > 0) {
      const wavUrl = URL.createObjectURL(encodeWav(recAudioRef.current));
      setParaSources((prev) => {
        const next = [...prev];
        next[rec.paraIndex] = wavUrl;
        return next;
      });
      setActiveAudioSrc({ src: wavUrl, paraIndex: rec.paraIndex, isVideo: false });
    }
  }, [finalCheck, isAuto]);

  const toggleRecord = useCallback(async () => {
    if (recRef.current) {
      stopMic();
      return;
    }
    if (!ready) return;
    fileModeRef.current = false;
    setActiveAudioSrc(null);
    setHasRecordingAudio(false);

    const startLang = isAuto ? lastLang() : null;
    const mi = isAuto && startLang ? MODEL_OF[startLang] : Number(selectedModel);
    setBusy(true);

    try {
      if (!loadedModelsRef.current[MODELS[mi].file]) {
        setStatus(`Downloading ${MODELS[mi].name} model…`);
      }
      await getModel(mi);

      recAudioRef.current = [];
      let nextParaIndex = paragraphsRef.current.length - 1;
      if (paragraphsRef.current[nextParaIndex]?.length > 0) {
        nextParaIndex = paragraphsRef.current.length;
        setParagraphs((prev) => [...prev, []]);
        setParaSources((prev) => [...prev, null]);
      }

      const rec: RecordingSession = {
        stream: null as unknown as MediaStream,
        ctx: null as unknown as AudioContext,
        analyser: null as unknown as AnalyserNode,
        rafId: 0,
        lang: startLang,
        file: MODELS[mi].file,
        step: 0,
        busy: false,
        done: false,
        confirmed: false,
        cleared: false,
        paraIndex: nextParaIndex,
      };

      let peak = 0;
      let heard = 0;
      let raw = true;

      const onChunk = (x: Float32Array) => {
        for (const v of x) peak = Math.max(peak, Math.abs(v));
        heard += x.length;
        if (heard >= 2 * 16000 && peak < 0.001 && recRef.current === rec) {
          if (raw) {
            raw = false;
            heard = 0;
            closeMic(rec);
            openMic(false, onChunk)
              .then((m) => {
                if (recRef.current === rec) {
                  rec.stream = m.stream;
                  rec.ctx = m.ctx;
                  rec.analyser = m.analyser;
                } else {
                  closeMic(m);
                }
              })
              .catch((err) => setStatus('Microphone: ' + err.message));
          } else if (heard < 2 * 16000 + x.length) {
            const t = rec.stream.getAudioTracks()[0];
            setStatus(`No sound from microphone "${t?.label || 'default'}" — check if it is muted.`);
          }
        }
        recAudioRef.current.push(x.slice());
        workerRef.current?.postMessage({ type: 'audio', x }, [x.buffer]);
        if (isAuto) autoStep(rec);
      };

      const { stream, ctx, analyser } = await openMic(true, onChunk);
      rec.stream = stream;
      rec.ctx = ctx;
      rec.analyser = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (recRef.current !== rec) return;
        rec.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        setAudioLevel(Math.min(1, sum / (data.length * 90)));
        rec.rafId = requestAnimationFrame(tick);
      };
      rec.rafId = requestAnimationFrame(tick);

      const effectiveLang = codeForLang(MODELS[mi].file, startLang || selectedLang);
      workerRef.current?.postMessage({ type: 'start', file: MODELS[mi].file, lang: effectiveLang });
      recRef.current = rec;
      setIsRecording(true);
      setBusy(false);
      setStatus(
        isAuto ? `Listening… (${langName(startLang || 'en')}, auto-detecting language)` : `Listening… (${langName(effectiveLang)})`
      );
    } catch (err: unknown) {
      setBusy(false);
      setStatus('Microphone error: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [autoStep, getModel, isAuto, ready, selectedLang, selectedModel, stopMic]);

  const clearTranscript = useCallback(() => {
    if (recRef.current) recRef.current.cleared = true;
    paraSources.forEach((u) => {
      if (u && u.startsWith('blob:')) URL.revokeObjectURL(u);
    });
    setParagraphs([[]]);
    setParaSources([null]);
    setOpenWords([]);
    setTailWords([]);
    setLidInfo(null);
    setActiveAudioSrc(null);
    setHasRecordingAudio(false);
  }, [paraSources]);

  const transcribeFile = useCallback(
    async (f: File) => {
      if (!ready) return;
      if (recRef.current) stopMic();
      fileModeRef.current = true;
      clearTranscript();
      const objUrl = URL.createObjectURL(f);
      const isVideo = f.type.startsWith('video');
      setParaSources([objUrl]);
      setActiveAudioSrc({ src: objUrl, paraIndex: 0, isVideo });
      setBusy(true);

      try {
        setStatus(`Decoding ${f.name}…`);
        const tmp = new AudioContext();
        const dec = await tmp.decodeAudioData(await f.arrayBuffer());
        tmp.close();
        const off = new OfflineAudioContext(1, Math.ceil(dec.duration * 16000), 16000);
        const s = off.createBufferSource();
        s.buffer = dec;
        s.connect(off.destination);
        s.start();
        const x = (await off.startRendering()).getChannelData(0).slice();

        let L: string | null = isAuto ? null : selectedLang;
        let file = MODELS[Number(selectedModel)]?.file;

        if (isAuto) {
          let r: Awaited<ReturnType<typeof verdict>> | null = null;
          const sp = speechOnly(x).length / 16000;
          let first: Awaited<ReturnType<typeof verdict>> | null = null;
          for (const [sec, minP] of [[Math.min(30, sp), 0.6], ...[...LID_AT].reverse()] as [number, number][]) {
            if (sec < 0.5) continue;
            r = await verdict(x, sec, minP);
            first = first || r;
            if (r?.sure) break;
          }
          let mi2: number;
          if (r?.sure && r.lang in MODEL_OF) {
            L = r.lang;
            mi2 = MODEL_OF[L];
            saveLang(L);
            setStatus(`Detected ${langName(L)} (${Math.round(100 * r.p)}%)…`);
          } else {
            const t = first && !first.sure ? first.top.find((item) => item.lang in MODEL_OF && item.p >= 0.1) || null : null;
            if (t && (t.p >= LID_MOVE || !savedLang())) {
              L = t.lang;
              mi2 = MODEL_OF[L];
              setStatus(`Using likeliest language: ${langName(L)} (${Math.round(100 * t.p)}%)…`);
            } else {
              L = lastLang();
              mi2 = MODEL_OF[L];
              setStatus(`Using ${langName(L)}…`);
            }
          }
          file = MODELS[mi2].file;
          await getModel(mi2);
        } else {
          await getModel(Number(selectedModel));
        }

        setStatus('Transcribing…');
        workerRef.current?.postMessage({ type: 'file', file, x, lang: codeForLang(file, L || 'en') }, [x.buffer]);
      } catch (err: unknown) {
        setBusy(false);
        setStatus('Could not decode file: ' + (err instanceof Error ? err.message : String(err)));
      }
    },
    [clearTranscript, getModel, isAuto, ready, selectedLang, selectedModel, stopMic, verdict]
  );

  const downloadWav = useCallback(() => {
    if (!recAudioRef.current.length) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(encodeWav(recAudioRef.current));
    a.download = `tinyasr-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, []);

  return {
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
  };
}
