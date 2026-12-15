(() => {
    "use strict";

    const WRAPPER_ID = "youtube-suite-controls-wrapper";
    const QUALITY_TEXT_ID = "youtube-video-quality-text";
    const CAPTURE_BTN_ID = "youtube-jpg-capture-button";
    const DOWNLOAD_BTN_ID = "youtube-video-dl-button";
    const SHORTS_STACK_ID = "youtube-suite-shorts-stack";
    const STYLE_ID = "youtube-suite-style";

    let lastUrl = location.href;
    let setupTimer = null;
    let lastActiveReel = null;

    function isShortsPage() {
        return location.pathname.startsWith("/shorts/");
    }

    function isWatchPage() {
        return location.pathname === "/watch";
    }

    function currentVideo() {
        if (isShortsPage()) {
            return (
                document.querySelector("ytd-reel-video-renderer[is-active] video") ||
                document.querySelector("#shorts-player video")
            );
        }
        if (isWatchPage()) {
            return (
                document.querySelector("#movie_player video.html5-main-video") ||
                document.querySelector("#movie_player video")
            );
        }
        return null;
    }

    // -----------------------------
    // サムネイル右クリック検知
    // -----------------------------
    document.addEventListener('contextmenu', (e) => {
        const linkElement = e.target.closest('a[href*="/watch"], a[href*="/shorts/"], a[href*="youtu.be"]');
        if (linkElement && linkElement.href) {
            const container = e.target.closest('ytd-rich-item-renderer, ytd-compact-video-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer');
            const titleElem = container ? container.querySelector('#video-title') : null;
            let title = titleElem ? (titleElem.getAttribute('title') || titleElem.textContent.trim()) : '';

            chrome.runtime.sendMessage({
                action: "setRightClickedUrl",
                url: linkElement.href,
                title: title
            });
        }
    }, true);

    // -----------------------------
    // 再生位置シークバー（通常・Shorts共通）
    // -----------------------------
    const PROGRESS_ID = "youtube-always-visible-progress";
    const PROGRESS_FILL_ID = "youtube-always-visible-progress-fill";
    const TIME_ID = "youtube-always-visible-time";
    let progressBar = null, progressFill = null, progressTime = null, progressVideo = null;
    let cachedLiveDetails = null, cachedIsLive = false, cachedStartMs = NaN;

    function ensureProgressBar() {
        if (progressBar && progressBar.isConnected) return progressBar;
        progressBar = document.getElementById(PROGRESS_ID);
        if (!progressBar) {
            progressBar = document.createElement("div");
            progressBar.id = PROGRESS_ID;
            progressBar.innerHTML = `<div id="${PROGRESS_FILL_ID}"></div><div id="${TIME_ID}"></div>`;
            document.body.appendChild(progressBar);
        }
        progressFill = progressBar.querySelector(`#${PROGRESS_FILL_ID}`);
        progressTime = progressBar.querySelector(`#${TIME_ID}`);
        return progressBar;
    }

    function formatTime(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
        const total = Math.floor(seconds);
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const secs = total % 60;
        return hours > 0
            ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
            : `${minutes}:${String(secs).padStart(2, "0")}`;
    }

    function refreshLiveInfo(video) {
        if (progressVideo === video) return;
        progressVideo = video;
        cachedLiveDetails = null; cachedIsLive = false; cachedStartMs = NaN;
        try {
            const player = document.getElementById("movie_player");
            const response = player?.getPlayerResponse?.() || window.ytInitialPlayerResponse;
            cachedLiveDetails = response?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails || null;
            const startTimestamp = cachedLiveDetails?.startTimestamp;
            cachedStartMs = startTimestamp ? Date.parse(startTimestamp) : NaN;
            cachedIsLive = Boolean(cachedLiveDetails?.isLiveNow || video.duration === Infinity || document.querySelector(".html5-video-player .ytp-live, .ytp-live"));
        } catch (_) {
            cachedIsLive = video.duration === Infinity;
        }
    }

    function updateProgressBar() {
        if (document.hidden) return;
        const bar = ensureProgressBar();
        const video = currentVideo();
        if (!video || !video.isConnected) {
            if (bar.style.display !== "none") bar.style.display = "none";
            progressVideo = null;
            return;
        }

        refreshLiveInfo(video);
        const rect = video.getBoundingClientRect();
        if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) {
            if (bar.style.display !== "none") bar.style.display = "none";
            return;
        }

        const duration = video.duration;
        const elapsed = Math.max(0, video.currentTime || 0);
        const progress = Number.isFinite(duration) && duration > 0 ? Math.max(0, Math.min(1, elapsed / duration)) : 0;

        let timeText = "";
        if (cachedIsLive || duration === Infinity) {
            if (Number.isFinite(cachedStartMs)) timeText = formatTime(Math.max(0, (Date.now() - cachedStartMs) / 1000));
        } else if (Number.isFinite(duration) && duration > 0) {
            timeText = `${formatTime(elapsed)} / ${formatTime(Math.max(0, duration - elapsed))}`;
        }

        if (progressTime.textContent !== timeText) progressTime.textContent = timeText;

        const left = `${Math.max(0, rect.left)}px`;
        const top = `${Math.min(window.innerHeight, rect.bottom) - 3}px`;
        const width = `${Math.max(0, Math.min(window.innerWidth, rect.right) - Math.max(0, rect.left))}px`;

        if (bar.style.left !== left) bar.style.left = left;
        if (bar.style.top !== top) bar.style.top = top;
        if (bar.style.width !== width) bar.style.width = width;
        if (bar.style.display !== "block") bar.style.display = "block";

        const fillWidth = `${progress * 100}%`;
        if (progressFill.style.width !== fillWidth) progressFill.style.width = fillWidth;
    }

    function startProgressBar() {
        updateProgressBar();
        setInterval(updateProgressBar, 1000);
        window.addEventListener("resize", updateProgressBar, { passive: true });
        window.addEventListener("scroll", updateProgressBar, { passive: true });
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) updateProgressBar();
        });
    }

    // -----------------------------
    // JPG キャプチャ
    // -----------------------------
    function makeFileName() {
        const now = new Date();
        const date = now.getFullYear() + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
        const time = String(now.getHours()).padStart(2, "0") + String(now.getMinutes()).padStart(2, "0") + String(now.getSeconds()).padStart(2, "0");
        const prefix = isShortsPage() ? "Shorts" : "YouTube";
        return `${prefix}_${date}_${time}.jpg`;
    }

    function captureImage() {
        const video = currentVideo();
        if (!video || !video.videoWidth || !video.videoHeight) {
            alert("映像が読み込まれていません。");
            return;
        }

        try {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            if (!ctx) return;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            canvas.toBlob((blob) => {
                if (!blob) return;
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = makeFileName();
                document.body.appendChild(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(url), 3000);
            }, "image/jpeg", 0.95);
        } catch (e) {
            console.error(e);
        }
    }

    // -----------------------------
    // スタイル定義
    // -----------------------------
    function installStyle() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = `
      /* 通常動画：コントロール枠 */
      #${WRAPPER_ID} {
        display: inline-flex !important;
        align-items: center !important;
        height: 100% !important;
        vertical-align: top !important;
      }

      /* 1. 画質表示テキスト */
      #${QUALITY_TEXT_ID} {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        font-size: 13px !important;
        font-weight: bold !important;
        color: #fff !important;
        margin-right: 4px !important;
        height: 100% !important;
        opacity: 0.9;
        user-select: none !important;
      }

      /* 2. キャプチャボタン & 3. DLボタン（共通） */
      #${WRAPPER_ID} .suite-control-btn {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 50px !important; /* ← 38px から 42px または 44px に拡大 */
        height: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
        border: none !important;
        background: transparent !important;
        cursor: pointer !important;
        color: #fff !important;
      }
      #${WRAPPER_ID} .suite-control-btn:hover {
        background: rgba(255, 255, 255, 0.15) !important;
      }
      #${WRAPPER_ID} .suite-control-btn svg {
        pointer-events: none !important;
      }

      /* Shorts用フローティングスタック */
      #${SHORTS_STACK_ID} {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        gap: 10px !important;
        z-index: 9999 !important;
      }

      #${SHORTS_STACK_ID} .shorts-suite-btn {
        width: 48px !important;
        height: 48px !important;
        border-radius: 50% !important;
        background: rgba(0, 0, 0, 0.65) !important;
        border: 1px solid rgba(255, 255, 255, 0.2) !important;
        color: #fff !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5) !important;
        transition: background-color 0.2s !important;
      }
      #${SHORTS_STACK_ID} .shorts-suite-btn:hover {
        background: rgba(0, 0, 0, 0.9) !important;
      }

      #${SHORTS_STACK_ID} #shorts-quality-text {
        color: #fff !important;
        font-size: 12px !important;
        font-weight: bold !important;
        text-shadow: 0 1px 3px rgba(0,0,0,0.9) !important;
      }

      /* 常時シークバー */
      #youtube-always-visible-progress {
        position: fixed !important;
        display: none;
        height: 3px !important;
        background: rgba(255,255,255,0.28) !important;
        z-index: 2147483646 !important;
        pointer-events: none !important;
      }
      #youtube-always-visible-progress-fill {
        position: absolute !important;
        top: 0 !important; left: 0 !important;
        width: 0%; height: 3px !important;
        background: #ff0000 !important;
      }
      #youtube-always-visible-time {
        position: absolute !important;
        right: 4px !important; top: 5px !important;
        color: #fff !important;
        background: rgba(0,0,0,0.68) !important;
        border-radius: 3px !important;
        padding: 2px 5px !important;
        font: 14px/1.3 Arial, sans-serif !important;
        pointer-events: none !important;
      }

      #movie_player video, #shorts-player video, ytd-reel-video-renderer video {
        transition: transform 0.2s ease, transform-origin 0.2s ease;
      }
    `;
        document.head.appendChild(style);
    }

    // -----------------------------
    // コントロール要素の作成（通常動画）
    // 順序: [画質テキスト] -> [キャプチャ] -> [DL]
    // -----------------------------
    function createSuiteControls() {
        const wrapper = document.createElement("span");
        wrapper.id = WRAPPER_ID;

        // 1. 画質表示テキスト
        const qualityText = document.createElement("span");
        qualityText.id = QUALITY_TEXT_ID;
        qualityText.textContent = "---";
        wrapper.appendChild(qualityText);

        // 2. JPGキャプチャボタン (カメラ)
        const capBtn = document.createElement("button");
        capBtn.id = CAPTURE_BTN_ID;
        capBtn.className = "suite-control-btn ytp-button";
        capBtn.title = "JPG画像をキャプチャ";
        capBtn.innerHTML = `
      <svg style="width: 22px; height: 22px;" viewBox="0 0 24 24" fill="#fff">
        <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Zm0 6.1a2.3 2.3 0 1 1 0-4.6 2.3 2.3 0 0 1 0 4.6Z"/>
        <path d="M9 3.5 7.6 5.4H5.5A2.5 2.5 0 0 0 3 7.9v10.6A2.5 2.5 0 0 0 5.5 21h13a2.5 2.5 0 0 0 2.5-2.5V7.9a2.5 2.5 0 0 0-2.5-2.5h-2.1L15 3.5H9Zm.8 1.5h4.4l1.4 1.9h2.9c.6 0 1 .4 1 1v10.6c0 .6-.4 1-1 1h-13c-.6 0-1-.4-1-1V7.9c0-.6.4-1 1-1h2.9L9.8 5Z"/>
      </svg>
    `;
        capBtn.addEventListener("click", (e) => {
            e.preventDefault(); e.stopPropagation();
            captureImage();
        });
        wrapper.appendChild(capBtn);

        // 3. 動画ダウンロードボタン (矢印)
        const dlBtn = document.createElement("button");
        dlBtn.id = DOWNLOAD_BTN_ID;
        dlBtn.className = "suite-control-btn ytp-button";
        dlBtn.title = "ワンクリックダウンロード (自動最適解像度)";
        dlBtn.innerHTML = `
      <svg style="width: 26px; height: 26px;" viewBox="0 0 36 36">
        <path id="suite-dl-path" fill="none" d="M18,7 L18,21 M12,15 L18,21 L24,15 M10,25 L26,25" 
              stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
        dlBtn.addEventListener("click", (e) => {
            e.preventDefault(); e.stopPropagation();
            const videoUrl = window.location.href.split('&')[0];
            const path = dlBtn.querySelector('#suite-dl-path');

            chrome.runtime.sendMessage({ action: "quickDownload", url: videoUrl }, (res) => {
                path.setAttribute('stroke', (res && res.success) ? '#28a745' : '#dc3545');
                setTimeout(() => path.setAttribute('stroke', '#fff'), 2000);
            });
        });
        wrapper.appendChild(dlBtn);

        // 画質の定期更新
        setInterval(() => {
            if (document.hidden) return;
            try {
                const player = document.getElementById("movie_player");
                if (player && typeof player.getPlaybackQuality === "function") {
                    const q = player.getPlaybackQuality();
                    if (q && q !== "unknown") {
                        const match = q.match(/\d+/);
                        qualityText.textContent = match ? `${match}P` : q.toUpperCase();
                        return;
                    }
                }
                const video = currentVideo();
                if (video && video.videoHeight) {
                    qualityText.textContent = `${video.videoHeight}P`;
                    return;
                }
                qualityText.textContent = "---";
            } catch (_) {
                qualityText.textContent = "---";
            }
        }, 500);

        return wrapper;
    }

    // -----------------------------
    // 通常動画への配置
    // -----------------------------
    function placeWatchControls() {
        const player = document.querySelector("#movie_player");
        if (!player) return false;
        const rightControls = player.querySelector(".ytp-right-controls");
        if (!rightControls || !rightControls.isConnected) return false;

        const stack = document.getElementById(SHORTS_STACK_ID);
        if (stack) stack.remove();

        let wrapper = document.getElementById(WRAPPER_ID);
        if (!wrapper) wrapper = createSuiteControls();

        if (wrapper.parentElement === rightControls && wrapper.isConnected) return true;

        try {
            rightControls.insertBefore(wrapper, rightControls.firstChild);
            return true;
        } catch (_) {
            rightControls.appendChild(wrapper);
            return true;
        }
    }

    // -----------------------------
    // Shorts への配置（マウスホバー時のみ表示）
    // -----------------------------
    // -----------------------------
    // Shorts への配置（動画の映像枠内に常時固定表示）
    // -----------------------------
    function placeShortsControls() {
        const wrapper = document.getElementById(WRAPPER_ID);
        if (wrapper) wrapper.remove();

        const reels = document.querySelectorAll('ytd-reel-video-renderer');
        reels.forEach(reel => {
            if (reel.querySelector(`#${SHORTS_STACK_ID}`)) return;

            const targetContainer = reel.querySelector('#player-container') ||
                reel.querySelector('.html5-video-player') ||
                reel.querySelector('#shorts-player');
            if (!targetContainer) return;

            targetContainer.style.position = 'relative';

            const stack = document.createElement("div");
            stack.id = SHORTS_STACK_ID;

            // ▼▼▼ 画面内（右下）の位置設定 & 常時表示 ▼▼▼
            stack.style.setProperty('position', 'absolute', 'important');
            stack.style.setProperty('right', '16px', 'important');
            stack.style.setProperty('bottom', '20px', 'important'); // 決めた位置のまま
            stack.style.zIndex = '9999';
            stack.style.display = 'flex';
            stack.style.flexDirection = 'column';
            stack.style.alignItems = 'center';
            stack.style.gap = '10px';

            // ▼▼▼ 初期状態は非表示（透明＆クリック無効） ▼▼▼
            stack.style.setProperty('opacity', '0', 'important');
            stack.style.setProperty('pointer-events', 'none', 'important');
            stack.style.setProperty('transition', 'opacity 0.2s ease', 'important'); // フェード演出

            // ▼▼▼ 動画画面にマウスが入った時だけ表示し、出たら消す ▼▼▼
            targetContainer.onmouseenter = () => {
                stack.style.setProperty('opacity', '1', 'important');
                stack.style.setProperty('pointer-events', 'auto', 'important');
            };
            targetContainer.onmouseleave = () => {
                stack.style.setProperty('opacity', '0', 'important');
                stack.style.setProperty('pointer-events', 'none', 'important');
            };

            // ボタン共通スタイル（黒半透明サークル）
            const applyCircleStyle = (btn) => {
                btn.style.width = '46px';
                btn.style.height = '46px';
                btn.style.borderRadius = '50%';
                btn.style.backgroundColor = 'rgba(0, 0, 0, 0.65)';
                btn.style.border = '1px solid rgba(255, 255, 255, 0.25)';
                btn.style.color = '#fff';
                btn.style.display = 'flex';
                btn.style.alignItems = 'center';
                btn.style.justifyContent = 'center';
                btn.style.cursor = 'pointer';
                btn.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.5)';
                btn.style.padding = '0';
                btn.style.margin = '0';
                btn.style.outline = 'none';
                btn.style.transition = 'background-color 0.2s, transform 0.1s';

                btn.addEventListener('mouseenter', () => {
                    btn.style.backgroundColor = 'rgba(0, 0, 0, 0.88)';
                });
                btn.addEventListener('mouseleave', () => {
                    btn.style.backgroundColor = 'rgba(0, 0, 0, 0.65)';
                });
            };

            // 1. 画質表示テキスト
            const qText = document.createElement("span");
            qText.className = "shorts-quality-text";
            qText.style.color = '#fff';
            qText.style.fontSize = '12px';
            qText.style.fontWeight = 'bold';
            qText.style.textShadow = '0 1px 3px rgba(0,0,0,0.9)';
            qText.style.userSelect = 'none';
            qText.textContent = "---";
            stack.appendChild(qText);

            // 2. キャプチャボタン (カメラ)
            const capBtn = document.createElement("button");
            capBtn.title = "JPG画像をキャプチャ";
            applyCircleStyle(capBtn);
            capBtn.innerHTML = `
        <svg style="width: 22px; height: 22px; pointer-events: none;" viewBox="0 0 24 24" fill="#fff">
          <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Zm0 6.1a2.3 2.3 0 1 1 0-4.6 2.3 2.3 0 0 1 0 4.6Z"/>
          <path d="M9 3.5 7.6 5.4H5.5A2.5 2.5 0 0 0 3 7.9v10.6A2.5 2.5 0 0 0 5.5 21h13a2.5 2.5 0 0 0 2.5-2.5V7.9a2.5 2.5 0 0 0-2.5-2.5h-2.1L15 3.5H9Zm.8 1.5h4.4l1.4 1.9h2.9c.6 0 1 .4 1 1v10.6c0 .6-.4 1-1 1h-13c-.6 0-1-.4-1-1V7.9c0-.6.4-1 1-1h2.9L9.8 5Z"/>
        </svg>
      `;
            capBtn.addEventListener("click", (e) => {
                e.preventDefault(); e.stopPropagation();
                captureImage();
            });
            stack.appendChild(capBtn);

            // 3. ダウンロードボタン (矢印)
            const dlBtn = document.createElement("button");
            dlBtn.title = "ショートをダウンロード";
            applyCircleStyle(dlBtn);
            dlBtn.innerHTML = `
        <svg style="width: 24px; height: 24px; pointer-events: none;" viewBox="0 0 36 36">
          <path class="shorts-dl-path" fill="none" d="M18,7 L18,21 M12,15 L18,21 L24,15 M10,25 L26,25" 
                stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
            dlBtn.addEventListener("click", (e) => {
                e.preventDefault(); e.stopPropagation();

                let targetUrl = window.location.href;
                const shareLink = reel.querySelector('a[href*="/shorts/"]');
                if (shareLink && shareLink.href) {
                    targetUrl = shareLink.href;
                }
                targetUrl = targetUrl.split('?')[0].split('&')[0];

                const path = dlBtn.querySelector('.shorts-dl-path');
                chrome.runtime.sendMessage({ action: "quickDownload", url: targetUrl }, (res) => {
                    path.setAttribute('stroke', (res && res.success) ? '#28a745' : '#dc3545');
                    setTimeout(() => path.setAttribute('stroke', '#fff'), 2000);
                });
            });
            stack.appendChild(dlBtn);

            // 動画枠（player-container）に直接配置
            targetContainer.appendChild(stack);
        });

        // 画質の自動更新
        if (!window._shortsQualityInterval) {
            window._shortsQualityInterval = setInterval(() => {
                if (!isShortsPage() || document.hidden) return;
                const currentReel = document.querySelector("ytd-reel-video-renderer[is-active]");
                if (currentReel) {
                    const video = currentReel.querySelector("video");
                    const qText = currentReel.querySelector(".shorts-quality-text");
                    if (video && video.videoHeight && qText) {
                        qText.textContent = `${video.videoHeight}P`;
                        return;
                    }
                }
            }, 500);
        }

        return true;
    }

    function ensureButtons() {
        installStyle();
        if (isShortsPage()) {
            placeShortsControls();
        } else if (isWatchPage()) {
            placeWatchControls();
        } else {
            const w = document.getElementById(WRAPPER_ID);
            const s = document.getElementById(SHORTS_STACK_ID);
            if (w) w.remove();
            if (s) s.remove();
        }
    }

    // -----------------------------
    // Ctrl + クリック拡大＆ドラッグ移動
    // -----------------------------
    let zoomStep = 0, currentOriginX = 50, currentOriginY = 50, translateX = 0, translateY = 0;

    function updateTransform(video) {
        if (zoomStep === 1) {
            video.style.transformOrigin = `${currentOriginX}% ${currentOriginY}%`;
            video.style.transform = `scale(2) translate(${translateX}px, ${translateY}px)`;
        } else if (zoomStep === 2) {
            video.style.transformOrigin = `${currentOriginX}% ${currentOriginY}%`;
            video.style.transform = `scale(4) translate(${translateX}px, ${translateY}px)`;
        } else {
            video.style.transform = "scale(1) translate(0px, 0px)";
            translateX = 0; translateY = 0;
        }
    }

    function initZoomFeature() {
        let isDragging = false, startX = 0, startY = 0, hasDragged = false;

        document.addEventListener("mousedown", (event) => {
            if (!event.ctrlKey && !event.metaKey) return;
            const video = currentVideo();
            const player = document.querySelector("#movie_player") || document.querySelector("#shorts-player") || document.querySelector("ytd-reel-video-renderer[is-active]");
            if (!video || !player || !player.contains(event.target)) return;
            isDragging = true; hasDragged = false;
            startX = event.clientX; startY = event.clientY;
        }, true);

        document.addEventListener("mousemove", (event) => {
            if (!isDragging) return;
            const dx = event.clientX - startX, dy = event.clientY - startY;
            if (Math.hypot(dx, dy) > 5) hasDragged = true;
            if (hasDragged && zoomStep > 0) {
                event.preventDefault();
                const video = currentVideo();
                if (!video) return;
                const scale = zoomStep === 2 ? 4 : 2;
                translateX += dx / scale;
                translateY += dy / scale;
                startX = event.clientX; startY = event.clientY;
                updateTransform(video);
            }
        }, true);

        document.addEventListener("mouseup", () => { isDragging = false; }, true);

        document.addEventListener("click", (event) => {
            if (!event.ctrlKey && !event.metaKey) return;
            const video = currentVideo();
            const player = document.querySelector("#movie_player") || document.querySelector("#shorts-player") || document.querySelector("ytd-reel-video-renderer[is-active]");
            if (!video || !player || !player.contains(event.target)) return;
            if (hasDragged) { hasDragged = false; return; }

            event.preventDefault(); event.stopPropagation();

            if (zoomStep === 0) {
                const rect = video.getBoundingClientRect();
                currentOriginX = ((event.clientX - rect.left) / rect.width) * 100;
                currentOriginY = ((event.clientY - rect.top) / rect.height) * 100;
                translateX = 0; translateY = 0; zoomStep = 1;
            } else if (zoomStep === 1) {
                zoomStep = 2;
            } else {
                zoomStep = 0;
            }
            updateTransform(video);
        }, true);
    }

    // -----------------------------
    // 初期化・監視
    // -----------------------------
    function initialize() {
        installStyle();
        initZoomFeature();
        startProgressBar();
        ensureButtons();

        [500, 1200, 2500, 4000].forEach((d) => setTimeout(ensureButtons, d));

        document.addEventListener("yt-navigate-finish", () => {
            lastUrl = location.href;
            zoomStep = 0;
            const video = currentVideo();
            if (video) updateTransform(video);
            if (setupTimer) clearTimeout(setupTimer);
            setupTimer = setTimeout(ensureButtons, 300);
        });

        window.addEventListener("popstate", () => {
            lastUrl = location.href;
            zoomStep = 0;
            const video = currentVideo();
            if (video) updateTransform(video);
            ensureButtons();
        });

        const observer = new MutationObserver(() => ensureButtons());
        observer.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize, { once: true });
    } else {
        initialize();
    }
})();