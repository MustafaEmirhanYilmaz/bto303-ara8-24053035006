import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { PDFDocument } from 'pdf-lib';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3100';
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function createInMemoryCloudBackend() {
  // Simulates Vercel Blob store keyed by "<code/>/<relPath>"
  const stores = new Map();

  function getStore(code) {
    if (!stores.has(code)) {
      stores.set(code, new Map());
    }
    return stores.get(code);
  }

  function ensureInit(code) {
    const store = getStore(code);
    let created = false;
    if (store.size === 0) {
      created = true;
      store.set('Masaüstü/.klasor', { buf: Buffer.from(''), contentType: 'text/plain', uploadedAt: new Date().toISOString() });
      store.set('Belgeler/.klasor', { buf: Buffer.from(''), contentType: 'text/plain', uploadedAt: new Date().toISOString() });
      store.set('Resimler/.klasor', { buf: Buffer.from(''), contentType: 'text/plain', uploadedAt: new Date().toISOString() });
      store.set('Belgeler/Merhaba.txt', {
        buf: Buffer.from('KUVARZ OS Test Merhaba Metni\nHoş geldiniz!', 'utf-8'),
        contentType: 'text/plain; charset=utf-8',
        uploadedAt: new Date().toISOString(),
      });
      store.set('.ayarlar.json', {
        buf: Buffer.from(JSON.stringify({ theme: 'dark', wallpaper: 'kuvarz-night' }), 'utf-8'),
        contentType: 'application/json',
        uploadedAt: new Date().toISOString(),
      });
    }
    return created;
  }

  function getQuota(code) {
    const store = getStore(code);
    let usedBytes = 0;
    for (const [k, v] of store.entries()) {
      const name = k.split('/').pop();
      if (name !== '.klasor' && name !== '.ayarlar.json') {
        usedBytes += v.buf.byteLength;
      }
    }
    return { usedBytes, maxBytes: 20 * 1024 * 1024, maxFileBytes: 3 * 1024 * 1024 };
  }

  function listDir(code, folderPath) {
    const store = getStore(code);
    const prefix = folderPath ? `${folderPath}/` : '';
    const folderSet = new Set();
    const files = [];

    for (const [rel, entry] of store.entries()) {
      if (!rel.startsWith(prefix)) continue;
      const rem = rel.slice(prefix.length);
      if (!rem) continue;
      const slashIdx = rem.indexOf('/');
      if (slashIdx !== -1) {
        const sub = rem.slice(0, slashIdx);
        if (sub && !sub.startsWith('.')) folderSet.add(sub);
        continue;
      }
      if (rem === '.klasor' || rem === '.ayarlar.json') continue;
      const ext = rem.includes('.') ? rem.split('.').pop().toLowerCase() : '';
      const kind = ['txt', 'md', 'log', 'csv'].includes(ext)
        ? 'text'
        : ext === 'json'
          ? 'json'
          : ext === 'pdf'
            ? 'pdf'
            : ['png', 'jpg', 'jpeg', 'webp'].includes(ext)
              ? 'image'
              : 'other';
      files.push({
        name: rem,
        path: rel,
        size: entry.buf.byteLength,
        uploadedAt: entry.uploadedAt,
        extension: ext,
        kind,
      });
    }

    return {
      currentPath: folderPath,
      folders: Array.from(folderSet).sort().map((name) => ({
        name,
        path: folderPath ? `${folderPath}/${name}` : name,
      })),
      files: files.sort((a, b) => a.name.localeCompare(b.name, 'tr')),
      quota: getQuota(code),
    };
  }

  async function installOnContext(context) {
    await context.route('**/api/desktop/**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const pathName = url.pathname;
      const method = req.method();

      if (pathName === '/api/desktop/init' && method === 'POST') {
        const body = req.postDataJSON();
        const code = String(body.code || '').trim().toLowerCase();
        const created = ensureInit(code);
        const store = getStore(code);
        const settings = JSON.parse(store.get('.ayarlar.json').buf.toString('utf-8'));
        const desktopItems = listDir(code, 'Masaüstü');
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            code,
            created,
            settings,
            desktopItems,
            quota: desktopItems.quota,
          }),
        });
      }

      if (pathName === '/api/desktop/files' && method === 'GET') {
        const code = url.searchParams.get('code');
        const folderPath = url.searchParams.get('path') || '';
        const listing = listDir(code, folderPath);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, ...listing }),
        });
      }

      if (pathName === '/api/desktop/files' && method === 'DELETE') {
        const body = req.postDataJSON();
        const store = getStore(body.code);
        store.delete(body.path);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, quota: getQuota(body.code) }),
        });
      }

      if (pathName === '/api/desktop/files/upload' && method === 'POST') {
        // Parse multipart form data from raw buffer using standard Request
        const rawBody = req.postDataBuffer();
        const contentType = req.headers()['content-type'];
        const fakeReq = new Request(req.url(), {
          method: 'POST',
          headers: { 'content-type': contentType },
          body: rawBody,
        });
        const fd = await fakeReq.formData();
        const code = String(fd.get('code'));
        const folderPath = String(fd.get('folderPath') || '');
        const files = fd.getAll('files');
        const store = getStore(code);
        const uploaded = [];
        for (const f of files) {
          const buf = Buffer.from(await f.arrayBuffer());
          const quota = getQuota(code);
          if (buf.byteLength > 3 * 1024 * 1024) {
            return route.fulfill({
              status: 413,
              contentType: 'application/json',
              body: JSON.stringify({ ok: false, error: `"${f.name}" dosyası 3 MB sınırını aşıyor.` }),
            });
          }
          if (quota.usedBytes + buf.byteLength > 20 * 1024 * 1024) {
            return route.fulfill({
              status: 413,
              contentType: 'application/json',
              body: JSON.stringify({ ok: false, error: 'Masaüstü toplam depolama kotası (20 MB) aşılıyor.' }),
            });
          }
          const rel = folderPath ? `${folderPath}/${f.name}` : f.name;
          store.set(rel, {
            buf,
            contentType: f.type || 'application/octet-stream',
            uploadedAt: new Date().toISOString(),
          });
          uploaded.push({
            name: f.name,
            path: rel,
            size: buf.byteLength,
            uploadedAt: new Date().toISOString(),
            extension: f.name.split('.').pop()?.toLowerCase() || '',
            kind: 'other',
          });
        }
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, uploaded, quota: getQuota(code) }),
        });
      }

      if (pathName === '/api/desktop/files/download' && method === 'GET') {
        const code = url.searchParams.get('code');
        const filePath = url.searchParams.get('path');
        const store = getStore(code);
        const entry = store.get(filePath);
        if (!entry) {
          return route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ ok: false, error: 'İstenen dosya bulunamadı.' }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: entry.contentType,
          body: entry.buf,
        });
      }

      if (pathName === '/api/desktop/folders' && method === 'POST') {
        const body = req.postDataJSON();
        const store = getStore(body.code);
        const target = body.parentPath ? `${body.parentPath}/${body.name}` : body.name;
        store.set(`${target}/.klasor`, {
          buf: Buffer.from(''),
          contentType: 'text/plain',
          uploadedAt: new Date().toISOString(),
        });
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, folder: { name: body.name, path: target } }),
        });
      }

      if (pathName === '/api/desktop/folders' && method === 'PATCH') {
        const body = req.postDataJSON();
        const store = getStore(body.code);
        const oldPrefix = `${body.path}/`;
        const parts = body.path.split('/');
        parts.pop();
        const newPath = parts.length ? `${parts.join('/')}/${body.newName}` : body.newName;
        const newPrefix = `${newPath}/`;
        for (const [k, v] of Array.from(store.entries())) {
          if (k.startsWith(oldPrefix)) {
            store.set(`${newPrefix}${k.slice(oldPrefix.length)}`, v);
            store.delete(k);
          }
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, folder: { name: body.newName, path: newPath } }),
        });
      }

      if (pathName === '/api/desktop/folders' && method === 'DELETE') {
        const body = req.postDataJSON();
        const store = getStore(body.code);
        const prefix = `${body.path}/`;
        for (const k of Array.from(store.keys())) {
          if (k.startsWith(prefix)) store.delete(k);
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, quota: getQuota(body.code) }),
        });
      }

      if (pathName === '/api/desktop/settings' && method === 'PUT') {
        const body = req.postDataJSON();
        const store = getStore(body.code);
        const next = {
          theme: body.theme,
          wallpaper: body.wallpaper,
          updatedAt: new Date().toISOString(),
        };
        store.set('.ayarlar.json', {
          buf: Buffer.from(JSON.stringify(next), 'utf-8'),
          contentType: 'application/json',
          uploadedAt: new Date().toISOString(),
        });
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, settings: next }),
        });
      }

      return route.continue();
    });
  }

  return { installOnContext, getStore };
}

