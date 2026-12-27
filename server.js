import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Readable } from 'stream';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const DIST_DIR = path.join(__dirname, 'dist');
const PUBLIC_MODELS_DIR = path.join(__dirname, 'public', 'models');
const UPSTREAM_MODELS_BASE = 'https://dkaraush.github.io/tinyasr/models/';

// Enable Cross-Origin Isolation so SharedArrayBuffer and multi-threaded WebAssembly work.
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  next();
});

// Serve core models locally if bundled, otherwise stream-proxy from tinyasr's GitHub Pages CDN.
app.get('/models/:filename', async (req, res) => {
  const filename = path.basename(req.params.filename);
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return res.status(400).send('Invalid model filename');
  }

  const distModelPath = path.join(DIST_DIR, 'models', filename);
  if (fs.existsSync(distModelPath)) {
    return res.sendFile(distModelPath);
  }
  const publicModelPath = path.join(PUBLIC_MODELS_DIR, filename);
  if (fs.existsSync(publicModelPath)) {
    return res.sendFile(publicModelPath);
  }

  try {
    const upstream = await fetch(`${UPSTREAM_MODELS_BASE}${encodeURIComponent(filename)}`);
    if (!upstream.ok || !upstream.body) {
      return res.status(upstream.status || 502).send(`Upstream error: ${upstream.statusText}`);
    }
    const contentLength = upstream.headers.get('content-length');
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    if (contentLength) res.setHeader('Content-Length', contentLength);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');

    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    console.error('Model proxy error:', err);
    if (!res.headersSent) {
      res.status(502).send('Failed to fetch speech model');
    }
  }
});

app.use(express.json({ limit: '1mb' }));

app.post('/api/tts', async (req, res) => {
  const { text, speed = 1.0, pitchShift = 0.0 } = req.body || {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Please enter Malayalam text to synthesize.' });
  }

  const { spawn } = await import('child_process');
  const os = await import('os');
  const tmpFile = path.join(os.tmpdir(), `tinyvoca-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);

  const pyScript = `
import sys, json, soundfile as sf
from tiny_voca.infer import load_model, speak_text
payload = json.loads(sys.stdin.read())
model = load_model()
wave, _ = speak_text(model, payload["text"], "Jahnavi", speed=float(payload["speed"]), pitch_shift=float(payload["pitchShift"]))
sf.write(payload["out"], wave.numpy(), 24000)
`;

  const venvPython = path.join(__dirname, '.venv', 'bin', 'python3');
  const pythonBin = fs.existsSync(venvPython) ? venvPython : 'python3';
  const py = spawn(pythonBin, ['-c', pyScript], { stdio: ['pipe', 'pipe', 'pipe'] });
  let stderr = '';
  py.stderr.on('data', (d) => { stderr += d.toString(); });
  py.stdin.write(JSON.stringify({ text: text.trim(), speed, pitchShift, out: tmpFile }));
  py.stdin.end();

  py.on('error', (err) => {
    if (!res.headersSent) {
      res.status(503).json({ error: `Python TTS runtime unavailable: ${err.message}` });
    }
  });

  py.on('close', (code) => {
    if (code !== 0 || !fs.existsSync(tmpFile)) {
      if (!res.headersSent) {
        res.status(503).json({
          error: 'Malayalam TTS backend requires Python, PyTorch, eSpeak NG, and malayalam-tiny-voca installed on the server.',
          details: stderr.slice(-400),
        });
      }
      return;
    }
    res.setHeader('Content-Type', 'audio/wav');
    const stream = fs.createReadStream(tmpFile);
    stream.pipe(res);
    stream.on('close', () => fs.unlink(tmpFile, () => {}));
  });
});

app.use(express.static(DIST_DIR, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.wasm')) {
      res.setHeader('Content-Type', 'application/wasm');
    }
  },
}));

app.get('*', (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening at http://localhost:${PORT}`);
});
