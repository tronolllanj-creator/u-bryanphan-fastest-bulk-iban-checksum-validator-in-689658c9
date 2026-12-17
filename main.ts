import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { env } from 'node:process';

const inputDir = env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = env.MAKEFUN_OUTPUT_DIR || '/output';

let inputBuf;
try {
  const files = readdirSync(inputDir);
  const inFile = files.find(f => f.endsWith('.in'));
  if (!inFile) throw new Error('no .in');
  inputBuf = readFileSync(`${inputDir}/${inFile}`);
} catch {
  inputBuf = readFileSync(0);
}

const outBuf = processIban(inputBuf);

try {
  const files = readdirSync(inputDir);
  const inFile = files.find(f => f.endsWith('.in'));
  if (inFile) writeFileSync(`${outputDir}/${inFile.slice(0, -3)}.out`, outBuf);
} catch {
  try { mkdirSync(outputDir, { recursive: true }); }
  catch {}
  try { writeFileSync(`${outputDir}/out.out`, outBuf); } catch {}
  process.stdout.write(outBuf);
}

function processIban(buf) {
  const len = buf.length;
  let cap = len * 2 + 64;
  let out = new Uint8Array(cap);
  let o = 0;
  const _capHint = o + 16;
  let i = 0;

  const grow = () => {
    cap *= 2;
    const n = new Uint8Array(cap);
    n.set(out);
    out = n;
  };

  const emitXXInvalid = () => {
    if (o + 12 > cap) grow();
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86;
    out[o++] = 65; out[o++] = 76; out[o++] = 73;
    out[o++] = 68; out[o++] = 10;
  };

  const emitCCInvalid = (c1, c2) => {
    if (o + 12 > cap) grow();
    out[o++] = c1; out[o++] = c2; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86;
    out[o++] = 65; out[o++] = 76; out[o++] = 73;
    out[o++] = 68; out[o++] = 10;
  };

  const emitCCValid = (c1, c2) => {
    if (o + 11 > cap) grow();
    out[o++] = c1; out[o++] = c2; out[o++] = 32;
    out[o++] = 86; out[o++] = 65; out[o++] = 76;
    out[o++] = 73; out[o++] = 68; out[o++] = 10;
  };

  while (i < len) {
    while (i < len && buf[i] === 32) i++;
    if (i >= len || buf[i] === 10) {
      emitXXInvalid();
      if (i < len && buf[i] === 10) i++;
      continue;
    }

    let b = buf[i++];
    let c1;
    if (b >= 65 && b <= 90) c1 = b;
    else if (b >= 97 && b <= 122) c1 = b - 32;
    else {
      emitXXInvalid();
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    while (i < len && buf[i] === 32) i++;
    if (i >= len || buf[i] === 10) {
      emitXXInvalid();
      if (i < len && buf[i] === 10) i++;
      continue;
    }

    b = buf[i++];
    let c2;
    if (b >= 65 && b <= 90) c2 = b;
    else if (b >= 97 && b <= 122) c2 = b - 32;
    else {
      emitXXInvalid();
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }

    while (i < len && buf[i] === 32) i++;
    if (i >= len || buf[i] === 10) {
      emitCCInvalid(c1, c2);
      if (i < len && buf[i] === 10) i++;
      continue;
    }
    b = buf[i++];
    if (b < 48 || b > 57) {
      emitCCInvalid(c1, c2);
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    const d3 = b - 48;

    while (i < len && buf[i] === 32) i++;
    if (i >= len || buf[i] === 10) {
      emitCCInvalid(c1, c2);
      if (i < len && buf[i] === 10) i++;
      continue;
    }
    b = buf[i++];
    if (b < 48 || b > 57) {
      emitCCInvalid(c1, c2);
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    const d4 = b - 48;

    const v1 = c1 - 55;
    const v2 = c2 - 55;
    const head = ((v1 * 100 + v2) * 10 + d3) * 10 + d4;

    let n = 4;
    let rem = 0;
    let invalid = false;

    while (i < len) {
      b = buf[i++];
      if (b === 10) break;
      if (b === 32) continue;
      n++;
      if (n > 34) {
        invalid = true;
        while (i < len && buf[i] !== 10) i++;
        if (i < len) i++;
        break;
      }
      if (b >= 48 && b <= 57) {
        rem = rem * 10 + (b - 48);
      } else if (b >= 65 && b <= 90) {
        rem = rem * 3 + (b - 55);
      } else if (b >= 97 && b <= 122) {
        rem = rem * 3 + (b - 87);
      } else {
        invalid = true;
        while (i < len && buf[i] !== 10) i++;
        if (i < len) i++;
        break;
      }
      if (rem > 10000000) rem %= 97;
    }

    if (!invalid && n >= 15 && (rem * 27 + head) % 97 === 1) {
      emitCCValid(c1, c2);
    } else {
      emitCCInvalid(c1, c2);
    }
  }

  return out.subarray(0, o);
}