async function makeSamplePdfBytes(pageCount) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`Sayfa ${i + 1}`, { x: 50, y: 300, size: 18 });
  }
  return Buffer.from(await doc.save());
}

// 1x1 PNG buffer
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC';

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    // --- PHASE 1: Unmocked real API check on boot & login ---
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });

      await page.getByTestId('boot-screen').waitFor({ state: 'visible' });
      await page.getByTestId('login-screen').waitFor({ state: 'visible', timeout: 5000 });

      // Invalid short code
      await page.getByTestId('desktop-code-input').fill('ab');
      await page.getByTestId('login-submit').click();
      await page.getByTestId('login-error').waitFor({ state: 'visible' });

      // Invalid long code (>20)
      await page.getByTestId('desktop-code-input').fill('a'.repeat(21));
      await page.getByTestId('login-submit').click();
      await page.getByTestId('login-error').waitFor({ state: 'visible' });

      // Valid code hits real /api/desktop/init (503 when BLOB_READ_WRITE_TOKEN absent)
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        await page.getByTestId('desktop-code-input').fill('masaustu42');
        await page.getByTestId('login-submit').click();
        const errText = await page.getByTestId('login-error').textContent();
        assert.match(errText || '', /BLOB_READ_WRITE_TOKEN/);
      }

      await ctx.close();
      console.log('✓ Phase 1 (Boot screen + Code validation + Real 503 handling) PASSED');
    }

    // --- PHASE 2: Full E2E OS & Apps test with simulated cloud storage backend ---
    const cloud = createInMemoryCloudBackend();
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await cloud.installOnContext(context);
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.getByTestId('login-screen').waitFor({ state: 'visible', timeout: 5000 });
    await page.getByTestId('desktop-code-input').fill('masaustu42');
    await page.getByTestId('login-submit').click();
    await page.getByTestId('desktop-root').waitFor({ state: 'visible' });

    // A. Verify icons on desktop
    await page.getByTestId('desktop-icon-file-explorer').waitFor({ state: 'visible' });
    await page.getByTestId('desktop-icon-notepad').waitFor({ state: 'visible' });
    await page.getByTestId('desktop-icon-pdf-tools').waitFor({ state: 'visible' });
    await page.getByTestId('desktop-icon-image-resizer').waitFor({ state: 'visible' });
    await page.getByTestId('desktop-icon-calculator').waitFor({ state: 'visible' });
    await page.getByTestId('desktop-icon-qr-generator').waitFor({ state: 'visible' });
    await page.getByTestId('desktop-icon-json-formatter').waitFor({ state: 'visible' });

    // B. Window Manager tests: open, multi-window, drag, resize, minimize, maximize, focus, close
    await page.getByTestId('desktop-icon-calculator').dblclick();
    await page.getByTestId('window-calculator').waitFor({ state: 'visible' });

    const calcBoxBefore = await page.getByTestId('window-calculator').boundingBox();
    assert.ok(calcBoxBefore);

    // Drag Calculator by titlebar
    const titleBarBox = await page.getByTestId('window-titlebar-calculator').boundingBox();
    await page.mouse.move(titleBarBox.x + 80, titleBarBox.y + 15);
    await page.mouse.down();
    await page.mouse.move(titleBarBox.x + 160, titleBarBox.y + 55, { steps: 5 });
    await page.mouse.up();

    const calcBoxAfterDrag = await page.getByTestId('window-calculator').boundingBox();
    assert.ok(Math.abs(calcBoxAfterDrag.x - calcBoxBefore.x) > 40, 'Window should move on drag');

    // Resize Calculator from SE handle
    const seBox = await page.getByTestId('resize-se-calculator').boundingBox();
    await page.mouse.move(seBox.x + seBox.width / 2, seBox.y + seBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(seBox.x + 50, seBox.y + 40, { steps: 4 });
    await page.mouse.up();

    const calcBoxAfterResize = await page.getByTestId('window-calculator').boundingBox();
    assert.ok(calcBoxAfterResize.width > calcBoxAfterDrag.width + 20, 'Window should resize');

    // Maximize Calculator & check it doesn't cover taskbar (height <= 720 - 52)
    await page.getByTestId('window-maximize-calculator').click();
    const maxBox = await page.getByTestId('window-calculator').boundingBox();
    assert.ok(maxBox.height <= 720 - 52 + 1, 'Maximized window must not cover taskbar');
    await page.getByTestId('window-maximize-calculator').click();

    // Minimize and restore from taskbar
    await page.getByTestId('window-minimize-calculator').click();
    assert.equal(
      await page.getByTestId('window-calculator').getAttribute('data-minimized'),
      'true'
    );
    await page.getByTestId('taskbar-window-calculator').click();
    assert.equal(
      await page.getByTestId('window-calculator').getAttribute('data-minimized'),
      'false'
    );

    // Calculator functional test
    await page.getByTestId('calc-digit-1').click();
    await page.getByTestId('calc-digit-2').click();
    await page.getByTestId('calc-decimal').click();
    await page.getByTestId('calc-digit-5').click();
    await page.getByTestId('calc-op-add').click();
    await page.getByTestId('calc-digit-7').click();
    await page.getByTestId('calc-decimal').click();
    await page.getByTestId('calc-digit-5').click();
    await page.getByTestId('calc-equals').click();
    assert.equal(await page.getByTestId('calc-display').textContent(), '20');

    // Division by zero test
    await page.getByTestId('calc-op-div').click();
    await page.getByTestId('calc-digit-0').click();
    await page.getByTestId('calc-equals').click();
    assert.equal(await page.getByTestId('calc-display').textContent(), 'Sıfıra bölünemez');

    // C. Start menu & Task Manager & Context menu
    await page.getByTestId('start-button').click();
    await page.getByTestId('start-menu').waitFor({ state: 'visible' });
    // Click outside to close start menu
    await page.getByTestId('desktop-surface').click({ position: { x: 1150, y: 100 } });
    await page.getByTestId('start-menu').waitFor({ state: 'hidden' });

    // Multi-window + bring to front (open Notepad alongside Calculator)
    await page.getByTestId('desktop-icon-notepad').dblclick();
    await page.getByTestId('window-notepad').waitFor({ state: 'visible' });
    const zCalcBefore = await page.getByTestId('window-calculator').evaluate((el) => Number(getComputedStyle(el).zIndex));
    const zNoteBefore = await page.getByTestId('window-notepad').evaluate((el) => Number(getComputedStyle(el).zIndex));
    assert.ok(zNoteBefore > zCalcBefore, 'Newly opened Notepad should be above Calculator');
    await page.getByTestId('taskbar-window-calculator').click();
    const zCalcAfter = await page.getByTestId('window-calculator').evaluate((el) => Number(getComputedStyle(el).zIndex));
    assert.ok(zCalcAfter > zNoteBefore, 'Clicking taskbar button should bring Calculator to front');
    await page.getByTestId('window-close-notepad').click();

    // Desktop right-click context menu
    await page.getByTestId('desktop-surface').click({ button: 'right', position: { x: 1150, y: 120 } });
    await page.getByTestId('desktop-context-menu').waitFor({ state: 'visible' });
    await page.getByTestId('ctx-open-task-manager').click();
    await page.getByTestId('window-task-manager').waitFor({ state: 'visible' });

    // Task manager lists Calculator + Task Manager (= 2 windows)
    assert.equal(await page.getByTestId('tm-window-count').textContent(), '2');
    // Kill Calculator from Task Manager
    await page.getByTestId('tm-kill-calculator').click();
    await page.getByTestId('window-calculator').waitFor({ state: 'detached' });
    assert.equal(await page.getByTestId('tm-window-count').textContent(), '1');
    await page.getByTestId('window-close-task-manager').click();

    // D. Fullscreen + Settings (Theme & Wallpaper persistence)
    await page.getByTestId('taskbar-fullscreen').click();
    await page.waitForFunction(() => Boolean(document.fullscreenElement));
    await page.waitForSelector('[data-testid="taskbar-fullscreen"][data-fullscreen="true"]');
    await page.getByTestId('taskbar-fullscreen').click();
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.waitForSelector('[data-testid="taskbar-fullscreen"][data-fullscreen="false"]');

    await page.getByTestId('taskbar-settings').click();
    await page.getByTestId('window-settings').waitFor({ state: 'visible' });
    await page.getByTestId('settings-theme-light').click();
    await page.getByTestId('settings-wallpaper-aurora-borealis').click();
    await page.waitForTimeout(200);
    assert.equal(await page.getByTestId('desktop-root').getAttribute('data-theme'), 'light');

    // Reload page and confirm theme + wallpaper persisted from cloud!
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByTestId('desktop-root').waitFor({ state: 'visible', timeout: 6000 });
    assert.equal(await page.getByTestId('desktop-root').getAttribute('data-theme'), 'light');

    // F. File Explorer: Initial folders, create/rename/delete folder, upload, >3MB block
    await page.getByTestId('desktop-icon-file-explorer').dblclick();
    await page.getByTestId('window-file-explorer').waitFor({ state: 'visible' });
    await page.getByTestId('fe-folder-Masaüstü').waitFor({ state: 'visible' });
    await page.getByTestId('fe-folder-Belgeler').waitFor({ state: 'visible' });
    await page.getByTestId('fe-folder-Resimler').waitFor({ state: 'visible' });

    // Create & rename & delete folder
    await page.getByTestId('fe-new-folder-btn').click();
    await page.getByTestId('fe-new-folder-input').fill('TestKlasor');
    await page.getByTestId('fe-new-folder-submit').click();
    await page.getByTestId('fe-folder-TestKlasor').waitFor({ state: 'visible' });

    await page.getByTestId('fe-rename-folder-TestKlasor').click();
    await page.getByTestId('fe-rename-input').fill('GuncelKlasor');
    await page.getByTestId('fe-rename-submit').click();
    await page.getByTestId('fe-folder-GuncelKlasor').waitFor({ state: 'visible' });

    // Navigate into GuncelKlasor, upload a file, then navigate up and delete non-empty folder
    await page.getByTestId('fe-folder-GuncelKlasor').dblclick();
    await page.getByTestId('fe-file-input').setInputFiles({
      name: 'deneme.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Deneme icerik', 'utf-8'),
    });
    await page.getByTestId('fe-file-deneme.txt').waitFor({ state: 'visible' });

    // Try uploading > 3 MB file and assert rejection
    await page.getByTestId('fe-file-input').setInputFiles({
      name: 'cokbuyuk.bin',
      mimeType: 'application/octet-stream',
      buffer: Buffer.alloc(3 * 1024 * 1024 + 50, 1),
    });
    await page.getByTestId('fe-error').waitFor({ state: 'visible' });

    await page.getByTestId('fe-up-btn').click();
    await page.getByTestId('fe-delete-folder-GuncelKlasor').click();
    await page.getByTestId('fe-confirm-delete').click();
    await page.getByTestId('fe-folder-GuncelKlasor').waitFor({ state: 'detached' });

    // Navigate into Belgeler and confirm Merhaba.txt exists
    await page.getByTestId('fe-folder-Belgeler').dblclick();
    await page.getByTestId('fe-file-Merhaba.txt').waitFor({ state: 'visible' });
    await page.getByTestId('window-close-file-explorer').click();

    // G1. Not Defteri: open/save + multi-window test
    await page.getByTestId('desktop-icon-notepad').dblclick();
    await page.getByTestId('window-notepad').waitFor({ state: 'visible' });
    await page.getByTestId('notepad-filename-input').fill('dersnotu.txt');
    await page.getByTestId('notepad-textarea').fill('BTÖ-303 Web OS Not Defteri Testi');
    await page.getByTestId('notepad-dirty-banner').waitFor({ state: 'visible' });
    await page.getByTestId('notepad-save-btn').click();
    await page.getByTestId('notepad-dirty-banner').waitFor({ state: 'hidden' });
    await page.getByTestId('window-close-notepad').click();

    // G2. PDF Birleştir / Böl: merge 2 real PDFs, split page 2, save to Belgeler
    await page.getByTestId('desktop-icon-pdf-tools').dblclick();
    await page.getByTestId('window-pdf-tools').waitFor({ state: 'visible' });
    const pdfA = await makeSamplePdfBytes(2);
    const pdfB = await makeSamplePdfBytes(1);
    await page.getByTestId('pdf-local-input').setInputFiles([
      { name: 'a.pdf', mimeType: 'application/pdf', buffer: pdfA },
      { name: 'b.pdf', mimeType: 'application/pdf', buffer: pdfB },
    ]);
    await page.getByTestId('pdf-item-1').waitFor({ state: 'visible' });
    await page.getByTestId('pdf-execute-btn').click();
    await page.getByTestId('pdf-result-box').waitFor({ state: 'visible' });
    const mergeText = await page.getByTestId('pdf-result-box').textContent();
    assert.match(mergeText || '', /3 sayfa/);
    await page.getByTestId('pdf-save-cloud').click();
    await page.waitForTimeout(200);

    // Split mode
    await page.getByTestId('pdf-mode-split').click();
    await page.getByTestId('pdf-page-range-input').fill('2');
    await page.getByTestId('pdf-execute-btn').click();
    await page.getByTestId('pdf-result-box').waitFor({ state: 'visible' });
    const splitText = await page.getByTestId('pdf-result-box').textContent();
    assert.match(splitText || '', /1 sayfa/);
    await page.getByTestId('window-close-pdf-tools').click();

    // G3. Resim Boyutlandırıcı
    await page.getByTestId('desktop-icon-image-resizer').dblclick();
    await page.getByTestId('window-image-resizer').waitFor({ state: 'visible' });
    await page.getByTestId('img-local-input').setInputFiles({
      name: 'ornek.png',
      mimeType: 'image/png',
      buffer: Buffer.from(TINY_PNG_BASE64, 'base64'),
    });
    await page.getByTestId('img-width-input').fill('120');
    await page.getByTestId('img-generate-btn').click();
    await page.getByTestId('img-result-box').waitFor({ state: 'visible' });
    await page.getByTestId('img-save-cloud-btn').click();
    await page.waitForTimeout(200);
    await page.getByTestId('window-close-image-resizer').click();

    // G5. QR Kod Üretici
    await page.getByTestId('desktop-icon-qr-generator').dblclick();
    await page.getByTestId('window-qr-generator').waitFor({ state: 'visible' });
    await page.getByTestId('qr-generate-btn').click();
    await page.getByTestId('qr-error').waitFor({ state: 'visible' });
    await page.getByTestId('qr-text-input').fill('https://kuvarz-os.vercel.app');
    await page.getByTestId('qr-generate-btn').click();
    const qrSrc = await page.getByTestId('qr-preview-img').getAttribute('src');
    assert.ok(qrSrc?.startsWith('data:image/png;base64,'), 'QR code must render PNG data URL');
    await page.getByTestId('window-close-qr-generator').click();

    // G6. JSON Biçimlendirici
    await page.getByTestId('desktop-icon-json-formatter').dblclick();
    await page.getByTestId('window-json-formatter').waitFor({ state: 'visible' });
    await page.getByTestId('json-textarea').fill('{bozuk json');
    await page.getByTestId('json-format-btn').click();
    await page.getByTestId('json-error').waitFor({ state: 'visible' });
    await page.getByTestId('json-textarea').fill('{"ad":"Kuvarz","puan":100}');
    await page.getByTestId('json-format-btn').click();
    await page.getByTestId('json-valid').waitFor({ state: 'visible' });
    const formattedVal = await page.getByTestId('json-textarea').inputValue();
    assert.ok(formattedVal.includes('\n'), 'Formatted JSON should contain newlines');
    await page.getByTestId('json-minify-btn').click();
    const minifiedVal = await page.getByTestId('json-textarea').inputValue();
    assert.equal(minifiedVal, '{"ad":"Kuvarz","puan":100}');
    await page.getByTestId('window-close-json-formatter').click();

    // Second Browser Context (Cross-browser persistence check + 1920x1080 check)
    const context2 = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    await cloud.installOnContext(context2);
    const page2 = await context2.newPage();
    page2.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page2.on('pageerror', (err) => pageErrors.push(err.message));

    await page2.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page2.getByTestId('login-screen').waitFor({ state: 'visible', timeout: 5000 });
    await page2.getByTestId('desktop-code-input').fill('masaustu42');
    await page2.getByTestId('login-submit').click();
    await page2.getByTestId('desktop-root').waitFor({ state: 'visible' });
    assert.equal(await page2.getByTestId('desktop-root').getAttribute('data-theme'), 'light');

    // Verify saved Notepad file + Merged PDF exist in Belgeler from second browser
    await page2.getByTestId('desktop-icon-file-explorer').dblclick();
    await page2.getByTestId('fe-folder-Belgeler').dblclick();
    await page2.getByTestId('fe-file-dersnotu.txt').waitFor({ state: 'visible' });
    await page2.getByTestId('fe-file-birlestirilmis.pdf').waitFor({ state: 'visible' });

    await context2.close();
    await context.close();

    assert.equal(consoleErrors.length, 0, `Console errors found: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page errors found: ${pageErrors.join('; ')}`);

    console.log('ALL Playwright E2E tests (1280x720 + 1920x1080 + 2 browsers + 6 apps + Window Manager) PASSED with 0 console errors!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('PLAYWRIGHT E2E FAILED:', err);
  process.exit(1);
});
