#!/usr/bin/env node
// 지난 체크포인트 이후의 작업(git 커밋, 미커밋 변경, Claude Code 세션, inbox)을 모아
// .cache/digest.md 로 요약한다.
//
// 사용법
//   node scripts/collect.mjs           수집 → .cache/digest.md 작성, .pending_run 기록
//   node scripts/collect.mjs --finish  정리 성공 후 .pending_run → .last_run (체크포인트 갱신)

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.cache');
const LAST_RUN = path.join(ROOT, '.last_run');
const PENDING_RUN = path.join(ROOT, '.pending_run');
const DIGEST = path.join(CACHE, 'digest.md');
const INBOX = path.join(ROOT, 'inbox.md');
const INBOX_MARKER = '<!-- 아래에 메모 -->';

// ---------- 체크포인트 갱신 ----------
if (process.argv.includes('--finish')) {
  if (!fs.existsSync(PENDING_RUN)) {
    console.error('.pending_run 이 없습니다. 먼저 collect 를 실행하세요.');
    process.exit(1);
  }
  fs.copyFileSync(PENDING_RUN, LAST_RUN);
  fs.rmSync(PENDING_RUN);
  console.log(`체크포인트 갱신: ${fs.readFileSync(LAST_RUN, 'utf8').trim()}`);
  process.exit(0);
}

// ---------- 설정 ----------
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const maxPromptChars = config.maxPromptChars ?? 400;
const maxCommandsPerSession = config.maxCommandsPerSession ?? 15;
const claudeDir = config.claudeProjectsDir
  || path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');

const norm = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase();
const ROOT_N = norm(ROOT);
const localDate = (d) => d.toLocaleDateString('sv-SE'); // YYYY-MM-DD (시스템 시간대)
const localTime = (d) => d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
const clip = (s, n) => (s.length > n ? s.slice(0, n) + ' …' : s);

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

const since = fs.existsSync(LAST_RUN)
  ? new Date(fs.readFileSync(LAST_RUN, 'utf8').trim())
  : startOfToday();
const until = new Date();
if (Number.isNaN(since.getTime())) {
  console.error('.last_run 형식이 잘못되었습니다. 파일을 지우고 다시 실행하세요.');
  process.exit(1);
}

// ---------- git ----------
function git(repoPath, args) {
  return execFileSync('git', ['-C', repoPath, ...args], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

let authorEmail = config.gitAuthorEmail || '';
if (!authorEmail) {
  try { authorEmail = execFileSync('git', ['config', '--global', 'user.email'], { encoding: 'utf8' }).trim(); } catch {}
}

const commitsByDate = {};   // date -> [{repo, hash, time, subject, body, stat}]
const uncommitted = [];     // [{repo, status}]
const repoErrors = [];

for (const repo of config.repos ?? []) {
  if (!repo.path || !fs.existsSync(repo.path)) {
    repoErrors.push(`${repo.name}: 경로 없음 (${repo.path})`);
    continue;
  }
  try {
    const args = [
      'log', '--all', '--no-merges',
      `--since=${since.toISOString()}`, `--until=${until.toISOString()}`,
      '--date=iso-strict',
      '--pretty=format:%x1e%H%x1f%ad%x1f%cd%x1f%s%x1f%b%x1f',
      '--stat=120',
    ];
    if (authorEmail) args.push(`--author=${authorEmail}`);
    const out = git(repo.path, args);
    for (const chunk of out.split('\x1e').filter((c) => c.trim())) {
      const [hash, date, cdate, subject, body, stat = ''] = chunk.split('\x1f');
      const d = new Date(date);
      const cd = new Date(cdate);
      if (cd <= since || cd > until) continue; // git --since는 초 단위 경계를 포함하므로 중복 방지
      (commitsByDate[localDate(d)] ??= []).push({
        repo: repo.name, path: repo.path, hash: hash.slice(0, 10),
        time: localTime(d), subject, body: body.trim(), stat: stat.trim(),
      });
    }
    const status = git(repo.path, ['status', '--short']).trim();
    if (status) uncommitted.push({ repo: repo.name, path: repo.path, status });
  } catch (e) {
    repoErrors.push(`${repo.name}: ${String(e.stderr || e.message).split('\n')[0]}`);
  }
}

// ---------- Claude Code 세션 ----------
function* walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) yield* walk(p);
    else if (ent.name.endsWith('.jsonl')) yield p;
  }
}

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.filter((b) => b?.type === 'text').map((b) => b.text).join('\n');
  }
  return '';
}

const SKIP_PROMPT = /^\s*<(local-command|command-message|command-name|command-args|system-reminder|bash-|user-memory)/;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const sessions = new Map(); // sessionId -> {...}

