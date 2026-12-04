// YAML の読み込み・書き出し（js-yaml 優先、無ければ簡易パーサー）
function parseScalar(s){s=s.trim();if(s==='')return null;if(s==='[]')return [];if(s==='{}')return {};if(s==='true')return true;if(s==='false')return false;if(s==='null'||s==='~')return null;if((s[0]==='"'&&s.at(-1)==='"')||(s[0]==="'"&&s.at(-1)==="'")){let v=s.slice(1,-1);return s[0]==='"'?JSON.parse(s):v.replace(/''/g,"'")};if(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(s))return Number(s);if(s.startsWith('[')&&s.endsWith(']')){const inner=s.slice(1,-1).trim();if(!inner)return [];return splitInline(inner).map(parseScalar)}return s}
function splitInline(s){let out=[],cur='',q=null,depth=0;for(let i=0;i<s.length;i++){let c=s[i];if(q){cur+=c;if(c===q&&(q==='"'||s[i-1]!=="\\"))q=null}else if(c==='"'||c==="'"){q=c;cur+=c}else if(c==='['||c==='{'){depth++;cur+=c}else if(c===']'||c==='}'){depth--;cur+=c}else if(c===','&&depth===0){out.push(cur.trim());cur=''}else cur+=c}if(cur.trim())out.push(cur.trim());return out}
function parseYaml(text){text=text.replace(/^\uFEFF/,'').replace(/^\s*<\?php\s*/,'').replace(/\s*\?>\s*$/,'');const lines=text.split(/\r?\n/).map((raw,n)=>({raw,n,indent:(raw.match(/^ */)||[''])[0].length,body:raw.trim()})).filter(x=>x.body&&!x.body.startsWith('#')&&x.body!=='---'&&x.body!=='...');let i=0;function block(indent){if(i>=lines.length)return {};const isSeq=lines[i].indent===indent&&lines[i].body.startsWith('- ');let out=isSeq?[]:{};while(i<lines.length&&lines[i].indent===indent){let line=lines[i];if(isSeq){if(!line.body.startsWith('- '))break;let val=line.body.slice(2).trim();i++;if(!val){if(i<lines.length&&lines[i].indent>indent)out.push(block(lines[i].indent));else out.push(null)}else if(/^([^:]+):(?:\s|$)/.test(val)){let obj={};let m=val.match(/^([^:]+):(?:\s*(.*))?$/);let key=m[1].trim(),v=m[2]||'';if(v)obj[key]=parseScalar(v);else if(i<lines.length&&lines[i].indent>indent+2)obj[key]=block(lines[i].indent);else obj[key]=null;while(i<lines.length&&lines[i].indent>indent){let subIndent=lines[i].indent;if(subIndent<=indent)break;const sub=block(subIndent);if(sub&&typeof sub==='object'&&!Array.isArray(sub))Object.assign(obj,sub);else break}out.push(obj)}else out.push(parseScalar(val))}else{const m=line.body.match(/^([^:]+):(?:\s*(.*))?$/);if(!m)throw new Error(`${line.n+1}行目を解析できません: ${line.body}`);const key=m[1].trim(),v=m[2]??'';i++;if(v.trim())out[key]=parseScalar(v);else if(i<lines.length&&lines[i].indent>indent)out[key]=block(lines[i].indent);else out[key]=null}}return out}if(!lines.length)return {};const root=block(lines[0].indent);return root}
function normalizeTrain(obj){if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error('YAMLの最上位がオブジェクトではありません');if(!obj.carts||typeof obj.carts!=='object')obj.carts={};let carts=Array.isArray(obj.carts)?obj.carts:Object.keys(obj.carts).sort((a,b)=>Number(a)-Number(b)).map(k=>obj.carts[k]);obj.carts=carts.map(c=>c&&typeof c==='object'?c:{});return obj}
function readYaml(text){text=text.replace(/^\uFEFF/,'').replace(/<\?php/gi,'').replace(/\?>/g,'');if(!text.trim())throw new Error('データが空です');let root=window.jsyaml?jsyaml.load(text):parseYaml(text),wrap=null;if(root&&typeof root==='object'&&!Array.isArray(root)&&!('carts' in root)){const ks=Object.keys(root);if(ks.length===1&&root[ks[0]]&&typeof root[ks[0]]==='object'&&'carts' in root[ks[0]]){wrap=ks[0];root=root[wrap]}}return {root,wrap}}
function yamlScalar(value){
 if(value===null)return 'null';
 if(typeof value==='boolean')return value?'true':'false';
 if(typeof value==='number')return Number.isFinite(value)?String(value):'null';
 const str=String(value);
 const needsQuote=str===''||/^(?:true|false|null|~|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)$/i.test(str)||/^(?:[-?:,\[\]{}#&*!|>'"%@`]|\s)|\s$|:\s|\s#/.test(str)||/[\r\n]/.test(str);
 return needsQuote?JSON.stringify(str):str;
}
function stringifyYaml(value,indent=0,keyHint=''){
 const pad=' '.repeat(indent);
 if(value===null||typeof value!=='object')return pad+yamlScalar(value);
 if(Array.isArray(value)){
  if(!value.length)return pad+'[]';
  return value.map(item=>{
   if(item&&typeof item==='object'){
    const nested=stringifyYaml(item,indent+2);
    return pad+'- '+(Array.isArray(item)?'': '')+'\n'+nested;
   }
   return pad+'- '+yamlScalar(item);
  }).join('\n');
 }
 const entries=Object.entries(value);
 if(!entries.length)return pad+'{}';
 return entries.map(([key,val])=>{
  const k=/^[A-Za-z0-9_.-]+$/.test(key)?key:JSON.stringify(key);
  if(val&&typeof val==='object'&&!(Array.isArray(val)&&val.length===0)&&Object.keys(val).length!==0){
   return pad+k+':\n'+stringifyYaml(val,indent+2,key);
  }
  if(Array.isArray(val)&&val.length===0)return pad+k+': []';
  if(val&&typeof val==='object'&&!Array.isArray(val)&&Object.keys(val).length===0)return pad+k+': {}';
  return pad+k+': '+yamlScalar(val);
 }).join('\n');
}
function exportYamlText(){
 const clean=stripUid(train);const output={...clean,carts:Object.fromEntries((clean.carts||[]).map((cart,index)=>[String(index),cart]))};
 const doc=wrapKey?{[wrapKey]:output}:output;
 if(window.jsyaml)return jsyaml.dump(doc,{lineWidth:-1,noRefs:true}).replace(/^(\s*)'(\d+)':/gm,'$1$2:');
 return stringifyYaml(doc)+'\n';
}
