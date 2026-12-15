function createContextMenu(){
  chrome.contextMenus.create({
    id: 'yvs-save-thumbnail',
    title: 'この動画を保存リストに追加',
    contexts: ['all'],
    documentUrlPatterns: ['https://www.youtube.com/*', 'https://youtube.com/*']
  }, ()=>{
    if(chrome.runtime.lastError){
      console.log('YVS menu:', chrome.runtime.lastError.message);
    } else {
      console.log('YVS context menu created');
    }
  });
}

function resetContextMenu(){
  chrome.contextMenus.removeAll(()=>{
    createContextMenu();
  });
}

chrome.runtime.onInstalled.addListener(()=>{
  chrome.storage.local.get(['videos','viewMode'], d=>{
    const upd = {};
    if(!d.videos) upd.videos = [];
    if(!d.viewMode) upd.viewMode = 'detail';
    if(Object.keys(upd).length) chrome.storage.local.set(upd);
  });
  resetContextMenu();
});

chrome.runtime.onStartup.addListener(()=>{
  resetContextMenu();
});

resetContextMenu();
setTimeout(resetContextMenu, 2000);

function extractVideoIdFromThumb(src){
  if(!src) return null;
  let m = src.match(/\/vi\/([^\/]+)/);
  if(m) return m[1];
  m = src.match(/\/vi_webp\/([^\/]+)/);
  if(m) return m[1];
  return null;
}

chrome.contextMenus.onClicked.addListener((info, tab)=>{
  if(info.menuItemId !== 'yvs-save-thumbnail') return;

  const src = info.srcUrl || '';
  const linkUrl = info.linkUrl || '';

  let videoId = extractVideoIdFromThumb(src);

  if(!videoId && linkUrl){
    let m = linkUrl.match(/[?&]v=([^&]+)/);
    if(m) videoId = m[1];
    m = linkUrl.match(/\/shorts\/([^/?]+)/);
    if(m) videoId = m[1];
  }

  if(!videoId && tab && tab.url){
    let m = tab.url.match(/[?&]v=([^&]+)/);
    if(m) videoId = m[1];
    m = tab.url.match(/\/shorts\/([^/?]+)/);
    if(m) videoId = m[1];
  }

  if(!videoId){ 
    console.warn('YVS: Could not extract video ID. src:', src, 'link:', linkUrl, 'tab:', tab?.url); 
    return; 
  }

  const isShort = (tab && tab.url && tab.url.includes('/shorts/')) || linkUrl.includes('/shorts/');
  const url = isShort ? 'https://www.youtube.com/shorts/' + videoId : 'https://www.youtube.com/watch?v=' + videoId;
  const thumbnail = 'https://img.youtube.com/vi/' + videoId + '/mqdefault.jpg';

  if(tab && tab.id){
    chrome.tabs.sendMessage(tab.id, {action:'getVideoInfo', videoId:videoId, useClickedElement:true}, (response)=>{
      if(chrome.runtime.lastError){
        saveVideoData({title:'不明', channel:'', url, thumbnail, isShort, videoId, fromContext:true}, tab);
        return;
      }
      let title = '';
      let channel = '';
      if(response && response.title && response.title !== '不明'){
        title = response.title;
        channel = response.channel || '';
      }
      saveVideoData({title:title||'不明', channel:channel||'', url, thumbnail, isShort, videoId, fromContext:true}, tab);
    });
  } else {
    saveVideoData({title:'不明', channel:'', url, thumbnail, isShort, videoId, fromContext:true}, tab);
  }
});

function saveVideoData(data, tab){
  (async()=>{
    try {
      const d = await chrome.storage.local.get('videos');
      const videos = d.videos || [];
      if(videos.some(v=>v.url===data.url)){ 
        if(tab && tab.id) chrome.tabs.sendMessage(tab.id, {action:'savedFromContext', already:true}).catch(()=>{});
        return; 
      }
      data.savedAt = new Date().toISOString();
      videos.push(data);
      await chrome.storage.local.set({videos});
      if(tab && tab.id){
        chrome.tabs.sendMessage(tab.id, {action:'savedFromContext', already:false}).catch(()=>{});
      }
    } catch(e){ console.error('YVS context save error:', e); }
  })();
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse)=>{
  if(req.action==='saveVideo'){
    (async()=>{
      try {
        const d = await chrome.storage.local.get('videos');
        const videos = d.videos || [];
        if(videos.some(v=>v.url===req.data.url)){
          sendResponse({ok:false, error:'既に保存済みです'});
          return;
        }
        req.data.savedAt = new Date().toISOString();
        videos.push(req.data);
        await chrome.storage.local.set({videos});
        sendResponse({ok:true});
      } catch(e){ sendResponse({ok:false, error:e.message}); }
    })();
    return true;
  }
  if(req.action==='ping'){ sendResponse({ok:true}); return true; }
});
