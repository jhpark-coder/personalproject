import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

/**
 * Playwright 실행 중 테스트 시작·스텝·종료를 실시간으로 JSON 파일에 기록합니다.
 * FitMate Replay 패널이 이 파일을 읽어 왼쪽 타임라인에 실시간 표시합니다.
 */
class LiveReplayReporter {
  constructor(options = {}) {
    this.outputFile =
      options.outputFile ||
      process.env.LIVE_REPLAY_REPORT ||
      path.resolve(process.cwd(), 'test-results', 'live-replay.json');
    this.startedAt = Date.now();
    this.items = new Map();
    this.order = [];
  }

  _flush(running) {
    fs.mkdirSync(path.dirname(this.outputFile), { recursive: true });
    const timeline = this.order.map((id) => this.items.get(id)).filter(Boolean);
    const passed = timeline.filter((t) => t.status === 'SUCCESS').length;
    const failed = timeline.filter((t) => t.status === 'FAIL').length;
    const payload = {
      running,
      startedAt: new Date(this.startedAt).toISOString(),
      durationMs: Date.now() - this.startedAt,
      total: timeline.length,
      passed,
      failed,
      timeline,
    };
    const tmp = `${this.outputFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload), 'utf8');
    try {
      fs.renameSync(tmp, this.outputFile);
    } catch {
      fs.writeFileSync(this.outputFile, JSON.stringify(payload), 'utf8');
    }
  }

  _idOf(test) {
    const rel = path.relative(process.cwd(), test.location.file).replace(/\\/g, '/');
    return `${rel}:${test.location.line}:${test.title}`;
  }

  onBegin() {
    this.startedAt = Date.now();
    this.items.clear();
    this.order = [];
    this._flush(true);
  }

  onTestBegin(test) {
    const id = this._idOf(test);
    const rel = path.relative(process.cwd(), test.location.file).replace(/\\/g, '/');
    if (!this.items.has(id)) this.order.push(id);
    this.items.set(id, {
      id,
      title: test.title,
      suite: test.parent?.title || '',
      file: rel,
      absFile: test.location.file,
      line: test.location.line,
      status: 'RUNNING',
      durationMs: 0,
      offsetMs: Math.max(0, Date.now() - this.startedAt),
      error: null,
      screenshotPath: null,
      steps: [],
    });
    this._flush(true);
  }

  onStepEnd(test, _result, step) {
    if (step.category !== 'test.step' && step.category !== 'expect' && step.category !== 'pw:api') {
      return;
    }
    const id = this._idOf(test);
    const entry = this.items.get(id);
    if (!entry) return;
    if (entry.steps.length >= 40) return;
    entry.steps.push({
      id: `${id}-step-${entry.steps.length}`,
      title: step.title,
      category: step.category === 'pw:api' ? 'ACTION' : step.category === 'expect' ? 'ASSERT' : 'STEP',
      durationMs: step.duration ?? 0,
      status: step.error ? 'FAIL' : 'SUCCESS',
      error: step.error?.message || null,
    });
    entry.durationMs = Math.max(0, Date.now() - (this.startedAt + entry.offsetMs));
    this._flush(true);
  }

  onTestEnd(test, result) {
    const id = this._idOf(test);
    const entry = this.items.get(id);
    if (!entry) return;
    const screenshotAtt = (result.attachments || []).find(
      (a) => a.contentType?.startsWith('image/') && a.path && fs.existsSync(a.path),
    );
    const errorText = (result.errors || [])
      .map((e) => e.message || e.stack || '')
      .filter(Boolean)
      .join('\n\n');

    entry.status =
      result.status === 'passed'
        ? 'SUCCESS'
        : result.status === 'skipped'
          ? 'SKIP'
          : 'FAIL';
    entry.durationMs = result.duration ?? entry.durationMs;
    entry.error = errorText || null;
    entry.screenshotPath = screenshotAtt?.path || entry.screenshotPath;
    this._flush(true);
  }

  onEnd() {
    this._flush(false);
  }
}

export default LiveReplayReporter;
