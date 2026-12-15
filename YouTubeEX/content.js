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
    let isHoveringShortsFrame = false;

    function isShortsPage() {
        return location.pathname.startsWith("/shorts/");
    }

    function isWatchPage() {
        return location.pathname === "/watch";
    }

    function getActiveReel() {
        if (!isShortsPage()) return null;
        return (
            document.querySelector("ytd-reel-video-renderer[is-active]") ||
            document.querySelector("ytd-reel-video-renderer[is-playing]") ||
            document.querySelector("ytd-reel-video-renderer")
        );
    }

    function getShortsVideoRect() {
        const video = currentVideo();
        if (video && video.isConnected) {
            const r = video.getBoundingClientRect();
            if (r.width > 50 && r.height > 50) return r;
        }
        const activeReel = getActiveReel();
        const container =
            activeReel?.querySelector("#player-container") ||
            activeReel?.querySelector(".html5-video-player") ||
            document.getElementById("shorts-player") ||
            activeReel;
        if (!container) return null;
        const r = container.getBoundingClientRect();
        return (r.width > 50 && r.height > 50) ? r : null;
    }

    function currentVideo() {
        if (isShortsPage()) {
            const activeReel = getActiveReel();
            return (
                activeReel?.querySelector("video") ||
                document.querySelector("#shorts-player video") ||
                document.querySelector("ytd-reel-video-renderer video")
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
    document.addEventListener("contextmenu", (e) => {
        if (!chrome.runtime?.id) return;

        const linkElement = e.target.closest('a[href*="/watch"], a[href*="/shorts/"], a[href*="youtu.be"]');
        if (linkElement && linkElement.href) {
            const container = e.target.closest("ytd-rich-item-renderer, ytd-compact-video-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer");
            const titleElem = container ? container.querySelector("#video-title") : null;
            let title = titleElem ? (titleElem.getAttribute("title") || titleElem.textContent.trim()) : "";

            try {
                chrome.runtime.sendMessage({
                    action: "setRightClickedUrl",
                    url: linkElement.href,
                    title: title,
                    isShorts: linkElement.href.includes("/shorts/")
                });
            } catch (_) { }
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

        const player = document.getElementById("movie_player");
        if (player && !player.classList.contains("ytp-autohide")) {
            if (bar.style.display !== "none") bar.style.display = "none";
            return;
        }
        if (isShortsPage() && isHoveringShortsFrame) {
            if (bar.style.display !== "none") bar.style.display = "none";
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
        setInterval(updateProgressBar, 500);
        window.addEventListener("resize", updateProgressBar, { passive: true });
        window.addEventListener("scroll", updateProgressBar, { passive: true });
        document.addEventListener("mousemove", updateProgressBar, { passive: true });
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

    function captureImage(targetVideo = null) {
        const video = targetVideo || currentVideo();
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
        width: 50px !important;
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

      /* Shorts用フローティングスタック（Shorts動画枠の右下内・ホバー時のみ表示） */
      #${SHORTS_STACK_ID} {
        position: fixed !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        gap: 10px !important;
        z-index: 2147483647 !important;
        opacity: 0 !important;
        pointer-events: none !important;
        transition: opacity 0.18s ease !important;
      }
      #${SHORTS_STACK_ID}.is-visible {
        opacity: 1 !important;
        pointer-events: auto !important;
      }

      #${SHORTS_STACK_ID} .shorts-download-repeat-row {
        display: flex !important;
        flex-direction: row !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 10px !important;
      }

      #${SHORTS_STACK_ID} .shorts-suite-btn {
        width: 46px !important;
        height: 46px !important;
        border-radius: 50% !important;
        background-color: rgba(0, 0, 0, 0.72) !important;
        border: 1px solid rgba(255, 255, 255, 0.25) !important;
        color: #fff !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5) !important;
        padding: 0 !important;
        margin: 0 !important;
        outline: none !important;
        pointer-events: auto !important;
        transition: background-color 0.2s, transform 0.1s !important;
      }
      #${SHORTS_STACK_ID} .shorts-suite-btn:hover {
        background-color: rgba(0, 0, 0, 0.92) !important;
        transform: scale(1.05) !important;
      }
      #${SHORTS_STACK_ID} .shorts-suite-btn svg {
        pointer-events: none !important;
      }

      #${SHORTS_STACK_ID} .shorts-quality-text {
        color: #fff !important;
        font-size: 12px !important;
        font-weight: bold !important;
        text-shadow: 0 1px 3px rgba(0,0,0,0.9) !important;
        user-select: none !important;
        background: rgba(0, 0, 0, 0.55) !important;
        padding: 2px 6px !important;
        border-radius: 4px !important;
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
    // -----------------------------
    function createSuiteControls() {
        const wrapper = document.createElement("span");
        wrapper.id = WRAPPER_ID;

        const qualityText = document.createElement("span");
        qualityText.id = QUALITY_TEXT_ID;
        qualityText.textContent = "---";
        wrapper.appendChild(qualityText);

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
            const videoUrl = window.location.href.split("&")[0];
            const path = dlBtn.querySelector("#suite-dl-path");

            chrome.runtime.sendMessage({ action: "quickDownload", url: videoUrl }, (res) => {
                path.setAttribute("stroke", (res && res.success) ? "#28a745" : "#dc3545");
                setTimeout(() => path.setAttribute("stroke", "#fff"), 2000);
            });
        });
        wrapper.appendChild(dlBtn);

        // リピート再生ボタン（ダウンロードアイコンの右隣）
        const repeatBtn = document.createElement("button");
        repeatBtn.id = "youtube-video-repeat-button";
        repeatBtn.className = "suite-control-btn ytp-button";
        repeatBtn.title = "リピート再生: OFF";
        repeatBtn.setAttribute("aria-pressed", "false");
        repeatBtn.innerHTML = `
          <svg style="width: 23px; height: 23px;" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/>
            <path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>
          </svg>`;
        repeatBtn.addEventListener("click", (e) => {
            e.preventDefault(); e.stopPropagation();
            const video = currentVideo();
            if (!video) return;
            video.loop = !video.loop;
            const enabled = video.loop;
            repeatBtn.title = `リピート再生: ${enabled ? "ON" : "OFF"}`;
            repeatBtn.setAttribute("aria-pressed", String(enabled));
            const svg = repeatBtn.querySelector("svg");
            if (svg) svg.setAttribute("stroke", enabled ? "#3ea6ff" : "#fff");
        });
        wrapper.appendChild(repeatBtn);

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
    // Shorts への配置（Shorts動画枠の右下内＋ホバー表示）
    // -----------------------------
    function resolveShortsUrl() {
        const activeReel = getActiveReel();
        if (activeReel) {
            const reelLink = activeReel.querySelector('a[href*="/shorts/"]');
            if (reelLink && reelLink.href) {
                return reelLink.href.split("?")[0].split("&")[0];
            }
        }
        return window.location.href.split("?")[0].split("&")[0];
    }

    function createShortsStack() {
        const stack = document.createElement("div");
        stack.id = SHORTS_STACK_ID;

        const qText = document.createElement("span");
        qText.className = "shorts-quality-text";
        qText.textContent = "---";
        stack.appendChild(qText);

        const capBtn = document.createElement("button");
        capBtn.className = "shorts-suite-btn";
        capBtn.type = "button";
        capBtn.title = "JPG画像をキャプチャ";
        capBtn.innerHTML = `
      <svg style="width: 22px; height: 22px;" viewBox="0 0 24 24" fill="#fff">
        <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Zm0 6.1a2.3 2.3 0 1 1 0-4.6 2.3 2.3 0 0 1 0 4.6Z"/>
        <path d="M9 3.5 7.6 5.4H5.5A2.5 2.5 0 0 0 3 7.9v10.6A2.5 2.5 0 0 0 5.5 21h13a2.5 2.5 0 0 0 2.5-2.5V7.9a2.5 2.5 0 0 0-2.5-2.5h-2.1L15 3.5H9Zm.8 1.5h4.4l1.4 1.9h2.9c.6 0 1 .4 1 1v10.6c0 .6-.4 1-1 1h-13c-.6 0-1-.4-1-1V7.9c0-.6.4-1 1-1h2.9L9.8 5Z"/>
      </svg>
    `;
        capBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            captureImage(currentVideo());
        }, true);
        stack.appendChild(capBtn);

        const dlBtn = document.createElement("button");
        dlBtn.className = "shorts-suite-btn";
        dlBtn.type = "button";
        dlBtn.title = "ショートをダウンロード";
        dlBtn.innerHTML = `
      <svg style="width: 24px; height: 24px;" viewBox="0 0 36 36">
        <path class="shorts-dl-path" fill="none" d="M18,7 L18,21 M12,15 L18,21 L24,15 M10,25 L26,25"
              stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
        dlBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();

            const targetUrl = resolveShortsUrl();
            const path = dlBtn.querySelector(".shorts-dl-path");
            chrome.runtime.sendMessage({ action: "quickDownload", url: targetUrl }, (res) => {
                if (path) {
                    path.setAttribute("stroke", (res && res.success) ? "#28a745" : "#dc3545");
                    setTimeout(() => path.setAttribute("stroke", "#fff"), 2000);
                }
            });
        }, true);
        // ダウンロードとリピートを横並びに配置
        const downloadRepeatRow = document.createElement("div");
        downloadRepeatRow.className = "shorts-download-repeat-row";
        downloadRepeatRow.appendChild(dlBtn);

        const repeatBtn = document.createElement("button");
        repeatBtn.className = "shorts-suite-btn shorts-repeat-btn";
        repeatBtn.type = "button";
        repeatBtn.title = "リピート再生: OFF";
        repeatBtn.setAttribute("aria-pressed", "false");
        repeatBtn.innerHTML = `
          <svg style="width: 23px; height: 23px;" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/>
            <path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>
          </svg>`;
        repeatBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const video = currentVideo();
            if (!video) return;
            video.loop = !video.loop;
            const enabled = video.loop;
            repeatBtn.title = `リピート再生: ${enabled ? "ON" : "OFF"}`;
            repeatBtn.setAttribute("aria-pressed", String(enabled));
            const svg = repeatBtn.querySelector("svg");
            if (svg) svg.setAttribute("stroke", enabled ? "#3ea6ff" : "#fff");
        }, true);
        downloadRepeatRow.appendChild(repeatBtn);
        stack.appendChild(downloadRepeatRow);

        return stack;
    }

    function updateShortsStackPositionAndVisibility(stack) {
        if (!stack || !isShortsPage()) return;
        const rect = getShortsVideoRect();
        if (!rect) {
            stack.classList.remove("is-visible");
            return;
        }

        const rightPx = Math.max(16, Math.round(window.innerWidth - rect.right + 16));
        const bottomPx = Math.max(20, Math.round(window.innerHeight - rect.bottom + 20));
        stack.style.setProperty("right", `${rightPx}px`, "important");
        stack.style.setProperty("bottom", `${bottomPx}px`, "important");

        if (isHoveringShortsFrame) {
            stack.classList.add("is-visible");
        } else {
            stack.classList.remove("is-visible");
        }
    }

    function initShortsHoverTracker() {
        if (window._shortsHoverTracked) return;
        window._shortsHoverTracked = true;

        document.addEventListener("mousemove", (e) => {
            if (!isShortsPage()) {
                isHoveringShortsFrame = false;
                return;
            }
            const rect = getShortsVideoRect();
            if (!rect) {
                isHoveringShortsFrame = false;
                return;
            }
            isHoveringShortsFrame = (
                e.clientX >= rect.left &&
                e.clientX <= rect.right &&
                e.clientY >= rect.top &&
                e.clientY <= rect.bottom
            );
            const stack = document.getElementById(SHORTS_STACK_ID);
            if (stack) updateShortsStackPositionAndVisibility(stack);
        }, { passive: true });

        window.addEventListener("resize", () => {
            const stack = document.getElementById(SHORTS_STACK_ID);
            if (stack) updateShortsStackPositionAndVisibility(stack);
        }, { passive: true });

        window.addEventListener("scroll", () => {
            const stack = document.getElementById(SHORTS_STACK_ID);
            if (stack) updateShortsStackPositionAndVisibility(stack);
        }, { passive: true });
    }

    function placeShortsControls() {
        const wrapper = document.getElementById(WRAPPER_ID);
        if (wrapper) wrapper.remove();

        initShortsHoverTracker();

        document.querySelectorAll(`#${SHORTS_STACK_ID}`).forEach((el) => {
            if (el.parentElement !== document.body) el.remove();
        });

        let stack = document.getElementById(SHORTS_STACK_ID);
        if (!stack) {
            stack = createShortsStack();
            document.body.appendChild(stack);
        } else if (!stack.isConnected) {
            document.body.appendChild(stack);
        }

        updateShortsStackPositionAndVisibility(stack);

        if (!window._shortsQualityInterval) {
            window._shortsQualityInterval = setInterval(() => {
                if (!isShortsPage() || document.hidden) return;
                const currentStack = document.getElementById(SHORTS_STACK_ID);
                if (!currentStack) return;
                updateShortsStackPositionAndVisibility(currentStack);
                const qText = currentStack.querySelector(".shorts-quality-text");
                const video = currentVideo();
                if (qText) {
                    qText.textContent = (video && video.videoHeight) ? `${video.videoHeight}P` : "---";
                }
            }, 300);
        }

        return true;
    }

    function ensureButtons() {
        installStyle();
        if (isShortsPage()) {
            placeShortsControls();
        } else if (isWatchPage()) {
            isHoveringShortsFrame = false;
            placeWatchControls();
        } else {
            isHoveringShortsFrame = false;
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
            const player = document.querySelector("#movie_player") || document.querySelector("#shorts-player") || getActiveReel();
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
            const player = document.querySelector("#movie_player") || document.querySelector("#shorts-player") || getActiveReel();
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