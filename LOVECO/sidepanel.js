const STATIONS_DB = {
    "全国・NHK・短波": [
        { id: "JOAK", name: "NHKラジオ第1（東京）" }, { id: "JOAK-FM", name: "NHK-FM（東京）" },
        { id: "JOBK", name: "NHKラジオ第1（大阪）" }, { id: "JOBK-FM", name: "NHK-FM（大阪）" },
        { id: "JOCK", name: "NHKラジオ第1（名古屋）" }, { id: "JOCK-FM", name: "NHK-FM（名古屋）" },
        { id: "JOHK", name: "NHKラジオ第1（仙台）" }, { id: "JOHK-FM", name: "NHK-FM（仙台）" },
        { id: "JOFK", name: "NHKラジオ第1（広島）" }, { id: "JOFK-FM", name: "NHK-FM（広島）" },
        { id: "JOLK", name: "NHKラジオ第1（福岡）" }, { id: "JOLK-FM", name: "NHK-FM（福岡）" },
        { id: "JOIK", name: "NHKラジオ第1（札幌）" }, { id: "JOIK-FM", name: "NHK-FM（札幌）" },
        { id: "RN1", name: "ラジオNIKKEI第1" }, { id: "RN2", name: "ラジオNIKKEI第2" },
        { id: "HOUSOU-DAIGAKU", name: "放送大学" }
    ],
    "北海道": [
        { id: "HBC", name: "HBCラジオ" },
        { id: "STV", name: "STVラジオ" },
        { id: "AIR-G", name: "AIR-G' (FM北海道)" },
        { id: "NORTHWAVE", name: "FM NORTH WAVE" }
    ],
    "青森県": [
        { id: "RAB", name: "RAB青森放送" },
        { id: "AFB", name: "エフエム青森" }
    ],
    "岩手県": [
        { id: "IBC", name: "IBC岩手放送" },
        { id: "FMI", name: "エフエム岩手" }
    ],
    "宮城県": [
        { id: "TBC", name: "TBCラジオ" },
        { id: "DATEFM", name: "Date fm エフエム仙台" }
    ],
    "秋田県": [
        { id: "ABS", name: "ABS秋田放送" },
        { id: "AFM", name: "エフエム秋田" }
    ],
    "山形県": [
        { id: "YBC", name: "YBC山形放送" },
        { id: "RFM", name: "エフエム山形" }
    ],
    "福島県": [
        { id: "RFC", name: "ラジオ福島" },
        { id: "FMF", name: "ふくしまFM" }
    ],
    "茨城県": [
        { id: "LUCKYFM", name: "LuckyFM 茨城放送" }
    ],
    "栃木県": [
        { id: "CRT", name: "CRT栃木放送" },
        { id: "RADIOBERRY", name: "RADIO BERRY" }
    ],
    "群馬県": [
        { id: "FMGUNMA", name: "FM GUNMA" }
    ],
    "埼玉県": [
        { id: "NACK5", name: "FM NACK5" }
    ],
    "千葉県": [
        { id: "BAYFM78", name: "bayfm78" }
    ],
    "東京都": [
        { id: "TBS", name: "TBSラジオ" },
        { id: "QRR", name: "文化放送" },
        { id: "LFR", name: "ニッポン放送" },
        { id: "FMT", name: "TOKYO FM" },
        { id: "FMJ", name: "J-WAVE" },
        { id: "INT", name: "interfm" }
    ],
    "神奈川県": [
        { id: "YFM", name: "FMヨコハマ" },
        { id: "JORF", name: "ラジオ日本" }
    ],
    "新潟県": [
        { id: "BSN", name: "BSNラジオ" },
        { id: "FM-NIIGATA", name: "FM-NIIGATA" }
    ],
    "富山県": [
        { id: "KNB", name: "KNBラジオ" },
        { id: "FM-TOYAMA", name: "FMとやま" }
    ],
    "石川県": [
        { id: "MRO", name: "MROラジオ" },
        { id: "HELLOFIVE", name: "エフエム石川" }
    ],
    "福井県": [
        { id: "FBC", name: "FBCラジオ" },
        { id: "FM-FUKUI", name: "FM福井" }
    ],
    "山梨県": [
        { id: "YBS", name: "YBSラジオ" },
        { id: "FM-FUJI", name: "FM FUJI" }
    ],
    "長野県": [
        { id: "SBC", name: "SBCラジオ" },
        { id: "FM-NAGANO", name: "FM長野" }
    ],
    "岐阜県": [
        { id: "GBS", name: "ぎふチャン" },
        { id: "GIFU-FM", name: "FM GIFU" }
    ],
    "静岡県": [
        { id: "SBS", name: "SBSラジオ" },
        { id: "K-MIX", name: "K-MIX SHIZUOKA" }
    ],
    "愛知県": [
        { id: "CBC", name: "CBCラジオ" },
        { id: "SF", name: "東海ラジオ" },
        { id: "ZIP-FM", name: "ZIP-FM" },
        { id: "FMA", name: "FM AICHI" }
    ],
    "三重県": [
        { id: "MIE-FM", name: "レディオキューブ FM三重" }
    ],
    "滋賀県": [
        { id: "E-RADIO", name: "e-radio FM滋賀" }
    ],
    "京都府": [
        { id: "KBS", name: "KBS京都" },
        { id: "ALPHA-STATION", name: "α-STATION FM京都" }
    ],
    "大阪府": [
        { id: "MBS", name: "MBSラジオ" },
        { id: "ABC", name: "ABCラジオ" },
        { id: "OBC", name: "ラジオ大阪" },
        { id: "802", name: "FM802" },
        { id: "FMO", name: "FM大阪" },
        { id: "CCL", name: "FM COCOLO" }
    ],
    "兵庫県": [
        { id: "CRK", name: "ラジオ関西" },
        { id: "KISSFMKOBE", name: "Kiss FM KOBE" }
    ],
    "和歌山県": [
        { id: "WBS", name: "wbs和歌山放送" }
    ],
    "鳥取県・島根県": [
        { id: "BSS", name: "BSSラジオ" },
        { id: "V-AIR", name: "エフエム山陰" }
    ],
    "岡山県": [
        { id: "RSK", name: "RSKラジオ" },
        { id: "FM-OKAYAMA", name: "FM岡山" }
    ],
    "広島県": [
        { id: "RCC", name: "RCCラジオ" },
        { id: "HFM", name: "広島FM" }
    ],
    "山口県": [
        { id: "KRY", name: "KRY山口放送" },
        { id: "FMY", name: "エフエム山口" }
    ],
    "徳島県": [
        { id: "JRT", name: "JRT四国放送" },
        { id: "FM-TOKUSHIMA", name: "FM徳島" }
    ],
    "香川県": [
        { id: "RNC", name: "RNC西日本放送" },
        { id: "FM-KAGAWA", name: "FM香川" }
    ],
    "愛媛県": [
        { id: "RNB", name: "南海放送" },
        { id: "JOEU-FM", name: "FM愛媛" }
    ],
    "高知県": [
        { id: "RKC", name: "RKC高知放送" },
        { id: "HI-SIX", name: "エフエム高知" }
    ],
    "福岡県": [
        { id: "RKB", name: "RKBラジオ" },
        { id: "KBC", name: "KBCラジオ" },
        { id: "CROSSFM", name: "CROSS FM" },
        { id: "FMF", name: "FM FUKUOKA" },
        { id: "LOVEFM", name: "LOVE FM" }
    ],
    "佐賀県": [
        { id: "NBC", name: "NBCラジオ佐賀" },
        { id: "FMS", name: "エフエム佐賀" }
    ],
    "長崎県": [
        { id: "NBC", name: "NBCラジオ" },
        { id: "FMN", name: "FM長崎" }
    ],
    "熊本県": [
        { id: "RKK", name: "RKKラジオ" },
        { id: "FMK", name: "FMK エフエム熊本" }
    ],
    "大分県": [
        { id: "OBS", name: "OBSラジオ" },
        { id: "FM_OITA", name: "FM大分" }
    ],
    "宮崎県": [
        { id: "MRT", name: "MRT宮崎放送" },
        { id: "JOYFM", name: "JOY FM" }
    ],
    "鹿児島県": [
        { id: "MBC", name: "MBCラジオ" },
        { id: "MYUFM", name: "μFM エフエム鹿児島" }
    ],
    "沖縄県": [
        { id: "RBC", name: "RBCiラジオ" },
        { id: "ROK", name: "ラジオ沖縄" },
        { id: "FM_OKINAWA", name: "FM沖縄" }
    ]
};

