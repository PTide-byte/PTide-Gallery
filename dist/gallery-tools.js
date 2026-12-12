/* Shared browsing, search and photo viewer. No gallery data is written. */
const galleryBrowse = (() => {
  const key='sc-personal-browse-v1';
  let saved={query:'',kind:'',city:'',selected:[],y:0,focus:null};
  try{saved={...saved,...JSON.parse(sessionStorage.getItem(key)||'{}')}}catch{}
  let restoring=false,scrollTimer;
  const store=()=>{try{sessionStorage.setItem(key,JSON.stringify(saved))}catch{}};
  function capture(scroll=true){
    if(restoring||!document.querySelector('#search'))return;
    saved.query=document.querySelector('#search').value;
    saved.kind=document.querySelector('#kind').value;
    saved.city=document.querySelector('#city').value;
    if(scroll)saved.y=window.scrollY;
    store();
  }
  function restoreFields(){
    restoring=true;
    for(const [id,k] of [['search','query'],['kind','kind'],['city','city']]){
      const el=document.getElementById(id);el.value=saved[k]||'';
      if(el.tagName==='SELECT'&&el.selectedIndex<0){el.value='';saved[k]=''}
    }
  }
  function restorePosition(){
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      window.scrollTo({top:saved.y||0,behavior:'instant'});
      const link=[...document.querySelectorAll('#cards a')].find(a=>a.getAttribute('href')===`#project/${saved.focus}`);
      if(link)link.focus({preventScroll:true});
      restoring=false;
    }));
  }
  function checked(id){return saved.selected.includes(Number(id))}
  function reset(){saved.query=saved.kind=saved.city='';store()}
  document.addEventListener('change',e=>{
    if(e.target.matches('.export-check')){
      const id=Number(e.target.value);
      saved.selected=e.target.checked?[...new Set([...saved.selected,id])]:saved.selected.filter(n=>n!==id);store();window.dispatchEvent(new Event('gallery-selection'));
    }
  });
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');
    if(a&&document.querySelector('#search')){
      const match=a.getAttribute('href').match(/^#project\/(\d+)/);
      if(match)saved.focus=Number(match[1]);capture();
    }
  },true);
  window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>capture(),100)},{passive:true});
  window.addEventListener('pagehide',()=>capture());
  return {capture,restoreFields,restorePosition,checked,reset,setSelected:ids=>{saved.selected=ids;store();window.dispatchEvent(new Event('gallery-selection'))},selected:()=>saved.selected};
})();

function matchesGalleryQuery(project,query){
  const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase();
  const tokens=normalize(query).trim().split(/\s+/u).filter(Boolean);
  const text=['name','aliases','kind','city','address','team','tags','notes','space'].map(k=>normalize(project[k])).join('\n');
  return tokens.every(token=>text.includes(token));
}

