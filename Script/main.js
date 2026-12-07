// 起動処理：Json / HTML / アイコンを読み込んでから画面を初期化
function renderAll(){
 const loaded=!!train;$('appRoot').classList.toggle('is-empty',!loaded);if(!loaded)return;
 renderTrack();renderEditor();renderChangeCount();
}
function renderChangeCount(){
 const n=totalChanges();const el=$('changeCount');
 el.textContent=n?`変更 ${n}件`:'変更なし';el.classList.toggle('has-change',!!n);
}
const loadText=p=>fetch(p).then(r=>{if(!r.ok)throw new Error(p+' を読み込めません');return r.text()});
const loadJson=p=>loadText(p).then(JSON.parse);

// ファイルをページにドロップして読み込む
function wireDrop(){
 let depth=0;const hasFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');
 document.addEventListener('dragenter',e=>{if(!hasFiles(e))return;depth++;document.body.classList.add('drop-on')});
 document.addEventListener('dragleave',e=>{if(!hasFiles(e))return;if(--depth<=0){depth=0;document.body.classList.remove('drop-on')}});
 document.addEventListener('dragover',e=>{if(hasFiles(e))e.preventDefault()});
 document.addEventListener('drop',async e=>{
  if(!hasFiles(e))return;e.preventDefault();depth=0;document.body.classList.remove('drop-on');
  const f=e.dataTransfer.files[0];if(!f)return;closeDialog();loadYaml(await f.text(),f.name);
 });
}

async function boot(){
 try{
  const [blocks,types,opts,icons,sch,labels,imp,exp]=await Promise.all([
   loadJson('Json/blocks.json'),loadJson('Json/entity-types.json'),loadJson('Json/options.json'),loadJson('Json/icons.json'),
   loadJson('Json/schema.json'),loadJson('Json/labels.json'),
   loadText('HTML/import-dialog.html'),loadText('HTML/export-dialog.html')]);
  woolBlocks=blocks;entityTypes=types;choiceOptions=opts;collisionOptions=opts.collision;schema=sch;keyLabels=labels;
  templates={importDialog:imp,exportDialog:exp};
  await Promise.all(icons.map(n=>loadText(`Asset/image/icons/${n}.svg`).then(t=>{iconCache[n]=t.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g,'')})));
 }catch(e){document.body.insertAdjacentHTML('afterbegin',`<div class="notice warn" style="margin:12px">データファイルを読み込めませんでした（${esc(e.message)}）。ファイルを直接開いた場合は、ローカルサーバー経由で開いてください。</div>`);return}
 $('openFileBtn').addEventListener('click',openImportDialog);
 $('centerImportBtn').addEventListener('click',openImportDialog);
 $('exportBtn').addEventListener('click',openExportDialog);
 $('fileInput').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;const text=await f.text();closeDialog();loadYaml(text,f.name);e.target.value=''});
 $('newTrainBtn').addEventListener('click',confirmNewTrain);$('centerNewBtn').addEventListener('click',newTrain);
 $('addCartBtn').addEventListener('click',()=>{snap();train.carts.push(newCart());selectedCart=train.carts.length-1;editorMode='cart';renderAll()});
 $('dupCartBtn').addEventListener('click',()=>{if(editorMode!=='cart'||!train.carts[selectedCart])return;snap();const c=JSON.parse(JSON.stringify(train.carts[selectedCart]));c[UID]=++uidSeq;train.carts.splice(selectedCart+1,0,c);selectedCart++;renderAll();toast('車両を複製しました')});
 $('deleteCartBtn').addEventListener('click',()=>{if(editorMode!=='cart'||!train.carts.length)return;snap();toast(`${selectedCart+1}両目を削除しました（元に戻す可）`);train.carts.splice(selectedCart,1);selectedCart=Math.max(0,selectedCart-1);renderAll()});
 $('trainSettingsBtn').addEventListener('click',()=>{editorMode='train';renderAll()});
 $('dialogClose').addEventListener('click',closeDialog);$('dialogCancel').addEventListener('click',closeDialog);
 $('dialogBackdrop').addEventListener('click',e=>{if(e.target===$('dialogBackdrop'))closeDialog()});
 $('dialogConfirm').addEventListener('click',()=>{const fn=dialogState?.onConfirm;if(fn&&fn()===false)return;closeDialog()});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeDialog();
  if((e.ctrlKey||e.metaKey)&&e.key==='z'&&!e.target.closest('input,textarea')){e.preventDefault();undo()}
  if((e.ctrlKey||e.metaKey)&&e.key==='f'&&train&&!$('dialogBackdrop').classList.contains('open')){e.preventDefault();$('propSearch').focus()}
 });
 $('undoBtn').addEventListener('click',undo);
 wireEditor();wireDrop();
 setIcons();$('emptyImportIcon').innerHTML=svg('folder',32);renderAll();
}
boot();