const DEFAULT_STATIONS = [
    { id: "TBS", name: "TBSラジオ" },
    { id: "QRR", name: "文化放送" },
    { id: "LFR", name: "ニッポン放送" }
];

let myStations = [];
let draggedIndex = null;

const mainView = document.getElementById('main-view');
const settingsView = document.getElementById('settings-view');
const launcherList = document.getElementById('launcher-list');
const prefSelect = document.getElementById('pref-select');
const addStationList = document.getElementById('add-station-list');

function loadStations() {
    chrome.storage.local.get(['myStations'], (result) => {
        myStations = result.myStations || DEFAULT_STATIONS;
        renderLauncher();
    });
}

function saveStations() {
    chrome.storage.local.set({ myStations: myStations }, () => {
        renderLauncher();
    });
}

function renderLauncher() {
    launcherList.innerHTML = '';
    myStations.forEach((station, index) => {
        const li = document.createElement('li');
        li.className = 'station-item';
        li.draggable = true;
        li.dataset.index = index;

        li.innerHTML = `
      <span class="drag-handle">⋮⋮</span>
      <button class="play-btn">${station.name}</button>
      <button class="delete-btn">×</button>
    `;

        li.querySelector('.play-btn').addEventListener('click', () => {
            const targetUrl = `https://radiko.jp/#!/live/${station.id}`;
            chrome.tabs.query({ url: "*://radiko.jp/*" }, (tabs) => {
                if (tabs.length > 0) {
                    chrome.tabs.update(tabs[0].id, { url: targetUrl, active: true });
                    chrome.windows.update(tabs[0].windowId, { focused: true });
                } else {
                    chrome.tabs.create({ url: targetUrl, active: true });
                }
            });
        });

        li.querySelector('.delete-btn').addEventListener('click', () => {
            myStations.splice(index, 1);
            saveStations();
        });

        li.addEventListener('dragstart', (e) => { draggedIndex = index; });
        li.addEventListener('dragover', (e) => e.preventDefault());
        li.addEventListener('drop', (e) => {
            e.preventDefault();
            if (draggedIndex !== null && draggedIndex !== index) {
                const movedItem = myStations.splice(draggedIndex, 1)[0];
                myStations.splice(index, 0, movedItem);
                saveStations();
            }
        });

        launcherList.appendChild(li);
    });
}

