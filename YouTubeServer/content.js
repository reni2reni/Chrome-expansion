/* YouTube Video Saver - Content Script */
(function(){
'use strict';

// ===== 右クリックされた要素を記憶 =====
let lastRightClickedElement = null;
document.addEventListener('contextmenu', function(e){
  lastRightClickedElement = e.target;
}, true);

const STAR = `<svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`;

function q(s){ return document.querySelector(s); }

// ===== 再生時間っぽい文字列かチェック =====
function isDurationLike(text){
  if(!text) return true;
  const t = text.trim();
  // "3:45" "12:34" "1:23:45" などの時間形式
  if(/^\d{1,2}:\d{2}$/.test(t)) return true;
  if(/^\d{1,2}:\d{2}:\d{2}$/.test(t)) return true;
  // "10分前" "2時間前" "1日前" "1週間前" "1か月前" "1年前" "ストリーミング中"
  if(/(分前|時間前|日前|週間前|か月前|年前|ストリーミング中|視聴回数|回視聴|watching|streaming)/.test(t)) return true;
  // 数字だけ（再生回数）
  if(/^\d+[,.]?\d*[KMB]?$/.test(t)) return true;
  // "Shorts" だけ
  if(t === 'Shorts') return true;
  return false;
}

// ===== 要素から動画カード（rendererを探す =====
function findVideoCard(el){
  let current = el;
  for(let i=0; i<12 && current; i++){
    if(current.matches && current.matches(
      'ytd-rich-item-renderer,'+
      'ytd-video-renderer,'+
      'ytd-compact-video-renderer,'+
      'ytd-grid-video-renderer,'+
      'ytd-reel-video-renderer,'+
      'ytd-playlist-video-renderer'
    )){
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

// ===== Shorts専用タイトル取得 =====
function getShortsTitle(){
  const selectors = [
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
  for(const sel of selectors){
    const el = document.querySelector(sel);
    if(el && el.textContent){
      const t = el.textContent.trim();
      if(t.length > 2 && !isDurationLike(t)){ return t; }
    }
  }
  const header = document.querySelector('ytd-reel-player-header-renderer');
  if(header){
    const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while(node = walker.nextNode()){
      const t = node.textContent.trim();
      if(t.length > 2 && t.length < 200 && !isDurationLike(t)){ return t; }
    }
  }
  return '';
}

function getShortsChannel(){
  const selectors = [
    'ytd-reel-player-header-renderer a[href^="/@"]',
    'ytd-reel-player-header-renderer ytd-channel-name a',
    'ytd-reel-player-overlay-renderer a[href^="/@"]',
    'div#overlay a[href^="/@"]',
    'ytd-reel-player-header-renderer a[href*="/channel/"]',
    'ytd-reel-player-overlay-renderer a[href*="/channel/"]'
  ];
  for(const sel of selectors){
    const el = document.querySelector(sel);
    if(el && el.textContent){
      const c = el.textContent.trim();
      if(c.length > 0){ return c; }
    }
  }
  return '';
}

function info(){
  const url = location.href.split('&')[0];
  const isShort = url.includes('/shorts/');
  let vid = '';
  if(isShort){ const m=url.match(/\/shorts\/([^/?]+)/); if(m)vid=m[1]; }
  else { vid = new URLSearchParams(location.search).get('v')||''; }

  let title = '';
  let channel = '';

  if(isShort){
    title = getShortsTitle();
    channel = getShortsChannel();
  }

  if(!title){
    title = document.querySelector('h1.title.style-scope.ytd-video-primary-info-renderer')?.textContent?.trim()
      || document.querySelector('h1')?.textContent?.trim() || '不明';
  }
  if(!channel){
    channel = document.querySelector('ytd-channel-name a')?.textContent?.trim()
      || document.querySelector('#upload-info ytd-channel-name a')?.textContent?.trim() || '';
  }

  const thumbnail = vid ? 'https://img.youtube.com/vi/'+vid+'/mqdefault.jpg' : '';
  return {title, channel, url, thumbnail, isShort, videoId:vid};
}

async function save(){
  const d = info();
  if(!d.videoId){ toast('動画情報を取得できません'); return; }
  try{
    const r = await chrome.runtime.sendMessage({action:'saveVideo', data:d});
    if(r && r.ok){ toast('保存しました'); mark(true); }
    else if(r && r.error && r.error.includes('既に')){ toast('既に保存済みです'); mark(true); }
    else { toast('保存しました！'); mark(true); }
  }catch(e){ toast('保存エラー'); }
}

function toast(msg){
  let t = document.getElementById('yvs-toast');
  if(!t){ t=document.createElement('div'); t.id='yvs-toast'; t.className='yvs-toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 2200);
}

function btn(){
  const b = document.createElement('button');
  b.className = 'yvs-save-btn'; b.title = '保存リストに追加';
  b.innerHTML = STAR;
  b.addEventListener('click', function(e){ e.stopPropagation(); e.preventDefault(); save(); });
  return b;
}

async function saved(){
  const d = info(); if(!d.url) return false;
  try{ const x=await chrome.storage.local.get('videos'); return (x.videos||[]).some(v=>v.url===d.url); }
  catch(e){ return false; }
}

function mark(on){
  document.querySelectorAll('.yvs-save-btn').forEach(b=> b.classList.toggle('saved', on) );
}

function add(parent, child){
  if(!parent) return false;
  try{ parent.appendChild(child); return true; }
  catch(e){ return false; }
}

function injectNormal(){
  if(document.querySelector('.yvs-save-btn')) return;
  const rc = q('.ytp-right-controls');
  if(!rc) return;
  if(add(rc, btn())) saved().then(s=> mark(s));
}

function injectShorts(){
  if(document.querySelector('.yvs-save-btn')) return;
  const a = q('ytd-reel-video-renderer #actions, ytd-menu-renderer#actions');
  if(!a) return;
  const b = btn(); b.style.marginTop='6px';
  if(add(a, b)) saved().then(s=> mark(s));
}

function run(){
  const url = location.href;
  if(url.includes('/shorts/')) injectShorts();
  else if(url.includes('/watch')) injectNormal();
}

let last = location.href;
setInterval(function(){ if(location.href!==last){ last=location.href; run(); } }, 1000);

const obs = new MutationObserver(function(){ run(); });
if(document.body) obs.observe(document.body, {childList:true, subtree:true});

setTimeout(run, 2000);
setTimeout(run, 4000);

// ============================================================
// 右クリック保存用: タイトル・チャンネル名取得（超強化版）
// ============================================================
function findVideoInfoById(videoId, useClickedElement){
  let title = '';
  let channel = '';

  const isShortPage = location.href.includes('/shorts/');

  if(isShortPage){
    title = getShortsTitle();
    channel = getShortsChannel();
    if(title && title !== '不明') return {title, channel};
  }

  // ===== 方法A: 右クリクされた要素から動画カードを特定（最も確実） =====
  if(useClickedElement && lastRightClickedElement){
    const card = findVideoCard(lastRightClickedElement);
    if(card){
      // カード内のタイトルセレクタ（優先順位順）
      const titleSelectors = [
        'a#video-title-link',
        'a#video-title',
        '#video-title',
        'h3 a',
        'a[title]',
        'yt-formatted-string#video-title'
      ];
      for(const sel of titleSelectors){
        const el = card.querySelector(sel);
        if(el){
          const t = el.getAttribute('title')?.trim()
               || el.getAttribute('aria-label')?.trim()
               || el.textContent?.trim()
               || '';
          if(t && t.length > 2 && !isDurationLike(t)){ title = t; break; }
        }
      }
      // カード内のチャンネル名
      const channelSelectors = [
        'ytd-channel-name a',
        'a.yt-formatted-string[href^="/@"]',
        '#channel-name a',
        'a[href^="/@"]'
      ];
      for(const sel of channelSelectors){
        const el = card.querySelector(sel);
        if(el){
          const c = el.textContent?.trim() || '';
          if(c && c.length > 0 && c.length < 100 && c !== title){ channel = c; break; }
        }
      }
      if(title) return {title, channel};
    }
  }

  // ===== 方法B: ページ全体からvideoIdを含むリンクを探す =====
  if(!title){
    const allLinks = document.querySelectorAll('a');
    for(const a of allLinks){
      const href = a.getAttribute('href') || '';
      if(href.includes(videoId)){
        const t = a.getAttribute('title')?.trim()
             || a.getAttribute('aria-label')?.trim()
             || a.textContent?.trim()
             || '';
        if(t && t.length > 2 && !isDurationLike(t)){ title = t; break; }
      }
    }
  }

  // ===== 方法C: renderer単位で探す =====
  if(!title){
    const renderers = document.querySelectorAll(
      'ytd-video-renderer, ytd-compact-video-renderer, ytd-rich-item-renderer, ytd-grid-video-renderer'
    );
    for(const renderer of renderers){
      const link = renderer.querySelector('a[href*="'+videoId+'"]');
      if(link){
        const titleEl = renderer.querySelector('a#video-title-link, a#video-title, #video-title, h3 a');
        if(titleEl){
          const t = titleEl.getAttribute('title')?.trim()
               || titleEl.textContent?.trim()
               || '';
          if(t && !isDurationLike(t)){ title = t; }
        }
        const channelEl = renderer.querySelector('ytd-channel-name a, a.yt-formatted-string[href^="/@"]');
        if(channelEl){ channel = channelEl.textContent?.trim() || ''; }
        if(title) break;
      }
    }
  }

  // ===== 方法D: aria-label "タイトル by チャンネル" 形式 =====
  if(!title){
    const allLinks = document.querySelectorAll('a');
    for(const a of allLinks){
      const href = a.getAttribute('href') || '';
      if(href.includes(videoId)){
        const label = a.getAttribute('aria-label') || '';
        if(label.includes(' by ')){
          const parts = label.split(' by ');
          if(parts.length >= 2){
            const t = parts[0].trim();
            if(!isDurationLike(t)){ title = t; channel = parts[1].trim(); }
          }
        }
        if(title) break;
      }
    }
  }

  // ===== 方法E: サムネイル画像の親から探す =====
  if(!title){
    const imgs = document.querySelectorAll('img');
    for(const img of imgs){
      const src = img.src || '';
      if(src.includes(videoId)){
        let el = img.parentElement;
        for(let i=0; i<8 && el; i++){
          const link = el.querySelector('a[href*="'+videoId+'"]');
          if(link){
            const t = link.getAttribute('title')?.trim()
                 || link.getAttribute('aria-label')?.trim()
                 || link.textContent?.trim()
                 || '';
            if(t && !isDurationLike(t)){ title = t; break; }
          }
          const titleEl = el.querySelector('a#video-title-link, #video-title, a#video-title, [title]');
          if(titleEl){
            const t = titleEl.getAttribute('title')?.trim()
                 || titleEl.textContent?.trim()
                 || '';
            if(t && !isDurationLike(t)){ title = t; break; }
          }
          el = el.parentElement;
        }
        if(title) break;
      }
    }
  }

  return {title: title || '不明', channel: channel || ''};
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse)=>{
  if(req.action==='getVideoInfo'){
    const result = findVideoInfoById(req.videoId, req.useClickedElement);
    sendResponse(result);
    return true;
  }
  if(req.action==='savedFromContext'){
    if(req.already) toast('既に保存済みです');
    else toast('保存しました！');
    sendResponse({ok:true});
    return true;
  }
});
})();
