// プロパティ編集
//  ・Json/schema.json の定義（フォームの設定）から入力欄を作る
//  ・定義にない項目は、YAMLでの値の書き方（真偽値・数値・文字列・リスト・入れ子）から入力欄を自動で選ぶ
let viewOpts={search:'',onlySet:false,onlyChanged:false,showKeys:true,showDesc:true};
try{Object.assign(viewOpts,JSON.parse(localStorage.getItem('tc-view')||'{}'),{search:''})}catch(e){}
function saveView(){try{localStorage.setItem('tc-view',JSON.stringify({onlySet:viewOpts.onlySet,showKeys:viewOpts.showKeys,showDesc:viewOpts.showDesc}))}catch(e){}}
let fieldReg=[];                 // 描画中の入力欄の定義（data-f の番号で参照）
const openGroups=new Set();      // 開いている入れ子グループ

// ---- 値の書き方から入力欄の種類を判定 ----
function inferType(v){
 if(typeof v==='boolean')return 'bool';
 if(typeof v==='number')return 'number';
 if(typeof v==='string')return v.includes('\n')||v.length>60?'textarea':'text';
 if(Array.isArray(v))return v.every(x=>x==null||typeof x!=='object')?'tags':'objlist';
 if(v&&typeof v==='object'){
  const vals=Object.values(v);
  if(vals.length&&vals.length<=6&&vals.every(x=>typeof x==='number'))return 'numgroup';
  return 'object';
 }
 return 'text';
}
const typeNames={bool:'ON/OFF',number:'数値',range:'数値',text:'文字列',textarea:'文字列（複数行）',tags:'リスト',objlist:'リスト（入れ子）',numgroup:'数値の組',object:'入れ子',choice:'選択',block:'ブロック'};
function labelFor(key){if(/^\d+$/.test(key))return `${Number(key)+1}番目`;return keyLabels[key]||key}

// ---- フォーム定義の取り出し ----
function modeSchema(){return schema[editorMode==='train'?'train':'cart']||{tabs:[]}}
function whenOk(f,obj=current()){
 if(!f.when)return true;
 let v=pathGet(obj,f.when.key);if(v===undefined)v=f.when.unsetAs;
 if(f.when.in)return f.when.in.includes(v);
 if('eq' in f.when)return v===f.when.eq;
 return true;
}
function activeFields(tab){return (tab.fields||[]).filter(f=>f.key&&whenOk(f))}
// フォーム定義で扱っていない項目を探す
function uncovered(obj=current()){
 const covered=new Set();
 for(const t of modeSchema().tabs)for(const f of activeFields(t))covered.add(f.key);
 const out=[];
 (function walk(o,base){
  for(const k of Object.keys(o)){
   if(k===UID||(editorMode==='train'&&!base.length&&k==='carts'))continue;
   const p=[...base,k],s=p.join('.');
   if(covered.has(s))continue;
   const v=o[k];
   if(v&&typeof v==='object'&&!Array.isArray(v)&&[...covered].some(c=>c.startsWith(s+'.')))walk(v,p);
   else out.push({path:p,value:v});
  }
 })(obj,[]);
 return out;
}

// ---- 表示の絞り込み ----
function matchSearch(label,path,desc){
 const q=viewOpts.search.trim().toLowerCase();if(!q)return true;
 return (label+' '+pathStr(path)+' '+(desc||'')).toLowerCase().includes(q);
}
function visible(label,path,desc){
 const v=pathGet(current(),path);
 if(viewOpts.onlySet&&v===undefined)return false;
 if(viewOpts.onlyChanged&&!isChanged(path))return false;
 return matchSearch(label,path,desc);
}
// 入れ子の中に表示対象があるか
function subtreeVisible(path,value,label){
 if(visible(label,path))return true;
 if(value&&typeof value==='object')return Object.keys(value).some(k=>subtreeVisible([...path,k],value[k],labelFor(k)));
 return false;
}

