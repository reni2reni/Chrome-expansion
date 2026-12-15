// 右クリックメニューの登録
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.removeAll(() => {
        chrome.contextMenus.create({
            id: "add-to-dl-queue",
            title: "DL-URLリストに追加",
            contexts: ["link", "image", "video"],
            documentUrlPatterns: ["*://*.youtube.com/*", "*://youtu.be/*"]
        });
    });
});

let lastThumbnailInfo = { url: null, title: '', isShorts: false };

// content.js からのメッセージ受信
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "setRightClickedUrl") {
        lastThumbnailInfo = {
            url: request.url,
            title: request.title || '',
            isShorts: Boolean(request.isShorts || (request.url && request.url.includes('/shorts/')))
        };
    }

    // ワンクリック直接ダウンロード要求
    if (request.action === "quickDownload") {
        let cleanUrl = request.url.replace('/shorts/', '/watch?v=').split('&')[0];

        const payload = [{
            url: cleanUrl,
            formatType: "mp4",
            resolution: "auto",
            bitrate: "192",
            usageMode: "playback" // 再生用（最速結合）を指定
        }];

        fetch('http://localhost:50005/download', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
            .then(res => sendResponse({ success: res.ok }))
            .catch(() => sendResponse({ success: false }));

        return true;
    }
});

// タイトル取得フォールバック (oEmbed)
async function fetchTitleFallback(url) {
    try {
        const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
        if (res.ok) {
            const data = await res.json();
            return data.title || url;
        }
    } catch { }
    return url;
}

// 右クリックメニュー実行時
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === "add-to-dl-queue") {
        let rawUrl = lastThumbnailInfo.url || info.linkUrl || (tab ? tab.url : null);

        if (rawUrl) {
            const isShorts = Boolean(lastThumbnailInfo.isShorts || rawUrl.includes('/shorts/'));

            let cleanUrl = rawUrl.split('&')[0];
            cleanUrl = cleanUrl.replace('shorts/', 'watch?v=');

            if (cleanUrl.includes('watch?v=') || cleanUrl.includes('youtu.be/')) {
                let title = lastThumbnailInfo.title;
                if (!title) {
                    title = await fetchTitleFallback(cleanUrl);
                }

                const result = await chrome.storage.local.get({ dlQueue: [] });
                let queue = result.dlQueue.map(item => typeof item === 'string' ? { url: item, title: item, isShorts: false } : item);

                if (!queue.some(item => item.url === cleanUrl)) {
                    queue.push({ url: cleanUrl, title: title, isShorts: isShorts });
                    await chrome.storage.local.set({ dlQueue: queue });
                }
            }
        }
    }
});