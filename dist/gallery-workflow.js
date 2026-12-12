/* Compact cards, remembered density and explicit batch attribution. */
const photoSelections=new Map();
let density='small';try{density=localStorage.getItem('sc-personal-density-v1')||'small'}catch{}
if(!['small','medium','large'].includes(density))density='small';
document.documentElement.dataset.galleryDensity=density;
const wfEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function densityControl(){return `<label class="density-control">图块 <select aria-label="图块大小" onchange="setGalleryDensity(this.value)">${[['small','小'],['medium','中'],['large','大']].map(([v,t])=>`<option value="${v}" ${v===density?'selected':''}>${t}</option>`).join('')}</select></label>`}
function setGalleryDensity(v){if(!['small','medium','large'].includes(v))return;density=v;document.documentElement.dataset.galleryDensity=v;try{localStorage.setItem('sc-personal-density-v1',v)}catch{}document.querySelectorAll('.density-control select').forEach(el=>el.value=v)}
function updateProjectSelection(){
    const selected=galleryBrowse.selected().filter(id=>projects.some(p=>p.id===id));
    const el=document.querySelector('#project-selection-count');if(el)el.textContent=`已选 ${selected.length} 个项目`;
    document.querySelectorAll('[data-project-selected]').forEach(el=>{el.disabled=!selected.length;el.hidden=!selected.length});
    document.querySelectorAll('.export-check').forEach(el=>el.checked=selected.includes(Number(el.value)));
}
function selectVisibleProjects(){galleryBrowse.setSelected([...new Set([...galleryBrowse.selected(),...[...document.querySelectorAll('.export-check')].map(el=>Number(el.value))])]);updateProjectSelection()}
function clearProjects(){galleryBrowse.setSelected([]);updateProjectSelection()}
function enhanceProjectTools(){
    if(!document.querySelector('#cards'))return;
    if(!document.querySelector('#project-tools')){
        const el=document.createElement('div');el.id='project-tools';el.className='selection-toolbar';
        el.innerHTML=`<div class="selection-actions"><span id="project-selection-count" aria-live="polite"></span><button onclick="selectVisibleProjects()">全选当前结果</button><button data-project-selected onclick="clearProjects()">取消选择</button><button data-project-selected onclick="exportSelected()">导出所选</button></div>${densityControl()}`;
        document.querySelector('#cards').before(el);
    }
    updateProjectSelection();
}
window.addEventListener('gallery-selection',updateProjectSelection);
function photoSet(){if(!photoSelections.has(current.id))photoSelections.set(current.id,new Set());return photoSelections.get(current.id)}
function updatePhotoSelection(){
    if(!current||!document.querySelector('#photo-tools'))return;
    const selected=photoSet();const valid=new Set(current.images.map(i=>i.id));for(const id of selected)if(!valid.has(id))selected.delete(id);
    const mode=typeof photoEditor!=='undefined'&&photoEditor.pid===current.id?photoEditor.mode:'browse';
    document.querySelector('#photo-selection-count').textContent=mode==='edit'?'拖动照片调整顺序':mode==='select'?`已选 ${selected.size} / ${current.images.length} 张`:`${current.images.length} 张照片`;
    document.querySelectorAll('.photo-check').forEach(el=>el.checked=selected.has(Number(el.value)));
    document.querySelectorAll('[data-photo-selected]').forEach(el=>{el.disabled=!selected.size;el.hidden=mode!=='select'||!selected.size});
    document.querySelectorAll('[data-photo-select-mode]').forEach(el=>el.hidden=mode!=='select');
    document.querySelectorAll('.photo-select').forEach(el=>el.hidden=mode!=='select');
}
function selectAllPhotos(){current.images.forEach(i=>photoSet().add(i.id));updatePhotoSelection()}
function clearPhotos(){photoSet().clear();updatePhotoSelection()}
function enhancePhotoCards(){
    if(!current)return;const cards=[...document.querySelectorAll('.photo-card')];
    cards.forEach((card,n)=>{
        const image=current.images[n],info=card.querySelector('.info');
        if(!info||card.querySelector('.photo-summary'))return;
        const more=document.createElement('details');more.className='photo-information';
        more.innerHTML='<summary>图片信息与编辑</summary><div class="photo-advanced"></div>';
        const content=more.querySelector('.photo-advanced');while(info.firstChild)content.append(info.firstChild);
        const simple=document.createElement('div');simple.className='photo-summary';simple.innerHTML=`<p>${wfEsc(image.space||'空间照片')}</p><p>摄影：${wfEsc(image.photographer||'未注明')}</p>`;
        info.append(simple,more);
        const label=document.createElement('label');label.className='photo-select';label.innerHTML=`<input type="checkbox" class="photo-check" value="${image.id}" aria-label="选择图片 ${n+1}"><span>选择</span>`;
        label.querySelector('input').addEventListener('change',ev=>{ev.target.checked?photoSet().add(image.id):photoSet().delete(image.id);updatePhotoSelection()});
        card.prepend(label);
    });
    const grid=document.querySelector('#main>section.grid');
    if(grid&&!document.querySelector('#photo-tools')){
        const el=document.createElement('div');el.id='photo-tools';el.className='selection-toolbar';
        el.innerHTML=`<div class="selection-actions"><span id="photo-selection-count" aria-live="polite"></span><button id="photo-select-toggle" onclick="togglePhotoSelection()">选择照片</button><button data-photo-select-mode onclick="selectAllPhotos()">全选图片</button><button data-photo-selected onclick="clearPhotos()">取消选择</button><button data-photo-selected onclick="openBatchSources()">批量补录来源</button></div>${densityControl()}`;
        grid.before(el);
    }
    updatePhotoSelection();
}
let batchDialog,batchIds=[],batchProject;
function openBatchSources(){
    batchIds=[...photoSet()];if(!batchIds.length)return toast('请先选择图片');batchProject=current.id;
    if(!batchDialog){
        batchDialog=document.createElement('dialog');batchDialog.id='batch-sources';batchDialog.setAttribute('aria-label','批量补录图片资料');
        batchDialog.innerHTML=`<form id="batch-source-form"><div class="batch-head"><button type="button" aria-label="关闭批量补录" onclick="batchDialog.close()">×</button><h2>批量补录来源</h2><p id="batch-source-count"></p></div><div class="batch-body"><p class="batch-rule">仅填补空项，已有资料会保留。请确认以下图片确实共用相同的资料。</p>${[['photographer','摄影署名'],['website','来源网站或图库'],['source_url','共同的来源网页 URL'],['space','具体空间']].map(([k,t])=>`<label>${t}<input name="${k}" ${k==='source_url'?'type="url"':''} placeholder="留空则不修改"></label>`).join('')}<p class="hint">原图网址因图片而异，请在单张图片中填写。</p><div id="batch-source-result" role="status"></div></div><div class="batch-actions"><button type="button" onclick="batchDialog.close()">取消</button><button type="submit">预览补录结果</button><button type="button" id="batch-source-apply" disabled>确认补录</button></div></form>`;
        document.body.append(batchDialog);
        batchDialog.querySelector('form').addEventListener('input',()=>{batchDialog.querySelector('#batch-source-apply').disabled=true;batchDialog.querySelector('#batch-source-result').textContent='内容已变更，请重新预览。'});
        batchDialog.querySelector('form').onsubmit=async ev=>{ev.preventDefault();await runBatchSources(true)};
        batchDialog.querySelector('#batch-source-apply').onclick=()=>runBatchSources(false);
    }
    batchDialog.querySelector('form').reset();batchDialog.querySelector('#batch-source-result').textContent='';batchDialog.querySelector('#batch-source-apply').disabled=true;
    batchDialog.querySelector('#batch-source-count').textContent=`已选择 ${batchIds.length} 张图片`;
    batchDialog.showModal();
}
async function runBatchSources(dry){
    const buttons=[...batchDialog.querySelectorAll('.batch-actions button')];buttons.forEach(b=>b.disabled=true);
    try{
        const meta=Object.fromEntries([...new FormData(batchDialog.querySelector('form'))].filter(([k,v])=>v.trim()).map(([k,v])=>[k,v.trim()]));
        const result=await api(`/api/projects/${batchProject}/images/batch-metadata`,json('POST',{ids:batchIds,meta,dry_run:dry}));
        if(dry){
            const names={photographer:'摄影署名',website:'网站 / 图库',source_url:'来源网页',space:'具体空间'};
            batchDialog.querySelector('#batch-source-result').innerHTML=`<p>将补齐 ${result.changed_images} 张图片的空项</p><table><thead><tr><th>字段</th><th>补齐</th><th>保留已有</th></tr></thead><tbody>${Object.entries(result.fields).map(([k,v])=>`<tr><td>${names[k]}</td><td>${v.fill}</td><td>${v.preserve}</td></tr>`).join('')}</tbody></table>`;
            batchDialog.querySelector('#batch-source-apply').dataset.ready=result.changed_images?'yes':'no';
        }else{
            batchDialog.close();await detail(batchProject);toast(`已补齐 ${result.changed_images} 张图片，已有资料已保留`);
        }
    }catch(err){batchDialog.querySelector('#batch-source-result').textContent=err.message;batchDialog.querySelector('#batch-source-apply').dataset.ready='no'}
    finally{buttons.forEach(b=>b.disabled=false);batchDialog.querySelector('#batch-source-apply').disabled=!dry||batchDialog.querySelector('#batch-source-apply').dataset.ready!=='yes'}
}
