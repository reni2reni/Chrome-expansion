let queue = [];

const formatType = document.getElementById('formatType');
const resolution = document.getElementById('resolution');
const videoQualityGroup = document.getElementById('videoQualityGroup');
const audioQualityGroup = document.getElementById('audioQualityGroup');
const urlListDiv = document.getElementById('urlList');
const statusDot = document.getElementById('statusDot');
const statusMessage = document.getElementById('statusMessage');
const usageMode = document.getElementById('usageMode');
const directNotice = document.getElementById('directNotice');
const convertSettingsArea = document.getElementById('convertSettingsArea');

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}

// そのまま（無変換）で保存可能なファイル/ストリーミング判定
function isDirectMediaUrl(url) {
    try {
        const parsed = new URL(url);
        const path = parsed.pathname.toLowerCase();
        // AAC, 音声各種, m3u8, mpd 等の判定
        return /\.(aac|m4a|mp3|flac|wav|ogg|opus|m3u8|mpd)($|\?)/i.test(path) ||
            /\.(aac|m4a|mp3|flac|wav|ogg|opus|m3u8|mpd)($|\?)/i.test(url);
    } catch {
        return false;
    }
}

chrome.storage.local.get({
    dlQueue: [],
    savedFormatType: 'mp4',
    savedResolution: '1080',
    savedUsageMode: 'playback'
}, (data) => {
    queue = data.dlQueue.map(item => {
        if (typeof item === 'string') {
            return { url: item, title: item, isDirect: isDirectMediaUrl(item) };
        }
        return {
            ...item,
            isDirect: item.isDirect !== undefined ? item.isDirect : isDirectMediaUrl(item.url)
        };
    });
    renderList();

    formatType.value = data.savedFormatType;
    resolution.value = data.savedResolution;
    if (usageMode) usageMode.value = data.savedUsageMode;
    updateFormatDisplay();
});

if (usageMode) {
    usageMode.addEventListener('change', () => {
        chrome.storage.local.set({ savedUsageMode: usageMode.value });
    });
}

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

// URL正規化
function normalizeVideoUrl(rawUrl) {
    let clean = rawUrl.trim();
    if (clean.includes('/shorts/')) {
        const parts = clean.split('/shorts/');
        if (parts[1]) {
            const id = parts[1].split(/[?&/]/)[0];
            return `https://www.youtube.com/watch?v=${id}`;
        }
    }
    // YouTube動画のみパラメータ&を整理、直リンクやクエリが必要な音声・配信はそのまま維持
    if (clean.includes('youtube.com') || clean.includes('youtu.be')) {
        return clean.split('&')[0];
    }
    return clean;
}

// タイトル取得（YouTubeはoEmbed、その他はファイル名やURL末尾）
async function fetchVideoTitle(url) {
    if (url.includes('youtube.com') || url.includes('youtu.be')) {
        try {
            const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
            if (res.ok) {
                const data = await res.json();
                if (data && data.title) return data.title;
            }
        } catch { }
    } else {
        try {
            const parsed = new URL(url);
            const fileName = parsed.pathname.split('/').filter(Boolean).pop();
            if (fileName) return decodeURIComponent(fileName);
        } catch { }
    }
    return url;
}

// 現在のページURLを取得して追加
document.getElementById('addUrlBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
        const cleanUrl = normalizeVideoUrl(tab.url);
        const direct = isDirectMediaUrl(cleanUrl);

        let title = (tab.title || cleanUrl).replace(/\s*-\s*YouTube$/, '').trim() || cleanUrl;
        if (direct) {
            title = await fetchVideoTitle(cleanUrl);
        }

        if (!queue.some(item => item.url === cleanUrl)) {
            queue.push({ url: cleanUrl, title: title, isDirect: direct });
            await chrome.storage.local.set({ dlQueue: queue });
            renderList();
        }
    }
});

// クリップボードからURLを貼付して追加
document.getElementById('pasteUrlBtn').addEventListener('click', async () => {
    try {
        const clipText = await navigator.clipboard.readText();
        if (!clipText || !clipText.trim()) {
            updateStatusUI('yellow', 'クリップボードが空です');
            return;
        }

        const lines = clipText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        let addedCount = 0;

        for (const line of lines) {
            if (!/^https?:\/\//i.test(line)) continue;
            const cleanUrl = normalizeVideoUrl(line);
            const direct = isDirectMediaUrl(cleanUrl);

            if (!queue.some(item => item.url === cleanUrl)) {
                const title = await fetchVideoTitle(cleanUrl);
                queue.push({ url: cleanUrl, title: title, isDirect: direct });
                addedCount++;
            }
        }

        if (addedCount > 0) {
            await chrome.storage.local.set({ dlQueue: queue });
            renderList();
        } else {
            updateStatusUI('yellow', '有効な新規URLが見つかりません');
        }
    } catch {
        updateStatusUI('red', 'クリップボード読取失敗');
    }
});

// 全消去
document.getElementById('clearListBtn').addEventListener('click', async () => {
    queue = [];
    await chrome.storage.local.set({ dlQueue: queue });
    renderList();
});

function renderList() {
    if (queue.length === 0) {
        urlListDiv.innerHTML = '<span style="color:#888;">(リストは空です)</span>';
        if (directNotice) directNotice.style.display = 'none';
        if (convertSettingsArea) convertSettingsArea.style.display = 'block';
        return;
    }

    const hasDirect = queue.some(item => item.isDirect);
    const hasYouTube = queue.some(item => !item.isDirect);

    // ダイレクトファイルがある場合は注意書きを表示
    if (directNotice) {
        directNotice.style.display = hasDirect ? 'block' : 'none';
    }
    // YouTube等設定が必要なファイルが一切無い場合は、動画設定フォーム自体を隠す
    if (convertSettingsArea) {
        convertSettingsArea.style.display = hasYouTube ? 'block' : 'none';
    }

    urlListDiv.innerHTML = queue.map((item, i) => {
        const tag = item.isDirect
            ? `<span class="item-tag tag-direct">直接</span>`
            : `<span class="item-tag tag-yt">変換</span>`;
        return `
        <div class="queue-item">
          ${tag}
          <span class="item-text" title="${escapeHtml(item.url)}">${i + 1}. ${escapeHtml(item.title)}</span>
          <button class="item-del-btn" data-index="${i}" title="この項目を削除">✕</button>
        </div>
      `;
    }).join('');

    urlListDiv.querySelectorAll('.item-del-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const targetIndex = parseInt(e.currentTarget.getAttribute('data-index'), 10);
            queue.splice(targetIndex, 1);
            await chrome.storage.local.set({ dlQueue: queue });
            renderList();
        });
    });
}

// ダウンロード送信
document.getElementById('downloadBtn').addEventListener('click', async () => {
    if (queue.length === 0) {
        updateStatusUI('yellow', '動画が登録されていません');
        return;
    }

    // 各アイテムの種別に応じて送信パラメータを生成
    const payload = queue.map(item => {
        if (item.isDirect) {
            // AACやストリーミングは動画解像度・用途設定に関係なくそのまま取得
            return {
                url: item.url,
                formatType: "direct",
                resolution: "original",
                bitrate: "original",
                usageMode: "direct"
            };
        }
        return {
            url: item.url,
            formatType: formatType.value,
            resolution: resolution.value,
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