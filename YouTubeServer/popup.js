let currentView = 'detail';

function showMessage(t){document.getElementById('msg').textContent=t;setTimeout(()=>document.getElementById('msg').textContent='',2500)}

async function loadViewMode(){
  const d = await chrome.storage.local.get('viewMode');
  if(d.viewMode){ currentView = d.viewMode; updateTabUI(); }
}

function updateTabUI(){
  document.querySelectorAll('.view-tabs button').forEach(b=>b.classList.remove('active'));
  const map = {detail:'tab-detail', title:'tab-title', thumb:'tab-thumb'};
  const el = document.getElementById(map[currentView]);
  if(el) el.classList.add('active');
}

async function setView(mode){
  currentView = mode;
  await chrome.storage.local.set({viewMode: mode});
  updateTabUI();
  renderVideos();
}

async function getVideos(){ const d=await chrome.storage.local.get('videos'); return d.videos||[]; }

async function renderVideos(){
  const videos = await getVideos();
  document.getElementById('count').textContent = videos.length + ' 件';
  const list = document.getElementById('videoList');
  if(videos.length===0){ list.innerHTML='<div class="empty">まだ保存されていません</div>'; list.className=''; return; }
  if(currentView==='detail') renderDetail(videos, list);
  else if(currentView==='title') renderTitles(videos, list);
  else renderThumbs(videos, list);
}

function renderDetail(videos, list){
  list.className='';
  list.innerHTML='';
  videos.slice().reverse().forEach((v, idx)=>{
    const realIdx = videos.length-1-idx;
    const el = document.createElement('div'); el.className='video-item';
    const img = document.createElement('img');
    img.src = v.thumbnail || '';
    img.addEventListener('error', ()=>{ img.style.display='none'; });
    const info = document.createElement('div'); info.className='video-info';
    info.innerHTML = `<div class="video-title">${esc(v.title)}</div>`
      + `<div class="video-meta">${esc(v.channel||'')} &middot; ${fmt(v.savedAt)} ${v.isShort?'&middot; Short':''} ${v.fromContext?'&middot; 右クリック':''}</div>`
      + `<div class="video-actions"><a href="${v.url}" target="_blank">開く</a></div>`;
    const delBtn = document.createElement('button');
    delBtn.textContent = '削除';
    delBtn.addEventListener('click', async ()=>{ await delVideo(realIdx); });
    info.querySelector('.video-actions').appendChild(delBtn);
    el.appendChild(img);
    el.appendChild(info);
    list.appendChild(el);
  });
}

function renderTitles(videos, list){
  list.className='title-list';
  list.innerHTML='';
  videos.slice().reverse().forEach((v, idx)=>{
    const realIdx = videos.length-1-idx;
    const el = document.createElement('div'); el.className='t-item';
    el.innerHTML = `<div class="t-num">${idx+1}</div>`
      + `<div class="t-text" title="${esc(v.title)}">${esc(v.title)}</div>`
      + `<div class="t-btns"><a href="${v.url}" target="_blank">開く</a></div>`;
    const delBtn = document.createElement('button');
    delBtn.textContent = '削除';
    delBtn.addEventListener('click', async ()=>{ await delVideo(realIdx); });
    el.querySelector('.t-btns').appendChild(delBtn);
    list.appendChild(el);
  });
}

function renderThumbs(videos, list){
  list.className='thumb-grid';
  list.innerHTML='';
  videos.slice().reverse().forEach((v, idx)=>{
    const realIdx = videos.length-1-idx;
    const el = document.createElement('div'); el.className='thumb-card';
    const img = document.createElement('img');
    img.src = v.thumbnail || '';
    img.addEventListener('error', ()=>{ img.style.display='none'; });
    const overlay = document.createElement('div');
    overlay.className = 'thumb-overlay';
    overlay.textContent = v.title;
    const delBtn = document.createElement('button');
    delBtn.className = 'thumb-del';
    delBtn.title = '削除';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', async (e)=>{ e.stopPropagation(); await delVideo(realIdx); });
    el.addEventListener('click', ()=>{ window.open(v.url,'_blank'); });
    el.appendChild(img);
    el.appendChild(overlay);
    el.appendChild(delBtn);
    list.appendChild(el);
  });
}

async function delVideo(i){
  const videos = await getVideos();
  videos.splice(i,1);
  await chrome.storage.local.set({videos});
  renderVideos();
}

function esc(t){ const d=document.createElement('div'); d.textContent=t; return d.innerHTML; }
function fmt(iso){ if(!iso)return''; const d=new Date(iso); return (d.getMonth()+1)+'/'+d.getDate(); }

document.getElementById('tab-detail').addEventListener('click', ()=>setView('detail'));
document.getElementById('tab-title').addEventListener('click', ()=>setView('title'));
document.getElementById('tab-thumb').addEventListener('click', ()=>setView('thumb'));

