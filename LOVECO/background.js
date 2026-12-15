// サイドパネルで使用するHTMLを設定
chrome.sidePanel.setOptions({ path: 'sidepanel.html', enabled: true });

// ツールバーの拡張ボタンが押された時の処理
chrome.action.onClicked.addListener((tab) => {
    const isRadiko = tab.url && tab.url.includes("radiko.jp");

    if (isRadiko) {
        // 【Radikoページが開いている時】
        // ➡ そのウィンドウのサイドパネルに拡張（リモコン）を表示！(エラー0%)
        chrome.sidePanel.open({ windowId: tab.windowId }).catch((err) => {
            console.error("SidePanel open error:", err);
        });
    } else {
        // 【Radikoページが開いていない時】
        // ➡ 新規ウィンドウでRadiko生放送ページを開く！
        chrome.windows.create({
            url: "https://radiko.jp/#!/live/TBS",
            focused: true,
            width: 1150,
            height: 700
        });
    }
});