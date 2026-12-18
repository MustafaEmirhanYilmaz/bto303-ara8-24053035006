import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3100';

async function requestJson(path, init) {
  const res = await fetch(`${BASE_URL}${path}`, init);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Non-JSON response from ${path} (${res.status}): ${text}`);
  }
  return { status: res.status, json };
}

async function run() {
  console.log('Running API security & validation tests against', BASE_URL);

  // 1. Empty desktop code
  {
    const { status, json } = await requestJson('/api/desktop/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '' }),
    });
    assert.equal(status, 400);
    assert.equal(json.ok, false);
    assert.match(json.error, /en az 3/i);
  }

  // 2. Too short code (<3)
  {
    const { status, json } = await requestJson('/api/desktop/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'ab' }),
    });
    assert.equal(status, 400);
    assert.match(json.error, /en az 3/i);
  }

  // 3. Too long code (>20)
  {
    const { status, json } = await requestJson('/api/desktop/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'a'.repeat(21) }),
    });
    assert.equal(status, 400);
    assert.match(json.error, /en fazla 20/i);
  }

  // 4. Special characters / traversal in code
  {
    const { status, json } = await requestJson('/api/desktop/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '../etc' }),
    });
    assert.equal(status, 400);
    assert.equal(json.ok, false);
  }

  // 5. Path traversal attempt in file listing
  {
    const { status, json } = await requestJson(
      '/api/desktop/files?code=masaustu42&path=../baskamasaustu/Belgeler'
    );
    assert.equal(status, 400);
    assert.equal(json.ok, false);
  }

  // 6. Attempt to access .ayarlar.json via download
  {
    const { status, json } = await requestJson(
      '/api/desktop/files/download?code=masaustu42&path=.ayarlar.json'
    );
    assert.equal(status, 400);
    assert.equal(json.ok, false);
  }

  // 7. Attempt to create hidden dot folder
  {
    const { status, json } = await requestJson('/api/desktop/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'masaustu42', parentPath: '', name: '.gizli' }),
    });
    assert.equal(status, 400);
    assert.equal(json.ok, false);
  }

  // 8. Over 3 MB file rejected on server
  {
    const bigBytes = new Uint8Array(3 * 1024 * 1024 + 10);
    const form = new FormData();
    form.append('code', 'masaustu42');
    form.append('folderPath', 'Belgeler');
    form.append('files', new Blob([bigBytes], { type: 'application/octet-stream' }), 'buyuk.bin');

    const { status, json } = await requestJson('/api/desktop/files/upload', {
      method: 'POST',
      body: form,
    });
    assert.equal(status, 413);
    assert.match(json.error, /3 MB/i);
  }

  // 9. Missing BLOB_READ_WRITE_TOKEN returns clean 503 without crashing or leaking secrets
  {
    const { status, json } = await requestJson('/api/desktop/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'masaustu42' }),
    });
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      assert.equal(status, 503);
      assert.equal(json.ok, false);
      assert.match(json.error, /BLOB_READ_WRITE_TOKEN/);
      assert.ok(!json.error.includes('vercel_blob_rw_'));
    } else {
      assert.equal(status, 200);
      assert.equal(json.ok, true);
    }
  }

  // 10. Invalid JSON body handled cleanly
  {
    const { status, json } = await requestJson('/api/desktop/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(status, 400);
    assert.equal(json.ok, false);
  }

  console.log('ALL 10 API security & validation tests PASSED!');
}

run().catch((err) => {
  console.error('API TEST FAILED:', err);
  process.exit(1);
});
