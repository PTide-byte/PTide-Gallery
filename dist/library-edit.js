/* Editing is explicit; removals are permanent and have a review step. */
let libraryEditing=false,editModal;
const photoEditor={pid:null,mode:'browse',order:[],saved:[],saving:false,dragged:null,grid:null};

function libraryProjectActions(p){
    return `<div class="actions project-actions"><button class="primary" onclick="pickLoose(${p.id})">添加照片</button><button id="photo-edit-toggle" onclick="togglePhotoEditing()">编辑照片</button><details class="project-more"><summary>更多 <span aria-hidden="true">⌄</span></summary><div class="project-more-panel"><button onclick="closeProjectMenu();editProject(current)">编辑项目资料</button><button onclick="closeProjectMenu();renameLibraryProject(${p.id})">重命名项目</button><a href="/api/projects/${p.id}/sources.csv">导出 CSV</a><a href="/api/export?ids=${p.id}">备份项目 ZIP</a><a href="#logs?project=${p.id}">导入记录</a><button class="danger-button" onclick="closeProjectMenu();removeLibraryProjects([${p.id}])">删除项目</button></div></details></div>`;
}
function closeProjectMenu(){document.querySelectorAll('.project-more[open]').forEach(el=>el.open=false)}
document.addEventListener('click',ev=>{if(!ev.target.closest('.project-more'))closeProjectMenu()});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){const menu=document.querySelector('.project-more[open]');if(menu){menu.open=false;menu.querySelector('summary').focus()}}});
const originalProjectTools=enhanceProjectTools;
enhanceProjectTools=function(){
    originalProjectTools();const tools=document.querySelector('#project-tools .selection-actions');if(!tools)return;
    if(!document.querySelector('#library-edit-toggle')){
        const button=document.createElement('button');button.id='library-edit-toggle';button.onclick=()=>{libraryEditing=!libraryEditing;enhanceProjectTools()};tools.append(button);
        const remove=document.createElement('button');remove.id='library-delete-selected';remove.className='danger-button';remove.textContent='删除所选项目';remove.onclick=()=>removeLibraryProjects(galleryBrowse.selected().filter(id=>projects.some(p=>p.id===id)));tools.append(remove);
    }
    document.querySelector('#library-edit-toggle').textContent=libraryEditing?'完成编辑':'编辑图库';
    document.querySelector('#library-edit-toggle').setAttribute('aria-pressed',String(libraryEditing));
    document.querySelector('#library-delete-selected').hidden=!libraryEditing;
    document.querySelector('#library-delete-selected').disabled=!galleryBrowse.selected().some(id=>projects.some(p=>p.id===id));
    document.querySelectorAll('#cards .project-card').forEach(card=>{
        const id=Number(card.querySelector('.export-check').value),p=projects.find(p=>p.id===id);let actions=card.querySelector('.project-edit-actions');
        if(!actions){actions=document.createElement('div');actions.className='project-edit-actions';actions.innerHTML=`<button onclick="renameLibraryProject(${id})">重命名</button><button class="danger-button" onclick="removeLibraryProjects([${id}])">删除项目</button>`;card.querySelector('.info').append(actions)}
        actions.hidden=!libraryEditing;
    });
};
window.addEventListener('gallery-selection',()=>{const button=document.querySelector('#library-delete-selected');if(button)button.disabled=!galleryBrowse.selected().some(id=>projects.some(p=>p.id===id))});
const originalPhotoTools=enhancePhotoCards;
enhancePhotoCards=function(){
    originalPhotoTools();if(!current)return;const tools=document.querySelector('#photo-tools .selection-actions');
    if(tools&&!document.querySelector('#delete-selected-photos')){
        const del=document.createElement('button');del.id='delete-selected-photos';del.dataset.photoSelected='';del.className='danger-button';del.textContent='删除所选照片';del.onclick=()=>removeLibraryPhotos([...photoSet()]);tools.append(del);updatePhotoSelection();
    }
    const grid=document.querySelector('#main>section.grid');if(!grid)return;
    if(photoEditor.grid!==grid){
        const ids=current.images.map(i=>i.id);
        if(photoEditor.pid!==current.id){photoEditor.pid=current.id;photoEditor.mode='browse';photoEditor.order=ids}
        else photoEditor.order=photoEditor.mode==='edit'?[...photoEditor.order.filter(id=>ids.includes(id)),...ids.filter(id=>!photoEditor.order.includes(id))]:ids;
        photoEditor.saved=[...ids];photoEditor.grid=grid;photoEditor.saving=false;
    }
    document.querySelectorAll('.photo-card').forEach((card,n)=>{
        const id=Number(card.querySelector('.photo-check').value);card.dataset.photoId=id;
        const advanced=card.querySelector('.photo-advanced');
        advanced?.querySelector('button[onclick^="setCover("]')?.remove();
        if(!card.querySelector('.photo-quick-actions')){
            const quick=document.createElement('div');quick.className='photo-quick-actions';
            quick.innerHTML=`<button class="photo-cover-button" type="button">设为封面</button><button class="danger-button" type="button">删除照片</button>`;
            quick.querySelector('.photo-cover-button').onclick=()=>choosePhotoCover(id);
            quick.querySelector('.danger-button').onclick=()=>removeLibraryPhotos([id]);card.querySelector('.info').prepend(quick);
            const badge=document.createElement('span');badge.className='photo-cover-badge';badge.textContent='封面';card.prepend(badge);
            const handle=document.createElement('button');handle.type='button';handle.className='photo-drag-handle';handle.draggable=true;
            handle.title='拖动排序，或聚焦后按方向键移动';handle.innerHTML='<span aria-hidden="true">⠿</span> <span class="photo-order-number"></span>';card.prepend(handle);
            handle.addEventListener('dragstart',ev=>{if(photoEditor.mode!=='edit'||photoEditor.saving){ev.preventDefault();return}photoEditor.dragged=id;ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',String(id));card.classList.add('photo-dragging')});
            handle.addEventListener('dragend',()=>clearPhotoDrag());
            handle.addEventListener('keydown',ev=>{if(photoEditor.mode!=='edit'||photoEditor.saving)return;const delta={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[ev.key];if(!delta)return;ev.preventDefault();movePhoto(id,photoEditor.order.indexOf(id)+delta);handle.focus()});
            card.addEventListener('dragover',ev=>{if(photoEditor.dragged===null||photoEditor.mode!=='edit')return;ev.preventDefault();ev.dataTransfer.dropEffect='move';document.querySelectorAll('.photo-drop-target').forEach(el=>el.classList.remove('photo-drop-target'));card.classList.add('photo-drop-target')});
            card.addEventListener('drop',ev=>{if(photoEditor.dragged===null||photoEditor.mode!=='edit')return;ev.preventDefault();ev.stopPropagation();movePhoto(photoEditor.dragged,photoEditor.order.indexOf(id));clearPhotoDrag()});
        }
    });
    applyPhotoOrder();syncPhotoEditing();
};
function clearPhotoDrag(){photoEditor.dragged=null;document.querySelectorAll('.photo-dragging,.photo-drop-target').forEach(el=>el.classList.remove('photo-dragging','photo-drop-target'))}
function photoOrderChanged(){return photoEditor.order.join(',')!==photoEditor.saved.join(',')}
function applyPhotoOrder(){
    const grid=photoEditor.grid;if(!grid||!current)return;
    const cards=new Map([...grid.querySelectorAll('.photo-card')].map(card=>[Number(card.dataset.photoId),card]));
    const images=new Map(current.images.map(i=>[i.id,i]));current.images=photoEditor.order.map(id=>images.get(id)).filter(Boolean);
    photoEditor.order.forEach((id,n)=>{const card=cards.get(id);if(!card)return;grid.append(card);card.querySelector('.photo-open').dataset.index=n;card.querySelector('.photo-open').setAttribute('aria-label',`查看大图 ${n+1}`);card.querySelector('.photo-check').setAttribute('aria-label',`选择图片 ${n+1}`);card.querySelector('.photo-order-number').textContent=n+1;card.querySelector('.photo-drag-handle').setAttribute('aria-label',`移动照片 ${n+1}，使用方向键排序`)});
}
function movePhoto(id,to){
    if(photoEditor.saving||to<0||to>=photoEditor.order.length)return;
    const from=photoEditor.order.indexOf(id);if(from<0||from===to)return;photoEditor.order.splice(from,1);photoEditor.order.splice(to,0,id);applyPhotoOrder();syncPhotoEditing();
}
function syncPhotoEditing(){
    if(!current||!photoEditor.grid)return;const editing=photoEditor.mode==='edit';
    photoEditor.grid.classList.toggle('photo-editing',editing);
    const toggle=document.querySelector('#photo-edit-toggle');if(toggle){toggle.textContent=photoEditor.saving?'正在保存…':editing?'完成编辑':'编辑照片';toggle.setAttribute('aria-pressed',String(editing));toggle.disabled=photoEditor.saving}
    document.querySelectorAll('.photo-drag-handle').forEach(el=>el.hidden=!editing);
    document.querySelectorAll('.photo-quick-actions').forEach(el=>el.hidden=!editing);
    document.querySelectorAll('.photo-card').forEach(card=>{const covered=Number(card.dataset.photoId)===current.cover;card.querySelector('.photo-cover-badge').hidden=!covered;const button=card.querySelector('.photo-cover-button');button.textContent=covered?'当前封面':'设为封面';button.disabled=covered||photoEditor.saving});
    const select=document.querySelector('#photo-select-toggle');if(select){select.hidden=editing;select.textContent=photoEditor.mode==='select'?'完成选择':'选择照片'}
    let orderTools=document.querySelector('#photo-order-tools');
    if(!orderTools){orderTools=document.createElement('span');orderTools.id='photo-order-tools';orderTools.innerHTML='<span id="photo-order-status" role="status"></span><button type="button" onclick="cancelPhotoEditing()">取消编辑</button>';document.querySelector('#photo-tools .selection-actions').append(orderTools)}
    orderTools.hidden=!editing;orderTools.querySelector('button').disabled=photoEditor.saving;
    document.querySelector('#photo-order-status').textContent=photoOrderChanged()?'顺序已调整 · 完成编辑后保存':'可用方向键排序 · 封面即时保存';
    updatePhotoSelection();
}
function togglePhotoSelection(){if(photoEditor.mode==='edit')return;photoEditor.mode=photoEditor.mode==='select'?'browse':'select';if(photoEditor.mode==='browse')photoSet().clear();syncPhotoEditing()}
async function togglePhotoEditing(){
    if(photoEditor.saving)return;
    if(photoEditor.mode!=='edit'){photoSet().clear();photoEditor.mode='edit';syncPhotoEditing();return}
    if(!photoOrderChanged()){photoEditor.mode='browse';syncPhotoEditing();return}
    photoEditor.saving=true;syncPhotoEditing();const pid=current.id;
    try{await api(`/api/projects/${pid}/images/order`,json('PUT',{ids:photoEditor.order}));photoEditor.saved=[...photoEditor.order];photoEditor.mode='browse';toast('照片顺序已保存')}
    catch(err){toast(err.message)}finally{photoEditor.saving=false;if(current?.id===pid)syncPhotoEditing()}
}
function cancelPhotoEditing(){if(photoEditor.saving)return;photoEditor.order=[...photoEditor.saved];photoEditor.mode='browse';applyPhotoOrder();syncPhotoEditing()}
async function choosePhotoCover(id){
    const pid=current.id;try{await api(`/api/projects/${pid}/cover/${id}`,json('PUT',{}));if(current?.id===pid){current.cover=id;syncPhotoEditing()}toast('封面已更新')}catch(err){toast(err.message)}
}
window.addEventListener('beforeunload',ev=>{if(photoEditor.mode==='edit'&&photoOrderChanged()){ev.preventDefault();ev.returnValue=''}});
function editDialog(title,content,action){
    if(!editModal){editModal=document.createElement('dialog');editModal.id='library-edit-dialog';document.body.append(editModal)}
    editModal.innerHTML=`<form><div class="edit-modal-head"><h2>${wfEsc(title)}</h2><button type="button" aria-label="关闭编辑对话框" onclick="editModal.close()">×</button></div><div class="edit-modal-body">${content}<p class="edit-modal-error" role="alert"></p></div><div class="edit-modal-actions"><button type="button" onclick="editModal.close()">取消</button><button type="submit">${wfEsc(action)}</button></div></form>`;
    editModal.showModal();return editModal.querySelector('form');
}
async function renameLibraryProject(id){
    const p=(current?.id===id?current:projects.find(p=>p.id===id));if(!p)return;
    const form=editDialog('重命名项目',`<label>项目名称<input name="name" maxlength="200" required value="${wfEsc(p.name)}"></label>`,'保存名称');
    form.onsubmit=async ev=>{ev.preventDefault();const button=ev.submitter;button.disabled=true;try{const name=form.elements.name.value.trim();if(!name)throw Error('项目名称不能为空');await api(`/api/projects/${id}/name`,json('PUT',{name}));editModal.close();await route();toast('项目名称已更新')}catch(err){form.querySelector('.edit-modal-error').textContent=err.message;button.disabled=false}};
    form.elements.name.focus();form.elements.name.select();
}
async function removeLibraryProjects(ids){
    ids=[...new Set(ids)];if(!ids.length)return toast('请先选择项目');
    const ps=ids.map(id=>current?.id===id?{...current,image_count:current.images.length}:projects.find(p=>p.id===id)).filter(Boolean);
    const count=ps.reduce((n,p)=>n+p.image_count,0);
    const form=editDialog('删除项目',`<p>将直接删除 ${ps.length} 个项目及 ${count} 张照片的图库原图与资料。</p><ul>${ps.map(p=>`<li>${wfEsc(p.name)}</li>`).join('')}</ul><p class="delete-explanation">此操作不进入回收站，无法撤销；不会删除你导入前的外部源文件。</p>`,'确认删除');
    form.querySelector('[type=submit]').classList.add('danger-button');
    form.onsubmit=async ev=>{ev.preventDefault();ev.submitter.disabled=true;try{const result=await api('/api/projects/delete',json('POST',{ids}));galleryBrowse.setSelected(galleryBrowse.selected().filter(id=>!ids.includes(id)));ids.forEach(id=>photoSelections.delete(id));editModal.close();location.hash='';await route();toast(result.warnings?.length?`记录已删除，${result.warnings.join('；')}`:`已删除 ${result.deleted} 个项目`)}catch(err){form.querySelector('.edit-modal-error').textContent=err.message;ev.submitter.disabled=false}};
}
async function removeLibraryPhotos(ids){
    if(!current||!ids.length)return toast('请先选择照片');const pid=current.id;
    const form=editDialog('删除照片',`<p>将从「${wfEsc(current.name)}」直接删除 ${ids.length} 张照片及其逐图资料。</p><p class="delete-explanation">不进入回收站，无法撤销。项目内其余照片保持不变。</p>`,'确认删除');
    form.querySelector('[type=submit]').classList.add('danger-button');
    form.onsubmit=async ev=>{ev.preventDefault();ev.submitter.disabled=true;try{const result=await api(`/api/projects/${pid}/images/delete`,json('POST',{ids}));ids.forEach(id=>photoSet().delete(id));editModal.close();await detail(pid);toast(result.warnings?.length?`记录已删除，${result.warnings.join('；')}`:`已删除 ${result.deleted} 张照片`)}catch(err){form.querySelector('.edit-modal-error').textContent=err.message;ev.submitter.disabled=false}};
}