document.getElementById('saveBtn').addEventListener('click', async ()=>{
  try{
    const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
    if(!tab||!tab.url||(!tab.url.includes('youtube.com/watch')&&!tab.url.includes('youtube.com/shorts'))){
      showMessage('YouTubeの動画またはShortsページを開いてください'); return;
    }
    const results = await chrome.scripting.executeScript({target:{tabId:tab.id}, func:getVideoInfoFromPage});
    const info = results[0].result;
    if(!info||!info.title){ showMessage('動画情報を取得できませんでした'); return; }
    await addVideo(info);
  }catch(e){ showMessage('エラ: '+e.message); }
});

document.getElementById('clearBtn').addEventListener('click', async ()=>{
  if(!confirm('全て削除しますか？')) return;
  await chrome.storage.local.set({videos:[]});
  renderVideos(); showMessage('削除しました');
});

document.getElementById('exportBtn').addEventListener('click', async ()=>{
  const videos = await getVideos();
  if(!videos.length){ showMessage('データがありません'); return; }
  const text = videos.map(v=>`- ${v.title}${v.isShort?' (Shorts)':''}${v.fromContext?' (右クリック保存)':''}\n  ${v.url}\n  チャンネル: ${v.channel||'-'}\n  保存日: ${fmt(v.savedAt)}`).join('\n\n');
  const blob = new Blob([text], {type:'text/plain'});
  const url = URL.createObjectURL(blob);
  await chrome.downloads.download({url, filename:'youtube-saved-videos.txt', saveAs:true});
});

async function addVideo(info){
  const videos = await getVideos();
  if(videos.some(v=>v.url===info.url)){ showMessage('既に保存済みです'); return; }
  info.savedAt = new Date().toISOString();
  videos.push(info);
  await chrome.storage.local.set({videos});
  showMessage('保存しました！'); renderVideos();
}

function getVideoInfoFromPage(){
  const url = location.href.split('&')[0];
  const isShort = url.includes('/shorts/');
  let videoId = '';
  if(isShort){
    const m = url.match(/\/shorts\/([^/?]+)/);
    if(m) videoId = m[1];
  } else {
    videoId = new URLSearchParams(location.search).get('v') || '';
  }

  let title = '';
  let channel = '';

  if(isShort){
    const shortsTitleSelectors = [
      'h2.title.style-scope.ytd-reel-player-header-renderer',
      'ytd-reel-player-header-renderer h2',
      'ytd-reel-player-header-renderer #title',
      'ytd-reel-player-overlay-renderer #title',
      'ytd-reel-player-header-renderer yt-formatted-string#title',
      'div#overlay h2',
      'div#overlay #title',
      'ytd-reel-player-overlay-renderer h2',
      'ytd-reel-player-overlay-renderer yt-formatted-string',
      'ytd-reel-player-header-renderer .title',
      'ytd-reel-player-overlay-renderer .title',
      '#shorts-container h2',
      '#shorts-container #title',
      '#shorts-container .title',
      'ytd-reel-video-renderer h2',
      'ytd-reel-video-renderer #title',
      'ytd-reel-video-renderer .title',
      '[is="ytd-reel-player-header-renderer"] h2',
      '[is="ytd-reel-player-header-renderer"] #title',
      'ytd-reel-player-header-renderer span#title',
      'ytd-reel-player-header-renderer yt-formatted-string'
    ];
    for(const sel of shortsTitleSelectors){
      const el = document.querySelector(sel);
      if(el && el.textContent && el.textContent.trim()){
        const t = el.textContent.trim();
        if(t.length > 0 && t !== 'Shorts'){ title = t; break; }
      }
    }
    if(!title){
      const header = document.querySelector('ytd-reel-player-header-renderer');
      if(header){
        const texts = [];
        const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT, null, false);
        let node;
        while(node = walker.nextNode()){
          const t = node.textContent.trim();
          if(t.length > 2 && t.length < 200 && !t.includes('views') && !t.includes('回視聴')){
            texts.push(t);
          }
        }
        if(texts.length > 0) title = texts[0];
      }
    }
    const shortsChannelSelectors = [
      'ytd-reel-player-header-renderer a[href^="/@"]',
      'ytd-reel-player-header-renderer ytd-channel-name a',
      'ytd-reel-player-overlay-renderer a[href^="/@"]',
      'div#overlay a[href^="/@"]',
      'ytd-reel-player-header-renderer a[href*="/channel/"]',
      'ytd-reel-player-overlay-renderer a[href*="/channel/"]'
    ];
    for(const sel of shortsChannelSelectors){
      const el = document.querySelector(sel);
      if(el && el.textContent && el.textContent.trim()){
        const c = el.textContent.trim();
        if(c.length > 0){ channel = c; break; }
      }
    }
  }

  if(!title){
    title = document.querySelector('h1.title.style-scope.ytd-video-primary-info-renderer')?.textContent?.trim()
      || document.querySelector('h1.watch-title')?.textContent?.trim()
      || document.querySelector('h1')?.textContent?.trim()
      || '不明';
  }
  if(!channel){
    channel = document.querySelector('ytd-channel-name a')?.textContent?.trim()
      || document.querySelector('#upload-info ytd-channel-name a')?.textContent?.trim()
      || document.querySelector('.ytd-channel-name a')?.textContent?.trim()
      || '';
  }

  const thumbnail = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '';
  return {title, channel, url, thumbnail, isShort, videoId};
}

loadViewMode().then(renderVideos);
