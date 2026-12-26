import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const LIVE_FRAME_PATH = path.resolve(process.cwd(), 'test-results', 'live-frame.jpg');
const streamedPages = new WeakSet<Page>();

export async function attachLiveScreencastIfEnabled(page: Page) {
  if (process.env.LIVE_REPLAY !== '1' || streamedPages.has(page)) return;
  streamedPages.add(page);

  try {
    fs.mkdirSync(path.dirname(LIVE_FRAME_PATH), { recursive: true });
    const cdp = await page.context().newCDPSession(page);
    cdp.on('Page.screencastFrame', async (event) => {
      try {
        const tmp = `${LIVE_FRAME_PATH}.tmp`;
        fs.writeFileSync(tmp, Buffer.from(event.data, 'base64'));
        fs.renameSync(tmp, LIVE_FRAME_PATH);
      } catch {
        // ignore concurrent frame write errors
      }
      await cdp
        .send('Page.screencastFrameAck', { sessionId: event.sessionId })
        .catch(() => undefined);
    });
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 65,
      maxWidth: 1120,
      maxHeight: 720,
      everyNthFrame: 1,
    });
  } catch {
    // non-Chromium or closed page
  }
}