// ---- 入力欄の部品 ----
function reg(f){fieldReg.push(f);return fieldReg.length-1}
function stateCls(path){const v=pathGet(current(),path);return (v===undefined?' unset':'')+(isChanged(path)?' changed':'')}
function resetBtn(id,path){return pathGet(current(),path)===undefined?'':`<button class="reset" data-act="reset" data-f="${id}" title="未設定に戻す（YAMLからキーを削除）" aria-label="未設定に戻す">✕</button>`}
function keyLine(f,extra=''){
 const bits=[];
 if(viewOpts.showKeys)bits.push(esc(pathStr(f.path)));
 if(f.auto)bits.push(`<span class="type-pill">${typeNames[f.type]||f.type}</span>`);
 if(extra)bits.push(extra);
 return bits.length?`<span class="key">${bits.join(' ')}</span>`:'';
}
function descLine(f){
 let s=viewOpts.showDesc&&f.desc?esc(f.desc):'';
 if(pathGet(current(),f.path)===undefined&&f.default!==undefined)s+=(s?' / ':'')+`既定値: ${esc(f.default)}`;
 return s?`<div class="desc">${s}</div>`:'';
}
function wrap(f,id,inner){
 return `<div class="field${f.full?' full':''}${stateCls(f.path)}" data-wrap="${id}"><div class="field-top"><label>${esc(f.label)}${keyLine(f)}</label>${resetBtn(id,f.path)}</div>${descLine(f)}${inner}</div>`;
}
function choiceList(f){
 const src=f.options;
 if(src==='entityTypes')return entityTypes.map(x=>({v:x.id,l:x.label}));
 const arr=Array.isArray(src)?src:(choiceOptions[src]||[]);
 return arr.map(o=>typeof o==='object'?o:{v:o,l:o});
}
function renderField(f){
 const id=reg(f);const v=pathGet(current(),f.path);
 switch(f.type){
  case 'bool':
   return `<div class="field${f.full?' full':''}${stateCls(f.path)}" data-wrap="${id}"><div class="toggle"><div><div class="field-label">${esc(f.label)}</div>${keyLine(f,v===undefined?'（未設定）':'')}${descLine(f)}</div>${resetBtn(id,f.path)}<input class="switch" type="checkbox" data-act="bool" data-f="${id}" ${v?'checked':''} aria-label="${esc(f.label)}"></div></div>`;
  case 'number':{
   const step=f.step??(Number.isInteger(v)?1:'any');
   return wrap(f,id,`<input type="number" step="${step}" value="${v??''}" placeholder="未設定" data-act="num" data-f="${id}">`);
  }
  case 'range':{
   let n=Number(v??f.default??f.min);if(!Number.isFinite(n))n=f.min;
   const out=v!==undefined&&(n<f.min||n>f.max);
   return wrap({...f,path:f.path},id,`<div class="range-row"><input type="range" min="${f.min}" max="${f.max}" step="${f.step}" value="${n}" data-act="range" data-f="${id}" aria-label="${esc(f.label)}"><input type="number" step="${f.step}" value="${v??''}" placeholder="${f.default??'未設定'}" data-act="num" data-f="${id}"></div><div class="range-scale"><span>${f.min}</span>${out?'<span class="warn-text">範囲外の値です（そのまま保持します）</span>':''}<span>${f.max}</span></div>`);
  }
  case 'choice':{
   const opt=choiceList(f).find(o=>String(o.v)===String(v));
   const shown=v===undefined?'未設定':opt&&opt.l!==opt.v?`${opt.l}（${v}）`:String(v);
   return wrap(f,id,`<div class="choice-value"><span>${esc(shown)}</span><button class="btn small" data-act="choice" data-f="${id}">選択</button></div>`);
  }
  case 'block':{
   const b=woolBlocks.find(x=>x.id===Number(v));
   return wrap(f,id,`<div class="choice-value"><span>${b?`<span class="swatch inline" style="background:${b.color}"></span>${esc(b.name)}（${b.id}）`:`ブロックID: ${esc(v??'未設定')}`}</span><button class="btn small" data-act="block" data-f="${id}">ブロック選択</button></div>`);
  }
  case 'tags':{
   const arr=Array.isArray(v)?v:v==null?[]:[v];
   f.numeric=arr.length>0&&arr.every(x=>typeof x==='number');
   return wrap({...f,full:true},id,`<div class="tag-list">${arr.map((t,i)=>`<span class="tag">${esc(t)}<button data-act="tagdel" data-f="${id}" data-i="${i}" aria-label="${esc(t)}を削除">×</button></span>`).join('')||'<span class="muted small-note">項目なし</span>'}</div><div class="inline-add"><input type="text" data-act="taginput" data-f="${id}" placeholder="追加する値を入力してEnter"><button class="btn small" data-act="tagadd" data-f="${id}">追加</button></div>`);
  }
  case 'textarea':
   return wrap({...f,full:true},id,`<textarea rows="3" data-act="text" data-f="${id}" placeholder="未設定">${esc(v??'')}</textarea>`);
  default:
   return wrap(f,id,`<input type="text" value="${esc(v??'')}" placeholder="${v===null?'null（空の値）':v===''?'（空の文字列）':'未設定'}" data-act="text" data-f="${id}">`);
 }
}