function initSettingsView() {
    prefSelect.innerHTML = '<option value="">-- 都道府県を選択 --</option>';
    Object.keys(STATIONS_DB).forEach(region => {
        const opt = document.createElement('option');
        opt.value = region;
        opt.textContent = region;
        prefSelect.appendChild(opt);
    });
}

prefSelect.addEventListener('change', (e) => {
    const region = e.target.value;
    addStationList.innerHTML = '';
    if (!region) return;

    STATIONS_DB[region].forEach(station => {
        const li = document.createElement('li');
        li.className = 'add-item';
        const isAdded = myStations.some(s => s.id === station.id);

        li.innerHTML = `
      <span>${station.name}</span>
      <button class="add-btn">${isAdded ? '追加済' : '＋ 追加'}</button>
    `;

        const addBtn = li.querySelector('.add-btn');
        if (isAdded) addBtn.disabled = true;

        addBtn.addEventListener('click', () => {
            myStations.push(station);
            saveStations();
            addBtn.textContent = '追加済';
            addBtn.disabled = true;
        });

        addStationList.appendChild(li);
    });
});

document.getElementById('open-settings').addEventListener('click', () => {
    mainView.classList.add('hidden');
    settingsView.classList.remove('hidden');
    initSettingsView();
});

document.getElementById('close-settings').addEventListener('click', () => {
    settingsView.classList.add('hidden');
    mainView.classList.remove('hidden');
});

loadStations();