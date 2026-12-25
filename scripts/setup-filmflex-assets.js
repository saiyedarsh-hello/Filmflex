const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const sourceIcon =
  'C:\\Users\\saiye\\.gemini\\antigravity\\brain\\9c844ded-92e1-4122-9dff-7dd1d682ed88\\.user_uploaded\\media_1797943189541_daa8b233.png';

const iconTargets = [
  'assets/images/icon.png',
  'assets/images/android-icon-foreground.png',
  'assets/images/splash-icon.png',
  'assets/images/favicon.png',
];

if (fs.existsSync(sourceIcon)) {
  for (const rel of iconTargets) {
    const dest = path.join(root, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(sourceIcon, dest);
    console.log('Copied icon ->', rel);
  }
} else {
  console.warn('Source icon not found at:', sourceIcon);
}

// Synthesize a crisp Pinterest-style glassy "pring" bell chime WAV (44.1 kHz, 16-bit mono)
const sampleRate = 44100;
const durationSec = 0.24;
const numSamples = Math.floor(sampleRate * durationSec);
const dataSize = numSamples * 2;
const buffer = Buffer.alloc(44 + dataSize);

// RIFF / WAVE header
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16); // PCM chunk size
buffer.writeUInt16LE(1, 20); // PCM format
buffer.writeUInt16LE(1, 22); // Mono
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 2, 28); // Byte rate
buffer.writeUInt16LE(2, 32); // Block align
buffer.writeUInt16LE(16, 34); // Bits per sample
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);

for (let i = 0; i < numSamples; i += 1) {
  const t = i / sampleRate;
  const attack = Math.min(1, t / 0.005);

  // Two-step upward bell chime: E6 (1318.5 Hz) -> A6 (1760 Hz) + harmonic shimmer
  const firstNote =
    (Math.sin(2 * Math.PI * 1318.5 * t) * 0.55 +
      Math.sin(2 * Math.PI * 2637.0 * t) * 0.22) *
    Math.exp(-26 * t);

  const t2 = Math.max(0, t - 0.045);
  const secondGate = t >= 0.045 ? Math.min(1, t2 / 0.005) : 0;
  const secondNote =
    secondGate *
    (Math.sin(2 * Math.PI * 1760.0 * t2) * 0.72 +
      Math.sin(2 * Math.PI * 3520.0 * t2) * 0.24) *
    Math.exp(-15 * t2);

  const sample = Math.max(-0.98, Math.min(0.98, (firstNote + secondNote) * attack * 0.7));
  buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
}

const wavDest = path.join(root, 'assets/sounds/pring.wav');
fs.mkdirSync(path.dirname(wavDest), { recursive: true });
fs.writeFileSync(wavDest, buffer);
console.log('Generated sound -> assets/sounds/pring.wav');