// ---- 自動判定した項目の描画（入れ子は折りたたみグループ） ----
function renderAuto(path,value,depth=0){
 const key=path.at(-1),label=labelFor(key);
 const type=inferType(value);
 if(type==='object'||type==='objlist'){
  if(!subtreeVisible(path,value,label))return '';
  const ps=pathStr(path);
  const searching=!!viewOpts.search.trim()||viewOpts.onlyChanged||viewOpts.onlySet;
  const open=searching||openGroups.has(ps);
  const keys=Object.keys(value);
  const changed=isChanged(path);
  const gid=reg({path,auto:true,type});
  let inner='';
  if(open){
   inner=keys.map(k=>renderAuto([...path,k],value[k],depth+1)).join('');
   if(!searching)inner+=`<div class="group-actions"><button class="btn small ghost" data-act="addkey" data-f="${gid}">＋ ${type==='objlist'?'要素を追加':'項目を追加'}</button></div>`;
  }
  return `<details class="group depth${Math.min(depth,3)}${changed?' changed':''}" data-group="${esc(ps)}" ${open?'open':''}><summary><span class="g-title">${esc(label)}</span>${viewOpts.showKeys?`<span class="key inline">${esc(ps)}</span>`:''}<span class="type-pill">${typeNames[type]} · ${keys.length}件</span>${changed?'<span class="chg-dot" title="変更あり"></span>':''}<button class="reset" data-act="reset" data-f="${gid}" title="このグループごと削除">✕</button></summary><div class="field-grid">${inner}</div></details>`;
 }
 if(!visible(label,path))return '';
 if(type==='numgroup'){
  const gid=reg({path,auto:true,type,label});
  const cells=Object.keys(value).map(k=>{const id=reg({path:[...path,k],type:'number',auto:true,label:labelFor(k)});return `<label class="num-cell"><span>${esc(labelFor(k))}</span><input type="number" step="any" value="${value[k]}" data-act="num" data-f="${id}"></label>`}).join('');
  return `<div class="field full${stateCls(path)}" data-wrap="${gid}"><div class="field-top"><label>${esc(label)}${keyLine(fieldReg[gid])}</label>${resetBtn(gid,path)}</div><div class="num-row">${cells}</div></div>`;
 }
 return renderField({path,label,type,auto:true});
}

