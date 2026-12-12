// YouTube チャンネルが存在しないデータを検出・削除するスクリプト
//   node scripts/check-youtube.mjs            # 検出のみ (結果を scripts/youtube-check-result.json に出力)
//   node scripts/check-youtube.mjs --apply    # 検出結果の "dead" を src/data/vts.json から削除
// YouTube 以外 (Twitch 等) の URL は対象外。判定できなかったもの (通信エラー等) は削除しない。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = path.join(root, 'src/data/vts.json');
const resultPath = path.join(root, 'scripts/youtube-check-result.json');
const CONCURRENCY = 4;
const MAX_RETRY = 4;

const isYouTube = (u) => /(^|\/\/|\.)youtube\.com\//i.test(u.trim());

function normalize(u) {
  let s = u.trim();
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  return s.replace(/^http:/i, 'https:').replace(/\/\/(m\.)?youtube\.com/i, '//www.youtube.com');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 'alive' | 'dead' | 'unknown'
async function check(url) {
  for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ja' },
        redirect: 'follow',
      });
      if (res.status === 404 || res.status === 410) {
        res.body?.cancel();
        return { status: 'dead', code: res.status };
      }
      if (res.status === 429 || res.status >= 500) {
        res.body?.cancel();
        await sleep(5000 * (attempt + 1));
        continue;
      }
      if (res.status !== 200) {
        res.body?.cancel();
        return { status: 'unknown', code: res.status };
      }
      // og:url (正常) か エラー alert (存在しない/停止) が出るまで読む
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        if (buf.includes('<meta property="og:url"')) {
          reader.cancel();
          return { status: 'alive', code: 200 };
        }
        const m = buf.match(/"alertRenderer":\{"type":"ERROR","text":\{"simpleText":"([^"]*)"/);
        if (m) {
          reader.cancel();
          return { status: 'dead', code: 200, reason: m[1] };
        }
      }
      return { status: 'unknown', code: 200, reason: 'no og:url' };
    } catch (e) {
      if (attempt === MAX_RETRY) return { status: 'unknown', reason: String(e) };
      await sleep(3000 * (attempt + 1));
    }
  }
  return { status: 'unknown', reason: 'retry exceeded' };
}

async function runCheck() {
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const targets = data.map((v, i) => ({ i, name: v.name, yt: v.yt })).filter((t) => isYouTube(t.yt));
  console.log(`total ${data.length}, youtube ${targets.length}`);
  const results = [];
  let next = 0;
  let doneCount = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < targets.length) {
        const t = targets[next++];
        const r = await check(normalize(t.yt));
        results.push({ ...t, ...r });
        if (++doneCount % 100 === 0) {
          const c = (s) => results.filter((x) => x.status === s).length;
          console.log(`${doneCount}/${targets.length} dead=${c('dead')} unknown=${c('unknown')}`);
        }
        await sleep(200);
      }
    }),
  );
  results.sort((a, b) => a.i - b.i);
  fs.writeFileSync(resultPath, JSON.stringify(results.filter((r) => r.status !== 'alive'), null, 2));
  const c = (s) => results.filter((x) => x.status === s).length;
  console.log(`done: alive=${c('alive')} dead=${c('dead')} unknown=${c('unknown')} -> ${resultPath}`);
}

function apply() {
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const dead = JSON.parse(fs.readFileSync(resultPath, 'utf8')).filter((r) => r.status === 'dead');
  const deadUrls = new Set(dead.map((r) => r.yt));
  const kept = data.filter((v) => !deadUrls.has(v.yt));
  fs.writeFileSync(dataPath, JSON.stringify(kept, null, 4) + '\n');
  console.log(`removed ${data.length - kept.length}, remaining ${kept.length}`);
}

if (process.argv.includes('--apply')) apply();
else await runCheck();
