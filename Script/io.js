// インポート・エキスポート・新規作成
// 読み込んだ列車を編集対象にする（車両に内部IDを付け、比較用の元データを保存）
function startEditing(t,status){
 train=t;train.carts.forEach(c=>{c[UID]=++uidSeq});
 originalTrain=JSON.parse(JSON.stringify(train));
 selectedCart=0;editorMode='train';activeTab='basic';undoStack=[];$('undoBtn').disabled=true;openGroups.clear();
 $('loadStatus').textContent=status;renderAll();
}
function loadYaml(text,label){
 try{
  const {root,wrap}=readYaml(text);const parsed=normalizeTrain(root);wrapKey=wrap;
  startEditing(parsed,`読み込み: ${label}`);
  const extra=uncoveredCountAll();
  toast(`${train.carts.length}両の列車を読み込みました${extra?`（フォーム設定にない項目 ${extra}件は「自動検出」に表示）`:''}`);
  return true;
 }catch(e){
  if(e&&e.mark){showMessage('YAMLを読み込めませんでした',`${e.mark.line+1}行目 ${e.mark.column+1}文字目付近: ${e.reason||e.message}`,e.mark.snippet||'');}
  else showMessage('読み込みに失敗しました',e.message||String(e));
  return false;
 }
}
function uncoveredCountAll(){
 const keep=[editorMode,selectedCart];let n=0;
 editorMode='train';n+=uncovered().length;
 editorMode='cart';train.carts.forEach((c,i)=>{selectedCart=i;n+=uncovered().length});
 [editorMode,selectedCart]=keep;return n;
}
function newCart(){return {[UID]:++uidSeq,entityType:'MINECART',soundEnabled:true,displayName:'',data:{}}}
let dlApi=null;if(window.claude?.use)claude.use('downloads').then(d=>{dlApi=d}).catch(()=>{});
async function downloadPhp(){
 const fname=(train.savedName||train.name||'traincarts').replace(/[\\/:*?"<>|]/g,'_')+'.php';
 if(dlApi){try{await dlApi.save({filename:fname,data:exportYamlText()});toast(fname+' を保存しました')}catch(e){toast('保存がキャンセルされました。「コピー」も使えます')}return}
 const blob=new Blob([exportYamlText()],{type:'text/plain;charset=utf-8'});
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=(train.savedName||train.name||'traincarts').replace(/[\\/:*?"<>|]/g,'_')+'.php';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('保存できない環境では「コピー」を使ってください');
}
function openExportDialog(){
 const content=`${templates.exportDialog}`;
 openDialog('エキスポート',content,'閉じる',null);
 $('dialogConfirm').classList.remove('primary');$('dialogConfirm').classList.add('ghost');
 $('yamlExportArea').value=exportYamlText();$('yamlExportArea').addEventListener('click',e=>e.target.select());
 $('copyYamlBtn').addEventListener('click',async()=>{const area=$('yamlExportArea');area.focus();area.select();try{await navigator.clipboard.writeText(area.value);$('copyYamlBtn').textContent='コピー済み'}catch(e){try{document.execCommand('copy');$('copyYamlBtn').textContent='コピー済み'}catch(_){toast('テキストを選択しました。手動でコピーしてください')}}});$('phpExportBtn').addEventListener('click',downloadPhp);setIcons();
}
function newTrain(){const t={name:'新しい列車',displayName:'新しい列車',savedName:'',destination:'',tags:[],carts:[{entityType:'MINECART',soundEnabled:true,displayName:'',data:{}}],wait:{distance:10,delay:2,acceleration:10,deceleration:10,predict:true},banking:{strength:0,smoothness:0},collision:{players:'DEFAULT',misc:'PUSH',train:'CANCEL',block:'DEFAULT'}};wrapKey=null;startEditing(t,'新規列車を作成')}
function openImportDialog(){const content=`${templates.importDialog}`;openDialog('YML / PHP読み込み',content,'YMLを読み込む',()=>{const value=$('yamlPasteArea')?.value??'';if(!value.trim()){toast('YMLデータを貼り付けてください');return false}return loadYaml(value,'貼り付けたYML');});setIcons();$('phpImportBtn').addEventListener('click',()=>$('fileInput').click())}

// 編集中の変更がある場合は確認してから新規作成
function confirmNewTrain(){
 const n=totalChanges();
 if(!train||!n){newTrain();toast('新しい列車を作成しました');return}
 openDialog('新規作成',`<p class="hint" style="font-size:13px">いま編集中の列車には、まだエキスポートしていない可能性のある変更が ${n}件あります。新規作成すると、この内容は破棄されます。</p>`,'破棄して新規作成',()=>{newTrain();toast('新しい列車を作成しました')});
 $('dialogConfirm').classList.remove('primary');$('dialogConfirm').classList.add('danger');
}
