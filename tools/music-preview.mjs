// Render a soundtrack offline in Chromium (December 2026): prints each track's peak and loudness
// and writes 16-bit stereo PCM files to the output folder (turn them into MP3s with ffmpeg).
// Serve the repo first: python3 -m http.server 8777. Usage:
//   node tools/music-preview.mjs <seconds> [soundtrack] [track] [outDir]
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
const secs = Number(process.argv[2] ?? 60);
const soundtrack = process.argv[3] ?? 'rome';
const only = process.argv[4];
const outDir = process.argv[5] ?? '/tmp/mus';
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://127.0.0.1:8777/index.html');
const ids = await page.evaluate(async (st) => (await import(`/src/render/audio/tracks/${st}.js`)).TRACKS.map((t) => t.id), soundtrack);
for (const id of ids) {
  if (only && only !== id) continue;
  const res = await page.evaluate(async ({ id, secs, soundtrack }) => {
    const { renderTrack } = await import('/src/render/audio/music.js');
    const { TRACKS } = await import(`/src/render/audio/tracks/${soundtrack}.js`);
    const tr = TRACKS.find((t) => t.id === id);
    const buf = await renderTrack(OfflineAudioContext, tr, Math.min(secs, tr.length * tr.step + 3));
    let peak = 0, sum = 0, nan = 0;
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (Number.isNaN(v)) nan++; if (v > peak) peak = v; sum += L[i] * L[i]; }
    // 16-bit stereo PCM
    const n = L.length, out = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) { out[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; out[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
    let bin = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    return { id, secs: n / 44100, peak, rms: Math.sqrt(sum / n), nan, pcm: btoa(bin) };
  }, { id, secs, soundtrack });
  await writeFile(`${outDir}/${id}.pcm`, Buffer.from(res.pcm, 'base64'));
  console.log(id, res.secs.toFixed(0) + 's', 'peak', res.peak.toFixed(2), 'rms', res.rms.toFixed(3), 'nan', res.nan);
}
await browser.close();