// ---- タブとエディター全体 ----
function tabBadge(n){return n?`<span class="tab-badge" title="変更 ${n}件">${n}</span>`:''}
function tabChanged(tab){return activeFields(tab).filter(f=>isChanged(f.key)).length}
function renderTabs(){
 const tabs=modeSchema().tabs;const auto=uncovered();
 const autoChanged=auto.filter(e=>isChanged(e.path)).length;
 const searching=!!viewOpts.search.trim();
 let h=tabs.map(t=>`<button class="tab ${!searching&&activeTab===t.id?'active':''}" data-tab="${t.id}">${esc(t.label)}${tabBadge(tabChanged(t))}</button>`).join('');
 h+=`<button class="tab ${!searching&&activeTab==='auto'?'active':''}" data-tab="auto" title="フォーム設定にない項目。値の書き方から入力欄を自動で選びます">自動検出 <span class="tab-count">${auto.length}</span>${tabBadge(autoChanged)}</button>`;
 h+=`<button class="tab ${!searching&&activeTab==='yaml'?'active':''}" data-tab="yaml">YAML</button>`;
 $('sectionTabs').innerHTML=h;
 const c=current();
 $('editorTitle').textContent=editorMode==='train'?'列車プロパティ':`車両プロパティ（${selectedCart+1}両目）${isNewCart(c)?' · 新規':''}`;
 $('editorSubtitle').textContent=editorMode==='train'?'編成全体に適用される設定':'選択中の車両に適用される設定';
 $('deleteCartBtn').style.display=editorMode==='train'?'none':'';
}
function renderSchemaTab(tab,withGroups=true){
 let h='',pendingGroup=null;
 for(const f of tab.fields||[]){
  if(f.group&&!f.key){pendingGroup=f.group;continue}
  if(!whenOk(f))continue;
  const fd={...f,path:toPath(f.key)};
  if(!visible(f.label,fd.path,f.desc))continue;
  if(pendingGroup&&withGroups){h+=`<div class="group-head">${esc(pendingGroup)}</div>`}
  pendingGroup=null;
  h+=renderField(fd);
 }
 return h;
}
function renderAutoTab(){
 const list=uncovered();
 const body=list.map(e=>renderAuto(e.path,e.value)).join('');
 const gid=reg({path:[],auto:true,type:'object'});
 const head=`<div class="notice">フォーム設定（Json/schema.json）にない項目です。YAMLでの書き方に合わせて、ON/OFF・数値・文字列・リスト・入れ子のグループで表示します。</div>`;
 return head+`<div class="field-grid">${body||'<div class="empty-state">'+(list.length?'条件に合う項目がありません':'フォーム設定にない項目はありません')+'</div>'}<div class="group-actions"><button class="btn small" data-act="addkey" data-f="${gid}">＋ 項目を追加</button></div></div>`;
}
function highlightYaml(text){
 return esc(text).split('\n').map(line=>line
  .replace(/^(\s*(?:- )?)([^:#\s][^:]*?)(:)(?=\s|$)/,'$1<span class="y-key">$2</span>$3')
  .replace(/(:\s|- )(true|false)$/,'$1<span class="y-bool">$2</span>')
  .replace(/(:\s|- )(-?[\d.]+(?:e[-+]?\d+)?)$/i,'$1<span class="y-num">$2</span>')
  .replace(/(:\s|- )(null|~)$/,'$1<span class="y-null">$2</span>')
 ).join('\n');
}
function renderYamlTab(){
 const obj=stripUid(current());
 if(editorMode==='train')obj.carts=`（${train.carts.length}両分・エキスポートで出力）`;
 const text=window.jsyaml?jsyaml.dump(obj,{lineWidth:-1,noRefs:true}):stringifyYaml(obj);
 return `<div class="yaml-head"><span class="hint">${editorMode==='train'?'列車全体':`${selectedCart+1}両目`}のYAML（読み取り専用）</span><button class="btn small" data-act="copyyaml">コピー</button></div><pre class="yaml-view" id="yamlView">${highlightYaml(text)}</pre>`;
}
function renderEditor(){
 fieldReg=[];
 const p=$('properties');
 if(editorMode==='cart'&&!train.carts[selectedCart]){renderTabs();p.innerHTML='<div class="empty-state">車両を選択してください。</div>';return}
 if(activeTab!=='auto'&&activeTab!=='yaml'&&!modeSchema().tabs.some(t=>t.id===activeTab))activeTab=modeSchema().tabs[0]?.id||'auto';
 renderTabs();
 const scroll=p.scrollTop;
 let html='';
 if(viewOpts.search.trim()){
  // 検索中は全タブから該当項目を集めて表示
  for(const t of modeSchema().tabs){const h=renderSchemaTab(t,false);if(h)html+=`<div class="search-head">${esc(t.label)}</div><div class="field-grid">${h}</div>`}
  const a=uncovered().map(e=>renderAuto(e.path,e.value)).join('');
  if(a)html+=`<div class="search-head">自動検出</div><div class="field-grid">${a}</div>`;
  if(!html)html=`<div class="empty-state">「${esc(viewOpts.search)}」に一致する項目はありません</div>`;
 }else if(activeTab==='auto')html=renderAutoTab();
 else if(activeTab==='yaml')html=renderYamlTab();
 else{
  const tab=modeSchema().tabs.find(t=>t.id===activeTab);
  const h=renderSchemaTab(tab);
  html=`<div class="field-grid">${h||`<div class="empty-state">${viewOpts.onlySet||viewOpts.onlyChanged?'条件に合う項目がありません':'項目がありません'}</div>`}</div>`;
 }
 p.innerHTML=html;p.scrollTop=scroll;
}

// ---- 入力の反映 ----
function afterChange(el,f){
 // 入力中は再描画せず、その欄の状態表示だけ更新する
 const w=el.closest('[data-wrap]');
 if(w){w.classList.toggle('unset',pathGet(current(),f.path)===undefined);w.classList.toggle('changed',isChanged(f.path))}
 renderTrack();renderTabs();renderChangeCount();
}
function commit(f,value){
 if(value===undefined)pathDel(current(),f.path);else pathSet(current(),f.path,value);
}
function onFieldInput(e){
 const el=e.target,f=fieldReg[el.dataset.f];if(!f)return;
 const act=el.dataset.act;
 if(act==='text'&&e.type==='input'){
  snap(selectedCart+editorMode+pathStr(f.path));
  commit(f,el.value===''?undefined:el.value);afterChange(el,f);
 }else if(act==='range'&&e.type==='input'){
  snap(selectedCart+editorMode+pathStr(f.path));
  const n=Number(el.value);commit(f,n);
  const num=el.closest('.range-row').querySelector('[data-act="num"]');if(num)num.value=n;
  afterChange(el,f);
 }else if(act==='num'&&e.type==='change'){
  snap(selectedCart+editorMode+pathStr(f.path));
  if(el.value===''){commit(f,undefined);renderAll();return}
  const n=Number(el.value);if(!Number.isFinite(n))return;
  commit(f,n);renderAll();
 }else if(act==='bool'&&e.type==='change'){
  snap();commit(f,el.checked);renderAll();
 }
}
function onFieldClick(e){
 const t=e.target.closest('[data-tab]');
 if(t){activeTab=t.dataset.tab;if(viewOpts.search){viewOpts.search='';$('propSearch').value=''}renderEditor();return}
 const el=e.target.closest('[data-act]');if(!el)return;
 const act=el.dataset.act,f=fieldReg[el.dataset.f];
 if(act==='copyyaml'){navigator.clipboard?.writeText($('yamlView').textContent).then(()=>toast('コピーしました'),()=>toast('コピーできませんでした'));return}
 if(!f)return;
 if(act==='reset'){e.preventDefault();e.stopPropagation();snap();pathDel(current(),f.path);renderAll()}
 else if(act==='choice')openChoiceDialog(f);
 else if(act==='block')openBlockDialog(f);
 else if(act==='addkey')openAddKeyDialog(f);
 else if(act==='tagdel'){
  snap();const arr=[...(Array.isArray(pathGet(current(),f.path))?pathGet(current(),f.path):[pathGet(current(),f.path)])];
  arr.splice(Number(el.dataset.i),1);
  arr.length?commit(f,arr):commit(f,undefined);renderAll();
 }else if(act==='tagadd'){
  const input=el.parentElement.querySelector('[data-act="taginput"]');let val=input.value.trim();if(!val)return;
  if(f.numeric&&val!==''&&Number.isFinite(Number(val)))val=Number(val);
  snap();let arr=pathGet(current(),f.path);arr=Array.isArray(arr)?[...arr]:arr==null?[]:[arr];arr.push(val);commit(f,arr);
  const ps=pathStr(f.path);renderAll();
  const again=[...$('properties').querySelectorAll('[data-act="taginput"]')].find(x=>pathStr(fieldReg[x.dataset.f].path)===ps);again?.focus();
 }
}
function onFieldKey(e){
 if(e.key==='Enter'&&e.target.dataset?.act==='taginput'){e.preventDefault();e.target.parentElement.querySelector('[data-act="tagadd"]')?.click()}
}
function onGroupToggle(e){
 const d=e.target;if(!d.matches?.('details[data-group]'))return;
 const ps=d.dataset.group;
 if(d.open===openGroups.has(ps))return;
 d.open?openGroups.add(ps):openGroups.delete(ps);
 if(d.open&&!d.querySelector('.field-grid').children.length)renderEditor();
}
function wireEditor(){
 const root=$('properties');
 root.addEventListener('input',onFieldInput);root.addEventListener('change',onFieldInput);
 root.addEventListener('click',onFieldClick);root.addEventListener('keydown',onFieldKey);
 root.addEventListener('toggle',onGroupToggle,true);
 $('sectionTabs').addEventListener('click',onFieldClick);
 const s=$('propSearch');
 s.addEventListener('input',()=>{viewOpts.search=s.value;renderEditor()});
 s.addEventListener('keydown',e=>{if(e.key==='Escape'&&s.value){e.stopPropagation();s.value='';viewOpts.search='';renderEditor()}});
 for(const [id,k] of [['optOnlySet','onlySet'],['optOnlyChanged','onlyChanged'],['optShowKeys','showKeys'],['optShowDesc','showDesc']]){
  const c=$(id);c.checked=!!viewOpts[k];
  c.addEventListener('change',()=>{viewOpts[k]=c.checked;saveView();renderEditor()});
 }
}
