let queue = [];

const formatType = document.getElementById('formatType');
const resolution = document.getElementById('resolution');
const videoQualityGroup = document.getElementById('videoQualityGroup');
const audioQualityGroup = document.getElementById('audioQualityGroup');
const urlListDiv = document.getElementById('urlList');
const statusDot = document.getElementById('statusDot');
const statusMessage = document.getElementById('statusMessage');

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}

const usageMode = document.getElementById('usageMode');
const usageModeGroup = document.getElementById('usageModeGroup');

// 初期読み込み（設定の復元）
chrome.storage.local.get({
    dlQueue: [],
    savedFormatType: 'mp4',
    savedResolution: '1080',
    savedUsageMode: 'playback'
}, (data) => {
    queue = data.dlQueue.map(item => typeof item === 'string' ? { url: item, title: item, isShorts: false } : item);
    renderList();

    formatType.value = data.savedFormatType;
    resolution.value = data.savedResolution;
    if (usageMode) usageMode.value = data.savedUsageMode;
    updateFormatDisplay();
});

// 用途変更時の保存
if (usageMode) {
    usageMode.addEventListener('change', () => {
        chrome.storage.local.set({ savedUsageMode: usageMode.value });
    });
}

// ▼▼▼ Shorts ⇔ 通常動画の切り替え処理 ▼▼▼
document.getElementById('toggleShortsBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || !tab.url) return;

    let url;
    try {
        url = new URL(tab.url);
    } catch {
        return;
    }

    if (!["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname)) return;

    const shortsMatch = url.pathname.match(/^\/shorts\/([^/?]+)/);
    if (shortsMatch) {
        const videoId = shortsMatch[1];
        const watchUrl = new URL("https://www.youtube.com/watch");
        watchUrl.searchParams.set("v", videoId);
        await chrome.tabs.update(tab.id, { url: watchUrl.toString() });
        window.close();
        return;
    }

    if (url.pathname === "/watch") {
        const videoId = url.searchParams.get("v");
        if (videoId) {
            await chrome.tabs.update(tab.id, { url: `https://www.youtube.com/shorts/${encodeURIComponent(videoId)}` });
            window.close();
        }
    }
});

function updateFormatDisplay() {
    if (formatType.value === 'mp3') {
        videoQualityGroup.style.display = 'none';
        audioQualityGroup.style.display = 'block';
    } else {
        videoQualityGroup.style.display = 'block';
        audioQualityGroup.style.display = 'none';
    }
}

formatType.addEventListener('change', () => {
    updateFormatDisplay();
    chrome.storage.local.set({ savedFormatType: formatType.value });
});

resolution.addEventListener('change', () => {
    chrome.storage.local.set({ savedResolution: resolution.value });
});

// ▼▼ URLからタイトルを取得する関数 (失敗時はURLそのまま) ▼▼
async function fetchVideoTitle(url) {
    try {
        const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
        if (res.ok) {
            const data = await res.json();
            return data.title || url;
        }
    } catch (_) { }
    return url;
}

// ▼▼ URLを正規化する関数 ▼▼
function normalizeYouTubeUrl(rawUrl) {
    if (!rawUrl) return null;
    try {
        const u = new URL(rawUrl.trim());
        if (u.hostname === "youtu.be") {
            const id = u.pathname.replace(/^\/+/, "").split("/")[0];
            return id ? `https://www.youtube.com/watch?v=${id}` : null;
        }
        if (u.hostname.endsWith("youtube.com")) {
            const shortsMatch = u.pathname.match(/^\/shorts\/([^/?]+)/);
            if (shortsMatch) {
                return `https://www.youtube.com/watch?v=${shortsMatch[1]}`;
            }
            if (u.pathname === "/watch" && u.searchParams.get("v")) {
                return `https://www.youtube.com/watch?v=${u.searchParams.get("v")}`;
            }
        }
    } catch (_) { }
    return null;
}

// ▼▼ キューにURLを追加する共通関数 ▼▼
async function addUrlToQueue(rawUrl, givenTitle = '') {
    if (!rawUrl) return;
    const isShorts = rawUrl.includes('/shorts/');
    const cleanUrl = normalizeYouTubeUrl(rawUrl);

    if (!cleanUrl) {
        updateStatusUI('yellow', '無効なYouTube URLです');
        return;
    }

    if (queue.some(item => item.url === cleanUrl)) {
        updateStatusUI('yellow', '既にリストに存在します');
        return;
    }

    updateStatusUI('yellow', 'タイトル取得中...');

    const title = givenTitle || await fetchVideoTitle(cleanUrl);

    queue.push({ url: cleanUrl, title: title, isShorts: isShorts });
    await chrome.storage.local.set({ dlQueue: queue });
    renderList();
    updateStatusUI('green', title === cleanUrl ? '追加しました（タイトル未取得）' : 'リストに追加しました');
}

// 現在のURLを追加ボタン
document.getElementById('addUrlBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
        let title = (tab.title || '').replace(/\s*-\s*YouTube$/, '').trim();
        await addUrlToQueue(tab.url, title);
    }
});