const galleryViewer=(()=>{
  let dialog,project,index=0,zoom=1,opener,previousOverflow='',pointer=null,pan={x:0,y:0};
  const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function url(u,label){try{if(!['https:','http:'].includes(new URL(u).protocol))return '';return `<a href="${e(u)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`}catch{return ''}}
  function init(){
    if(dialog)return;
    dialog=document.createElement('dialog');dialog.id='gallery-viewer';dialog.setAttribute('aria-label','图片查看器');
    dialog.innerHTML=`<div class="gv-shell"><div class="gv-toolbar"><div><strong id="gv-project"></strong><span id="gv-count" aria-live="polite"></span></div><div class="gv-tools"><button type="button" data-gv="out" aria-label="缩小图片">−</button><button type="button" data-gv="fit" id="gv-zoom" aria-label="恢复适应窗口">100%</button><button type="button" data-gv="in" aria-label="放大图片">+</button><button type="button" data-gv="close" class="gv-close" aria-label="关闭图片查看器">×</button></div></div><div class="gv-body"><div class="gv-stage"><div id="gv-canvas"><img id="gv-image" draggable="false" alt=""></div><button class="gv-prev" type="button" data-gv="prev" aria-label="上一张图片">‹</button><button class="gv-next" type="button" data-gv="next" aria-label="下一张图片">›</button><span id="gv-status" role="status"></span></div><aside class="gv-info" aria-label="图片来源信息" id="gv-info"></aside></div><div class="gv-footer"><span>← → 切图 · + − 缩放 · Esc 关闭</span><span>放大后可拖动查看</span></div></div>`;
    document.body.append(dialog);
    dialog.addEventListener('click',ev=>{const action=ev.target.closest('[data-gv]')?.dataset.gv;if(!action)return;({prev:()=>step(-1),next:()=>step(1),in:()=>scale(.25),out:()=>scale(-.25),fit:()=>setZoom(1),close})[action]?.()});
    dialog.addEventListener('cancel',ev=>{ev.preventDefault();close()});
    dialog.addEventListener('close',()=>{document.body.style.overflow=previousOverflow;opener?.focus({preventScroll:true})});
    dialog.addEventListener('keydown',ev=>{
      if(ev.ctrlKey||ev.metaKey||ev.altKey)return;
      const actions={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),'+':()=>scale(.25),'=':()=>scale(.25),'-':()=>scale(-.25),'0':()=>setZoom(1),Home:()=>show(0),End:()=>show(project.images.length-1)};
      if(actions[ev.key]){ev.preventDefault();actions[ev.key]()}
    });
    const canvas=dialog.querySelector('#gv-canvas');
    canvas.addEventListener('wheel',ev=>{ev.preventDefault();scale(ev.deltaY<0?.1:-.1)},{passive:false});
    canvas.addEventListener('dblclick',()=>setZoom(zoom===1?2:1));
    canvas.addEventListener('pointerdown',ev=>{if(zoom<=1||ev.button!==0)return;pointer={id:ev.pointerId,x:ev.clientX,y:ev.clientY,px:pan.x,py:pan.y};canvas.setPointerCapture(ev.pointerId);ev.preventDefault()});
    canvas.addEventListener('pointermove',ev=>{if(!pointer)return;pan.x=pointer.px+ev.clientX-pointer.x;pan.y=pointer.py+ev.clientY-pointer.y;transform()});
    const release=()=>pointer=null;canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
    const image=dialog.querySelector('#gv-image');
    image.addEventListener('load',()=>dialog.querySelector('#gv-status').textContent='');
    image.addEventListener('error',()=>dialog.querySelector('#gv-status').textContent='图片加载失败，可通过“打开本地原图”检查文件');
  }
  function transform(){
    const canvas=dialog.querySelector('#gv-canvas'),im=dialog.querySelector('#gv-image');
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const iw=im.clientWidth,ih=im.clientHeight;
    pan.x=Math.max(-Math.max(0,(iw*zoom-w)/2),Math.min(Math.max(0,(iw*zoom-w)/2),pan.x));
    pan.y=Math.max(-Math.max(0,(ih*zoom-h)/2),Math.min(Math.max(0,(ih*zoom-h)/2),pan.y));
    im.style.transform=`translate(${pan.x}px,${pan.y}px) scale(${zoom})`;
    canvas.classList.toggle('gv-zoomed',zoom>1);dialog.querySelector('#gv-zoom').textContent=Math.round(zoom*100)+'%';
    dialog.querySelector('[data-gv="out"]').disabled=zoom<=1;dialog.querySelector('[data-gv="in"]').disabled=zoom>=4;
  }
  function setZoom(value){zoom=Math.max(1,Math.min(4,value));pan={x:0,y:0};transform()}
  function scale(delta){setZoom(Math.round((zoom+delta)*100)/100)}
  function show(n){
    index=n;const i=project.images[index];if(!i)return;
    dialog.querySelector('#gv-project').textContent=project.name;
    dialog.querySelector('#gv-count').textContent=`${index+1} / ${project.images.length}`;
    dialog.querySelector('#gv-status').textContent='正在加载原图…';
    const im=dialog.querySelector('#gv-image');im.alt=i.space||i.original_name||project.name;im.src=personalMedia(`/api/images/${i.id}`);
    dialog.querySelector('#gv-info').innerHTML=`<span class="gv-kicker">IMAGE INFORMATION</span><h2>${e(i.space||'空间照片')}</h2><dl><dt>摄影署名</dt><dd>${e(i.photographer||'未注明')}</dd><dt>来源网站 / 图库</dt><dd>${e(i.website||'未注明')}</dd><dt>图片尺寸</dt><dd>${i.width} × ${i.height} px</dd><dt>文件大小</dt><dd>${(i.bytes/1024/1024).toFixed(2)} MB</dd><dt>原始文件名</dt><dd>${e(i.original_name||i.relative_path||'本地原图')}</dd></dl><div class="gv-links">${url(i.source_url,'对应来源网页')||'<span class="gv-pending">待补来源</span>'}${url(i.image_url,'原图网址')}<a href="${personalMedia(`/api/images/${i.id}`)}" target="_blank" rel="noopener">打开本地原图 ↗</a></div>`;
    dialog.querySelector('[data-gv="prev"]').disabled=index===0;dialog.querySelector('[data-gv="next"]').disabled=index===project.images.length-1;
    setZoom(1);
  }
  function step(delta){const n=index+delta;if(n>=0&&n<project.images.length)show(n)}
  function open(p,n){if(!p?.images?.length)return;init();project=p;opener=document.activeElement;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();show(n);dialog.querySelector('[data-gv="close"]').focus()}
  function close(){dialog?.close()}
  document.addEventListener('click',ev=>{const a=ev.target.closest('a.photo-open');if(a&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&ev.button===0){ev.preventDefault();open(current,Number(a.dataset.index))}});
  window.addEventListener('hashchange',()=>{if(dialog?.open)close()});
  window.addEventListener('resize',()=>{if(dialog?.open)setZoom(zoom)});
  return {open,close};
})();
