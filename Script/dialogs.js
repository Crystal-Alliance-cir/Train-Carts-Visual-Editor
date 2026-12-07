// ダイアログ（汎用・選択・ブロック選択・項目追加・メッセージ）
function showMessage(title,body,detail){openDialog(title,`<p class="hint" style="font-size:13px">${esc(body)}</p>${detail?`<pre class="yaml-view error-snippet">${esc(detail)}</pre>`:''}`,'OK',null)}
function openDialog(title,content,confirmText='選択する',onConfirm=null){
 dialogState={onConfirm,selected:null};
 $('dialogTitle').textContent=title;$('dialogContent').innerHTML=content;$('dialogConfirm').textContent=confirmText;
 $('dialogConfirm').classList.add('primary');$('dialogConfirm').classList.remove('ghost','danger');
 $('dialogBackdrop').classList.add('open');
 $('dialogContent').querySelectorAll('[data-dialog-value]').forEach(el=>el.addEventListener('click',()=>{
  dialogState.selected=el.dataset.dialogValue;
  $('dialogContent').querySelectorAll('[data-dialog-value]').forEach(x=>x.classList.toggle('active',x===el));
  const c=$('choiceCustom');if(c)c.value='';
 }));
}
function closeDialog(){ $('dialogBackdrop').classList.remove('open');dialogState=null }

// 選択肢＋任意の値の入力（キー名や選択肢が推測のものでも、実データの値をそのまま選べるように）
function openChoiceDialog(f){
 const opts=choiceList(f);const cur=pathGet(current(),f.path);
 const known=opts.some(o=>String(o.v)===String(cur));
 const content=`<div class="choice-grid">${opts.map(o=>`<button class="choice-option ${String(cur)===String(o.v)?'active':''}" data-dialog-value="${esc(o.v)}"><span>${esc(o.l)}${o.l!==o.v?`<small class="key">${esc(o.v)}</small>`:''}</span></button>`).join('')}</div>
 <label class="field-label custom-label" for="choiceCustom">一覧にない値を入力</label><input class="search" id="choiceCustom" placeholder="例: ${esc(opts[0]?.v??'VALUE')}" value="${!known&&cur!=null?esc(cur):''}">`;
 openDialog(`「${f.label}」を選択`,content,'確定',()=>{
  const custom=$('choiceCustom').value.trim();
  const val=custom||dialogState?.selected;
  if(val!=null&&val!==''){snap();pathSet(current(),f.path,val);renderAll()}
 });
 $('choiceCustom').addEventListener('input',()=>{$('dialogContent').querySelectorAll('.choice-option').forEach(x=>x.classList.remove('active'))});
}
function openBlockDialog(f){
 const content=`<input class="search" id="blockSearch" placeholder="羊毛の色・英語ID・数値IDで検索"><div class="choice-grid" id="blockGrid">${woolBlocks.map(b=>`<button class="choice-option" data-dialog-value="${b.id}"><span class="swatch" style="background:${b.color}"></span><span>${b.name}<small class="key">${b.en} / ${b.id}</small></span></button>`).join('')}</div>`;
 openDialog('表示ブロックを選択',content,'確定',()=>{if(dialogState?.selected!=null){snap();pathSet(current(),f.path,Number(dialogState.selected));renderAll()}});
 $('blockSearch').addEventListener('input',e=>{const q=e.target.value.toLowerCase();$('blockGrid').querySelectorAll('[data-dialog-value]').forEach(el=>{const b=woolBlocks.find(x=>String(x.id)===el.dataset.dialogValue);el.style.display=(b.name+b.en+b.id).toLowerCase().includes(q)?'flex':'none'})})
}
// 入れ子グループ／自動検出タブに項目を追加
function openAddKeyDialog(f){
 const parent=f.path.length?pathGet(current(),f.path):current();
 const isList=Array.isArray(parent);
 const types=[['text','文字列','""'],['number','数値','0'],['bool','ON/OFF','true'],['tags','リスト','[]'],['object','入れ子','{}']];
 const content=`${isList?'<p class="hint">リストの末尾に要素を追加します。</p>':`<label class="field-label" for="newKey">キー名</label><input class="search" id="newKey" placeholder="例: speedLimit" autocomplete="off">`}
 <div class="field-label" style="margin:4px 0 8px">値の種類</div><div class="choice-grid">${types.map(([v,l,ex],i)=>`<button class="choice-option ${i===0?'active':''}" data-dialog-value="${v}"><span>${l}<small class="key">${esc(ex)}</small></span></button>`).join('')}</div>`;
 openDialog(isList?'要素を追加':`項目を追加${f.path.length?`（${pathStr(f.path)}）`:''}`,content,'追加',()=>{
  const type=dialogState.selected||'text';
  const init={text:'',number:0,bool:false,tags:[],object:{}}[type];
  if(isList){snap();parent.push(type==='object'?{}:init);openGroups.add(pathStr(f.path));renderAll();return}
  const key=$('newKey').value.trim();
  if(!key){toast('キー名を入力してください');return false}
  if(parent&&Object.prototype.hasOwnProperty.call(parent,key)){toast(`「${key}」はすでにあります`);return false}
  snap();pathSet(current(),[...f.path,key],init);
  if(f.path.length)openGroups.add(pathStr(f.path));
  if(type==='object')openGroups.add(pathStr([...f.path,key]));
  if(!f.path.length)activeTab='auto';
  renderAll();toast(`「${key}」を追加しました`);
 });
 dialogState.selected='text';
 setTimeout(()=>$('newKey')?.focus(),30);
}