for (const file of walk(claudeDir)) {
  // 목록을 읽은 뒤 Claude Code가 세션 파일을 정리(삭제)하는 경우가 있어 사라진 파일은 건너뛴다.
  let lines;
  try {
    if (fs.statSync(file).mtime < since) continue;
    lines = fs.readFileSync(file, 'utf8').split('\n');
  } catch (e) {
    if (e.code === 'ENOENT') continue;
    throw e;
  }
  for (const line of lines) {
    if (!line.trim()) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (!o.timestamp) continue;
    const ts = new Date(o.timestamp);
    if (ts <= since || ts > until) continue;
    if (o.cwd && norm(o.cwd).startsWith(ROOT_N)) continue; // daily-review 자체 세션 제외
    if (o.isSidechain) continue; // 서브에이전트 내부 대화 제외

    // 같은 세션이 자정을 넘기면 날짜별로 나눠 각 날짜 일지에 귀속
    const id = `${o.sessionId || path.basename(file, '.jsonl')}@${localDate(ts)}`;
    const s = sessions.get(id) ?? {
      id, date: localDate(ts), cwd: o.cwd || '(알 수 없음)', first: ts, last: ts,
      prompts: [], files: new Set(), commands: [],
    };
    if (ts < s.first) s.first = ts;
    if (ts > s.last) s.last = ts;
    if (o.cwd && s.cwd === '(알 수 없음)') s.cwd = o.cwd;

    const msg = o.message;
    if (o.type === 'user' && msg?.role === 'user' && !o.isMeta) {
      const t = textOf(msg.content).trim();
      if (t && !SKIP_PROMPT.test(t)) s.prompts.push({ ts, text: clip(t.replace(/\s+/g, ' '), maxPromptChars) });
    } else if (o.type === 'assistant' && Array.isArray(msg?.content)) {
      for (const b of msg.content) {
        if (b?.type !== 'tool_use') continue;
        if (EDIT_TOOLS.has(b.name) && (b.input?.file_path || b.input?.notebook_path)) {
          s.files.add(b.input.file_path || b.input.notebook_path);
        } else if (b.name === 'Bash' && b.input?.command && s.commands.length < maxCommandsPerSession) {
          s.commands.push(clip(b.input.command.replace(/\s+/g, ' '), 160));
        }
      }
    }
    sessions.set(id, s);
  }
}

const sessionsByDate = {};
for (const s of sessions.values()) {
  if (!s.prompts.length && !s.files.size) continue;
  (sessionsByDate[s.date] ??= []).push(s);
}

// ---------- inbox ----------
let inbox = '';
if (fs.existsSync(INBOX)) {
  const raw = fs.readFileSync(INBOX, 'utf8');
  const idx = raw.indexOf(INBOX_MARKER);
  inbox = (idx >= 0 ? raw.slice(idx + INBOX_MARKER.length) : raw).trim();
}

// ---------- digest 작성 ----------
const dates = [...new Set([...Object.keys(commitsByDate), ...Object.keys(sessionsByDate)])].sort();
// 커밋 안 된 변경은 "현재 상태"라서 쉬는 날에도 남아 있다(작업 메모 파일 등).
// 그래서 같은 구간에 커밋·세션·inbox 중 하나라도 있을 때만 작업으로 본다.
const empty = !dates.length && !inbox;
const out = [];

out.push('# 작업 수집 결과', '');
out.push(`- 수집 구간: ${since.toLocaleString('sv-SE')} ~ ${until.toLocaleString('sv-SE')}`);
out.push(`- 작업이 있는 날짜: ${dates.length ? dates.join(', ') : '없음'}`);
out.push(`- 실행 날짜(오늘): ${localDate(until)}`);
if (repoErrors.length) out.push(`- 레포 오류: ${repoErrors.join(' / ')}`);
out.push('');

if (empty) {
  out.push('수집된 작업 없음');
} else {
  for (const date of dates) {
    out.push(`## ${date}`, '');
    const commits = (commitsByDate[date] ?? []).sort((a, b) => a.time.localeCompare(b.time));
    if (commits.length) {
      out.push('### 커밋', '');
      for (const c of commits) {
        out.push(`- [${c.time}] **${c.repo}** \`${c.hash}\` ${c.subject}  (repo 경로: ${c.path})`);
        if (c.body) out.push(`  - 본문: ${clip(c.body.replace(/\s+/g, ' '), 300)}`);
        if (c.stat) out.push('  ```', ...c.stat.split('\n').map((l) => '  ' + l), '  ```');
      }
      out.push('');
    }
    const ss = (sessionsByDate[date] ?? []).sort((a, b) => a.first - b.first);
    if (ss.length) {
      out.push('### Claude Code 세션', '');
      for (const s of ss) {
        out.push(`#### ${localTime(s.first)}~${localTime(s.last)} · ${s.cwd}`);
        if (s.prompts.length) {
          out.push('- 내 요청:');
          for (const p of s.prompts) out.push(`  - [${localTime(p.ts)}] ${p.text}`);
        }
        if (s.files.size) {
          out.push('- Claude가 수정한 파일 (AI 작성 코드):');
          for (const f of s.files) out.push(`  - ${f}`);
        }
        if (s.commands.length) {
          out.push('- 실행한 명령:');
          for (const c of s.commands) out.push(`  - \`${c}\``);
        }
        out.push('');
      }
    }
  }
  if (uncommitted.length) {
    out.push('## 커밋되지 않은 변경 (현재 시점)', '');
    for (const u of uncommitted) {
      out.push(`- **${u.repo}** (repo 경로: ${u.path})`, '  ```', ...u.status.split('\n').map((l) => '  ' + l), '  ```');
    }
    out.push('');
  }
  if (inbox) {
    out.push('## inbox 메모 (날짜 표시가 없으면 실행 날짜에 귀속)', '', inbox, '');
  }
}

fs.mkdirSync(CACHE, { recursive: true });
fs.writeFileSync(DIGEST, out.join('\n'), 'utf8');
fs.writeFileSync(PENDING_RUN, until.toISOString() + '\n', 'utf8');

const nCommits = Object.values(commitsByDate).reduce((n, a) => n + a.length, 0);
console.log(`digest: ${DIGEST}`);
console.log(`구간 ${since.toISOString()} ~ ${until.toISOString()} | 날짜 ${dates.length} | 커밋 ${nCommits} | 세션 ${[...Object.values(sessionsByDate)].flat().length} | inbox ${inbox ? '있음' : '없음'}`);
if (empty) console.log('EMPTY');