// ▼▼ 「URL貼り付け」ボタン（クリップボードから即座に登録） ▼▼
document.getElementById('pasteUrlBtn').addEventListener('click', async () => {
    try {
        const text = await navigator.clipboard.readText();
        if (text) {
            await addUrlToQueue(text);
        } else {
            updateStatusUI('yellow', 'クリップボードが空です');
        }
    } catch (_) {
        // クリップボード読み取りがブロックされた場合は入力欄の値を使用
        const inputElem = document.getElementById('manualUrlInput');
        if (inputElem && inputElem.value) {
            await addUrlToQueue(inputElem.value);
            inputElem.value = '';
        } else {
            updateStatusUI('yellow', 'URLを入力欄に貼り付けてください');
        }
    }
});

// ▼▼ 入力欄で Enter キーを押したときも直接追加 ▼▼
document.getElementById('manualUrlInput').addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        const inputElem = e.target;
        if (inputElem.value.trim()) {
            await addUrlToQueue(inputElem.value.trim());
            inputElem.value = '';
        }
    }
});

// 全消去
document.getElementById('clearListBtn').addEventListener('click', async () => {
    queue = [];
    await chrome.storage.local.set({ dlQueue: queue });
    renderList();
});

// リスト描画（タイトル表示・✕個別削除）
function renderList() {
    if (queue.length === 0) {
        urlListDiv.innerHTML = '<span style="color:#888;">(リストは空です)</span>';
        return;
    }

    urlListDiv.innerHTML = queue.map((item, i) => `
    <div class="queue-item">
      <span class="item-text" title="${escapeHtml(item.url)}">${i + 1}. ${escapeHtml(item.title)}</span>
      <button class="item-del-btn" data-index="${i}" title="この項目を削除">✕</button>
    </div>
  `).join('');

    urlListDiv.querySelectorAll('.item-del-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const targetIndex = parseInt(e.currentTarget.getAttribute('data-index'), 10);
            queue.splice(targetIndex, 1);
            await chrome.storage.local.set({ dlQueue: queue });
            renderList();
        });
    });
}

// ▼▼▼ 縦長動画用の解像度自動変換マップ ▼▼▼
const VERTICAL_RES_MAP = {
    '480': '854',
    '720': '1280',
    '1080': '1920',
    '1440': '2560',
    '2160': '3840'
};

function getAdjustedResolution(res, isShorts) {
    if (!isShorts || res === 'auto') return res;
    return VERTICAL_RES_MAP[res] || res;
}

// 一括DL送信
document.getElementById('downloadBtn').addEventListener('click', async () => {
    if (queue.length === 0) {
        updateStatusUI('yellow', '動画が登録されていません');
        return;
    }

    const payload = queue.map(item => {
        const isShorts = Boolean(item.isShorts || item.url.includes('/shorts/'));
        return {
            url: item.url,
            formatType: formatType.value,
            resolution: getAdjustedResolution(resolution.value, isShorts),
            bitrate: document.getElementById('bitrate').value,
            usageMode: usageMode ? usageMode.value : "playback"
        };
    });

    try {
        updateStatusUI('yellow', '転送中...');
        const response = await fetch('http://localhost:50005/download', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            queue = [];
            await chrome.storage.local.set({ dlQueue: queue });
            renderList();
            checkServerStatus();
        } else {
            throw new Error();
        }
    } catch (err) {
        updateStatusUI('red', 'アプリ未起動 (転送失敗)');
    }
});

function updateStatusUI(color, text) {
    statusDot.className = 'status-dot';
    if (color === 'green') statusDot.classList.add('dot-green');
    else if (color === 'yellow') statusDot.classList.add('dot-yellow');
    else if (color === 'red') statusDot.classList.add('dot-red');
    statusMessage.textContent = text;
}

async function checkServerStatus() {
    try {
        const res = await fetch('http://localhost:50005/status');
        if (res.ok) {
            const data = await res.json();
            if (data.isProcessing) {
                updateStatusUI('yellow', `ダウンロード処理中 (残り: ${data.queueCount}件)`);
            } else {
                updateStatusUI('green', 'アプリ接続中 (待機中)');
            }
        } else {
            updateStatusUI('red', 'アプリ応答なし');
        }
    } catch {
        updateStatusUI('red', 'アプリ未起動 (オフライン)');
    }
}

checkServerStatus();
setInterval(checkServerStatus, 1500);