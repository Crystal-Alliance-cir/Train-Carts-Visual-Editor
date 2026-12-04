// 状態管理・共通ユーティリティ
// Json/ から読み込むデータ（main.js の boot() で設定）
let woolBlocks=[], entityTypes=[], collisionOptions=[], choiceOptions={}, templates={}, iconCache={}, schema={}, keyLabels={};
let train = null, selectedCart = 0, editorMode = 'cart', activeTab = 'basic', dialogState = null, dragIndex = null;
let originalTrain = null;           // 読み込み直後の内容（変更の比較用）
let uidSeq = 0;                     // 車両を並べ替えても元の車両と比べられるように付ける内部ID
const UID = '__uid';
const $ = id => document.getElementById(id);
let wrapKey=null,undoStack=[],lastSnapKey='',lastSnapT=0;

function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2200)}
function snap(key){
 if(!train)return;
 const now=Date.now();
 if(key&&key===lastSnapKey&&now-lastSnapT<800){lastSnapT=now;return}
 lastSnapKey=key||'';lastSnapT=now;
 undoStack.push(JSON.stringify({train,selectedCart,editorMode}));
 if(undoStack.length>80)undoStack.shift();
 $('undoBtn').disabled=false;
}
function undo(){const u=undoStack.pop();if(!u)return;({train,selectedCart,editorMode}=JSON.parse(u));lastSnapKey='';$('undoBtn').disabled=!undoStack.length;renderAll()}

// パスは "wait.distance" のような文字列か、["data","foo.bar"] のような配列
const toPath = p => Array.isArray(p) ? p : String(p).split('.');
const pathStr = p => toPath(p).join('.');
function pathGet(obj,path){return toPath(path).reduce((v,k)=>v==null?undefined:v[k],obj)}
function pathSet(obj,path,value){
 const parts=toPath(path);let cur=obj;
 for(let i=0;i<parts.length-1;i++){
  const k=parts[i];
  if(cur[k]==null||typeof cur[k]!=='object')cur[k]={};
  cur=cur[k];
 }
 cur[parts.at(-1)]=value;
}
function pathDel(obj,path){
 const parts=toPath(path);const st=[];let cur=obj;
 for(const k of parts.slice(0,-1)){if(cur?.[k]==null)return;st.push([cur,k]);cur=cur[k]}
 if(Array.isArray(cur))cur.splice(Number(parts.at(-1)),1);else delete cur[parts.at(-1)];
 // 空になった親オブジェクトも消す（配列は残す）
 for(let i=st.length-1;i>=0;i--){const [p,k]=st[i];if(p[k]&&typeof p[k]==='object'&&!Array.isArray(p[k])&&!Object.keys(p[k]).length)delete p[k];else break}
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function current(){return editorMode==='train'?train:train.carts[selectedCart]}

// 内部IDを除いたコピー（書き出し・比較用）
function stripUid(v){return JSON.parse(JSON.stringify(v,(k,x)=>k===UID?undefined:x))}
function sameJson(a,b){return JSON.stringify(a,(k,x)=>k===UID?undefined:x)===JSON.stringify(b,(k,x)=>k===UID?undefined:x)}
// 比較対象（読み込み時の同じ列車・同じ車両）
function originalOf(obj){
 if(!originalTrain)return undefined;
 if(obj===train)return originalTrain;
 return originalTrain.carts.find(c=>c[UID]===obj?.[UID]);
}
function isNewCart(c){return !!originalTrain&&!originalOf(c)}
function isChanged(path,obj=current()){
 const o=originalOf(obj);
 if(o===undefined)return pathGet(obj,path)!==undefined;
 return !sameJson(pathGet(obj,path),pathGet(o,path));
}
// 2つの値の違いを末端の項目数で数える
function diffCount(a,b){
 const isObj=v=>v&&typeof v==='object';
 if(isObj(a)&&isObj(b)&&Array.isArray(a)===Array.isArray(b)){
  let n=0;const ks=new Set([...Object.keys(a),...Object.keys(b)]);ks.delete(UID);
  for(const k of ks)n+=diffCount(a[k],b[k]);return n;
 }
 return sameJson(a,b)?0:1;
}
function totalChanges(){
 if(!train||!originalTrain)return 0;
 const {carts,...rest}=train;const {carts:oc,...orest}=originalTrain;
 let n=diffCount(rest,orest);
 for(const c of carts){const o=originalOf(c);n+=o?diffCount(c,o):1}
 n+=oc.filter(o=>!carts.some(c=>c[UID]===o[UID])).length;
 if(carts.map(c=>c[UID]).filter(u=>oc.some(o=>o[UID]===u)).join()!==oc.map(o=>o[UID]).filter(u=>carts.some(c=>c[UID]===u)).join())n++;
 return n;
}
