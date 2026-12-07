const $=id=>document.getElementById(id);
const descriptors=FaultEngine.descriptors;
let simulationProfile=MemoryProfiles.current();
const profileConfig=FaultEngine.memoryProfiles[simulationProfile];
const settingsKey=MemoryProfiles.key("simulator-settings",simulationProfile);
let priority=moveConditionalFaultsLast([...profileConfig.faults]),selected=new Set(profileConfig.defaults),synthesis=null,chosen=null,requestId=0;
const pending=new Map();
const worker=new Worker("fault-worker.js?v=2.40.0");
worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;if(data.event==="progress"){p.onProgress?.(data.progress);return}pending.delete(data.id);data.ok?p.resolve(data.result):p.reject(new Error(data.error))};
worker.onerror=error=>setStatus(`Worker 錯誤：${error.message}`,"error");
function callWorker(type,payload,onProgress){return new Promise((resolve,reject)=>{const id=++requestId;pending.set(id,{resolve,reject,onProgress});worker.postMessage({id,type,payload:{...payload,profile:typeof simulationProfile==="undefined"?undefined:simulationProfile}})})}
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>Number(n||0).toLocaleString();
let analysisMode="search";
const descriptorStorageKey=MemoryProfiles.key("descriptor-overrides",simulationProfile);
let descriptorOverrides={},editingDescriptorId=null;
let faultReplay={frames:[],index:0,timer:null,variant:null,roles:null};
let faultOverviewReplays={},faultOverviewTick=0;
let faultReplayAddresses=[0];
let marchMemoryReplay=[];
let profileInitialized=false;
function applyMemoryProfile(profile){
  MemoryProfiles.set(profile);MemoryProfiles.links(profile);
  $("simMemoryProfile").value=profile;
  refreshWomLabels();
  $("simProfileNote").textContent=profileConfig.note;
  $("simProfileSources").innerHTML=MemoryProfiles.sources(profile);
  $("faultProfileSummary").textContent=`${profileConfig.name} 可選 ${profileConfig.faults.length} 類；每類旁標示用途，僅勾選項目納入 coverage。排序越上方越優先。`;
  document.querySelectorAll('[data-profile-name]').forEach(e=>e.textContent=profileConfig.name);
  fixedAlgorithms.forEach(a=>{const input=$("existing"+a.id),allowed=profile!=="sram"||a.id==="MarchC";input.closest("label").hidden=!allowed;if(!allowed)input.checked=false});
  if(profile==="sram"&&!localStorage.getItem(settingsKey)){
    document.querySelector('input[name="analysisMode"][value="existing"]').checked=true;
    $("existingMarchC").checked=true;
  }
  $("simMemoryProfile").onchange=()=>{
    if(pending.size){$("simMemoryProfile").value=simulationProfile;return}
    saveSettings();MemoryProfiles.set($("simMemoryProfile").value);
    const url=new URL(location.href);url.searchParams.set("profile",$("simMemoryProfile").value);location.href=url.href;
  };
}
try{descriptorOverrides=JSON.parse(localStorage.getItem(descriptorStorageKey))||{}}catch{descriptorOverrides={}}
const descriptorTemplates={
  SAF:`# SA0\nAGR := W1\nSPT := @\nVTM := R1\nRCV := W0\n\n# SA1\nAGR := W0\nSPT := @\nVTM := R0\nRCV := W1`,
  TF:`# TF0to1\nAGR := UTR\nSPT := @\nVTM := R1\nRCV := W0\n\n# TF1to0\nAGR := DTR\nSPT := @\nVTM := R0\nRCV := W1`,
  RDF:`# RDF0\nAGR := R0\nSPT := @\nVTM := SAME(R0)\nRCV := W0, W1\n\n# RDF1\nAGR := R1\nSPT := @\nVTM := SAME(R1)\nRCV := W0, W1`,
  AF:`# AF_ALIAS_W0\nAGR := W0\nSPT := #\nVTM := R1\nRCV := W1\n\n# AF_ALIAS_W1\nAGR := W1\nSPT := #\nVTM := R0\nRCV := W0`,
  CFwd:`# CFwd_UTR_V0\nAGR := UTR\nSPT := *\nVTM := R0\nRCV := W0, W1\n\n# CFwd_UTR_V1\nAGR := UTR\nSPT := *\nVTM := R1\nRCV := W0, W1\n\n# CFwd_DTR_V0\nAGR := DTR\nSPT := *\nVTM := R0\nRCV := W0, W1\n\n# CFwd_DTR_V1\nAGR := DTR\nSPT := *\nVTM := R1\nRCV := W0, W1`,
  CFst:`# CFst_A0_V1\nAGR := R0\nSPT := *\nVTM := R1\nRCV := W0, W1\n\n# CFst_A1_V0\nAGR := R1\nSPT := *\nVTM := R0\nRCV := W0, W1`,
  CFid:`# CFid_UTR_F0\nAGR := UTR\nSPT := *\nVTM := R1\nRCV := W0, W1\n\n# CFid_DTR_F1\nAGR := DTR\nSPT := *\nVTM := R0\nRCV := W0, W1`,
  CFin:`# CFin_UTR\nAGR := UTR\nSPT := *\nVTM := R0, R1\nRCV := W0, W1\n\n# CFin_DTR\nAGR := DTR\nSPT := *\nVTM := R0, R1\nRCV := W0, W1`,
  WDF:`# WDF0\nAGR := NW0\nSPT := @\nVTM := R0\nRCV := W1\n\n# WDF1\nAGR := NW1\nSPT := @\nVTM := R1\nRCV := W0`,
  IRF:`# IRF0\nAGR := R0\nSPT := @\nVTM := R0\nRCV := W0, W1\n\n# IRF1\nAGR := R1\nSPT := @\nVTM := R1\nRCV := W0, W1`,
  DRF:`# DRDF0\nAGR := R0\nSPT := @\nVTM := NEXT(R0)\nRCV := W0, W1\n\n# DRDF1\nAGR := R1\nSPT := @\nVTM := NEXT(R1)\nRCV := W0, W1`,
  dIRF:`# dIRF0x4\nAGR := R0x4\nSPT := @\nVTM := R0\nRCV := W0, W1\n\n# dIRF1x4\nAGR := R1x4\nSPT := @\nVTM := R1\nRCV := W0, W1`,
  dRDF:`# dRDF0x2\nAGR := R0x2\nSPT := @\nVTM := R0\nRCV := W0, W1\n\n# dRDF1x2\nAGR := R1x2\nSPT := @\nVTM := R1\nRCV := W0, W1`,
  dTF:`# dTF0to1\nAGR := UTR+PRE\nSPT := @\nVTM := R1\nRCV := W0\n\n# dTF1to0\nAGR := DTR+PRE\nSPT := @\nVTM := R0\nRCV := W1`,
  RTF:`# RTF0\nAGR := IDLE0\nSPT := @\nVTM := R0\nRCV := W0, W1\n\n# RTF1\nAGR := IDLE1\nSPT := @\nVTM := R1\nRCV := W0, W1`,
  TRDF:`# TRDF0\nAGR := R0\nSPT := @\nVTM := R0\nRCV := W0, W1\n\n# TRDF1\nAGR := R1\nSPT := @\nVTM := R1\nRCV := W0, W1`,
  TWF:`# TWF0to1\nAGR := UTR\nSPT := @\nVTM := R1\nRCV := W0\n\n# TWF1to0\nAGR := DTR\nSPT := @\nVTM := R0\nRCV := W1`,
  SWF:`# SWF0to1\nAGR := WS1\nSPT := @\nVTM := R1\nRCV := W0\n\n# SWF1to0\nAGR := WS0\nSPT := @\nVTM := R0\nRCV := W1`
};
function parseDescriptorCondition(token,lineNumber){
  let value=token.trim().toUpperCase();if(!value||value==="-")return null;
  let timing="any";const timed=value.match(/^(NEXT|SAME)\((.+)\)$/);if(timed){timing=timed[1].toLowerCase();value=timed[2].trim()}
  const predecessor=value.endsWith("+PRE");if(predecessor)value=value.slice(0,-4);
  let repeat=1;const repeated=value.match(/^(R[01])X(\d+)$/);if(repeated){value=repeated[1];repeat=Number(repeated[2])}
  const allowed=["R0","R1","W0","W1","WS0","WS1","UTR","DTR","NW0","NW1","IDLE0","IDLE1","*"];
  if(!allowed.includes(value))throw new Error(`第 ${lineNumber} 行：不支援的 operation flag「${token.trim()}」`);
  if(!Number.isInteger(repeat)||repeat<1||repeat>100)throw new Error(`第 ${lineNumber} 行：repeat 必須為 1–100`);
  return {flag:value,repeat,predecessor,timing};
}
// Update locations only, backing up custom descriptors before migrating them.
for(const id of ["CFwd","CFst","CFid","CFin"]){
  descriptorTemplates[id]=descriptorTemplates[id].replace(/SPT := \*/g,"SPT := #");
  const custom=descriptorOverrides[id];
  if(custom?.ramsesVariants?.some(variant=>variant.suspect==="*")){
    const backupKey=descriptorStorageKey+"-before-address-coupling";
    if(!localStorage.getItem(backupKey))localStorage.setItem(backupKey,JSON.stringify(descriptorOverrides));
    custom.ramsesVariants=custom.ramsesVariants.map(variant=>({...variant,suspect:variant.suspect==="*"?"#":variant.suspect}));
    if(custom.sourceText)custom.sourceText=custom.sourceText.replace(/(^\s*SPT\s*:=\s*)\*/gm,"$1#");
    custom.relation="adjacent_address";
    localStorage.setItem(descriptorStorageKey,JSON.stringify(descriptorOverrides));
  }
}
function parseDescriptorSource(source){
  const variants=[];let current=null;
  source.split(/\r?\n/).forEach((raw,index)=>{const line=raw.replace(/\/\*.*?\*\//g,"").trim();if(!line)return;if(line.startsWith("#")){if(current)variants.push(current);const id=line.slice(1).trim();if(!id)throw new Error(`第 ${index+1} 行：# 後面需要 variant 名稱`);current={id,fields:{}};return}if(!current)throw new Error(`第 ${index+1} 行：請先用 # 建立 variant`);const match=line.match(/^(AGR|SPT|VTM|RCV)\s*:=\s*(.+)$/i);if(!match)throw new Error(`第 ${index+1} 行：格式必須是 AGR／SPT／VTM／RCV := value`);current.fields[match[1].toUpperCase()]={value:match[2].trim(),line:index+1}});if(current)variants.push(current);
  if(!variants.length)throw new Error("至少需要一個 # variant");
  return variants.map(block=>{for(const field of ["AGR","SPT","VTM","RCV"])if(!block.fields[field])throw new Error(`${block.id} 缺少 ${field}`);const suspect=block.fields.SPT.value;if(!["@","*","#"].includes(suspect))throw new Error(`${block.id}：SPT 只能是 @、* 或 #`);const conditions=field=>block.fields[field].value.split(",").map(token=>parseDescriptorCondition(token,block.fields[field].line)).filter(Boolean);const agr=conditions("AGR"),vtm=conditions("VTM"),rcv=conditions("RCV");if(!agr.length||!vtm.length)throw new Error(`${block.id}：AGR 與 VTM 不可為空`);return {id:block.id,suspect,agr,vtm,rcv}});
}
function descriptorOverridesPayload(){return FaultEngine.profileOverrides(simulationProfile,descriptorOverrides)}
function activeDescriptor(id){const base=descriptors.find(descriptor=>descriptor.id===id),overrides=descriptorOverridesPayload();return overrides[id]?{...base,...overrides[id]}:base}
function invalidateResults(){WomView.render($("simWomReport"),null);synthesis=null;chosen=null;$("coverageOverall").innerHTML="<strong>—</strong><small>尚未計算</small>";$("coverageFoot").innerHTML="";$("searchProgress").hidden=true;$("candidateList").innerHTML="";$("selectedSequence").innerHTML='<p class="empty-state">Descriptor 已變更，請重新執行分析。</p>';$("faultChartGrid").innerHTML='<p class="empty-state">Descriptor 已變更，請重新計算 coverage。</p>';$("simulateBtn").disabled=true;$("useBuilderBtn").disabled=true;resetFaultReplay()}
function openDescriptorEditor(id){if(simulationProfile==="sram"&&id==="CFst"){setStatus("CFst 為持續 state-coupling 模型，目前文字語法無法等價表達，保留內建模型。","ready");return}editingDescriptorId=id;const descriptor=activeDescriptor(id);$("descriptorEditorTitle").textContent=`${id} · ${descriptor.name}`;$("descriptorSource").value=descriptorOverrides[id]?.sourceText||descriptorTemplates[id]||"";$("descriptorEditor").hidden=false;$("descriptorEditorStatus").textContent=descriptorOverrides[id]?"目前使用自訂 RAMSES descriptor":"目前使用內建 physical fault model；儲存後改用此 RAMSES descriptor";$("descriptorEditor").scrollIntoView({behavior:"smooth",block:"nearest"})}
function saveDescriptorEditor(){try{const sourceText=$("descriptorSource").value.trim(),ramsesVariants=parseDescriptorSource(sourceText),base=descriptors.find(descriptor=>descriptor.id===editingDescriptorId);descriptorOverrides[editingDescriptorId]={name:base.name,description:base.description,category:base.category,supported:true,sourceText,ramsesVariants};localStorage.setItem(descriptorStorageKey,JSON.stringify(descriptorOverrides));$("descriptorEditorStatus").textContent=`已儲存 ${ramsesVariants.length} 個 variant；下次搜尋會使用新定義`;invalidateResults();renderPriority();updateAutoLimit()}catch(error){$("descriptorEditorStatus").textContent=error.message}}
function resetDescriptorEditor(){if(!editingDescriptorId)return;delete descriptorOverrides[editingDescriptorId];localStorage.setItem(descriptorStorageKey,JSON.stringify(descriptorOverrides));$("descriptorSource").value=descriptorTemplates[editingDescriptorId]||"";$("descriptorEditorStatus").textContent="已還原內建 physical fault model";invalidateResults();renderPriority();updateAutoLimit()}
const marchElement=(direction,operations)=>({direction,operations:operations.map(([kind,pattern])=>({kind,pattern}))});
const fixedAlgorithms=[
  {id:"Wom26",name:"WOM March 26N",sequence:[marchElement("up",[["w","00"]]),marchElement("up",[["r","00"],["w","11"],["r","11"]]),marchElement("down",[["r","11"],["w","00"],["r","00"]]),marchElement("down",[["r","00"],["w","11"],["r","11"]]),marchElement("down",[["r","11"],["w","00"]]),marchElement("up",[["r","00"]]),marchElement("up",[["r","00"],["w","01"],["r","01"]]),marchElement("up",[["r","01"],["w","10"],["r","10"]]),marchElement("down",[["r","10"],["w","01"],["r","01"]]),marchElement("down",[["r","01"],["w","11"],["r","11"]]),marchElement("up",[["r","11"]])]},
  {id:"Dirf14",name:"dIRF March 14N",sequence:[marchElement("up",[["w","0"]]),marchElement("up",[["r","0"],["w","1"],["r","1"],["r","1"],["r","1"],["r","1"]]),marchElement("down",[["r","1"],["w","0"],["r","0"],["r","0"],["r","0"],["r","0"]]),marchElement("down",[["r","0"]])]},
  {id:"MarchC",name:"March C− 10N",sequence:[marchElement("up",[["w","0"]]),marchElement("up",[["r","0"],["w","1"]]),marchElement("up",[["r","1"],["w","0"]]),marchElement("down",[["r","0"],["w","1"]]),marchElement("down",[["r","1"],["w","0"]]),marchElement("up",[["r","0"]])]},
  {id:"MarchCM",name:"March CM 7N",sequence:[marchElement("up",[["w","1"],["w","0"],["r","0"],["w","1"],["w","1"],["r","1"],["r","1"]])]}
];
function activeFixedAlgorithms(){return fixedAlgorithms.map(a=>{const mode=$("simWomMode").value,width=+$("simWidth").value,w=a.id==="Wom26"?FaultEngine.wom({dataWidth:width,mode}):FaultEngine.wordMarch({sequence:a.sequence,dataWidth:width,mode,name:a.name});return {...a,name:w.name,sequence:w.elements,baseSequence:a.sequence,wordOriented:mode!=="legacy",womMode:mode}})}
function selectedFixedAlgorithms(){return activeFixedAlgorithms().filter(algorithm=>$("existing"+algorithm.id).checked).map(algorithm=>({...algorithm,sequence:algorithm.sequence.map(element=>({direction:element.direction,operations:element.operations.map(operation=>({...operation}))}))}))}
function setStatus(text,state="ready"){$("workerStatus").className=`worker-status ${state}`;$('workerStatus').querySelector("span").textContent=text}
function saveSettings(){localStorage.setItem(settingsKey,JSON.stringify({depth:+$("simDepth").value,width:+$("simWidth").value,budget:+$("simBudget").value,attempts:+$("simAttempts").value,womSchema:1,beamLimitSchema:1,prioritySchema:4,priority,selected:[...selected],analysisMode,existing:Object.fromEntries(fixedAlgorithms.map(algorithm=>[algorithm.id,{selected:$("existing"+algorithm.id).checked}]))}))}
function moveConditionalFaultsLast(ids){const tail=["RTF","TRDF","TWF","SWF"];return [...ids.filter(id=>!tail.includes(id)),...tail.filter(id=>ids.includes(id))]}
function loadSettings(){try{const s=JSON.parse(localStorage.getItem(settingsKey));if(!s)return;const schema=Number(s.prioritySchema||0);if(schema<4&&(!s.attempts||Number(s.attempts)===60))s.attempts=200;$("simDepth").value=s.depth||256;$("simWidth").value=s.width||32;$("simBudget").value=s.womSchema?(s.budget||100):Math.min(100,(s.budget||12)+FaultEngine.wom({dataWidth:+$("simWidth").value,mode:$("simWomMode").value}).usedN-13);$("simAttempts").value=s.attempts||200;analysisMode=s.analysisMode==="existing"?"existing":"search";document.querySelector(`input[name="analysisMode"][value="${analysisMode}"]`).checked=true;fixedAlgorithms.forEach(algorithm=>{const saved=s.existing?.[algorithm.id];if(saved)$("existing"+algorithm.id).checked=Boolean(saved.selected)});const previousPriority=Array.isArray(s.priority)?s.priority:[];if(previousPriority.length)priority=[...previousPriority.filter(id=>profileConfig.faults.includes(id)),...profileConfig.faults.filter(id=>!previousPriority.includes(id))];if(schema<3)priority=moveConditionalFaultsLast(priority);if(Array.isArray(s.selected)){selected=new Set(s.selected);profileConfig.defaults.filter(id=>!previousPriority.includes(id)).forEach(id=>selected.add(id))}delete s.relation;s.prioritySchema=4;s.priority=priority;s.selected=[...selected];localStorage.setItem(settingsKey,JSON.stringify(s))}catch{}}
function renderAnalysisMode(){
  // Migrate the previously saved 200-candidate setting once; preserve later edits.
  try{if(JSON.parse(localStorage.getItem(settingsKey))?.beamLimitSchema!==1)$("simAttempts").value=16}catch{$("simAttempts").value=16}
  analysisMode=document.querySelector('input[name="analysisMode"]:checked')?.value||"search";$("searchModePanel").hidden=analysisMode!=="search";$("existingModePanel").hidden=analysisMode!=="existing";$("searchBtn").textContent=analysisMode==="search"?"搜尋最快 March":"分析已開發的 March 演算法";$("candidateMeta").textContent=analysisMode==="search"?"尚未搜尋":"尚未分析";saveSettings()
}
function descriptorInstances(d,depth,width,relation){
  if(!d.supported||d.required_operation&&!d.ramsesVariants)return 0;
  const activeRelation=d.ramsesVariants?(d.ramsesVariants.some(variant=>variant.suspect==="#")?"adjacent_address":d.ramsesVariants.some(variant=>variant.suspect==="*")?"same_word_adjacent":"single"):d.relation;
  const maps=activeRelation==="single"?depth*width:activeRelation==="same_word_adjacent"?depth*Math.max(0,width-1)*2:Math.max(0,depth-1)*width*2;
  return maps*(d.ramsesVariants?.length||d.variants?.length||1);
}
function updateAutoLimit(){
  const depth=Number($("simDepth").value),width=Number($("simWidth").value),relation="adjacent_address";
  if(!Number.isInteger(depth)||depth<2||!Number.isInteger(width)||width<2){$("simLimit").value=1;$("simLimitNote").textContent="請先輸入有效的 Memory geometry";return 1}
  const counts=priority.filter(id=>selected.has(id)).map(id=>({id,count:descriptorInstances(activeDescriptor(id),depth,width,relation)}));
  const largest=counts.reduce((best,x)=>x.count>best.count?x:best,{id:"—",count:1});
  $("simLimit").value=largest.count;
  $("simLimitNote").textContent=`${largest.id} 最大需求；依 ${depth.toLocaleString()} × ${width.toLocaleString()} 自動計算`;
  return largest.count;
}
function renderPriority(){
  if(!profileInitialized){profileInitialized=true;priority=priority.filter(id=>profileConfig.faults.includes(id));selected=new Set([...selected].filter(id=>profileConfig.faults.includes(id)));applyMemoryProfile(simulationProfile)}
  $("faultPriorityList").innerHTML=priority.map((id,index)=>{const d=activeDescriptor(id),category=d.category==="dynamic"?"Dynamic":"Static",custom=Boolean(descriptorOverrides[id]);return `<article class="priority-item ${selected.has(id)?"selected":""} ${custom?"custom-descriptor":""}" data-priority-item="${id}"><label><input type="checkbox" data-fault="${id}" ${selected.has(id)?"checked":""}><span><strong>${esc(id)} · ${esc(d.name)}${custom?' <i>自訂</i>':''}</strong><small>${esc(FaultEngine.profileGroup(simulationProfile,id))} · ${category} · ${esc(d.description)}</small></span></label><div><button type="button" class="descriptor-edit-button" data-edit-descriptor="${id}" aria-label="編輯 ${id} descriptor" title="編輯 AGR／SPT／VTM／RCV">✎</button><button type="button" class="drag-handle" data-drag-id="${id}" aria-label="拖曳 ${id} 改變優先序" title="拖曳改變順序">⠿</button><button data-move="up" data-id="${id}" ${index===0?"disabled":""} aria-label="提高 ${id} 優先序">↑</button><button data-move="down" data-id="${id}" ${index===priority.length-1?"disabled":""} aria-label="降低 ${id} 優先序">↓</button></div></article>`}).join("");
  $("faultPriorityList").querySelectorAll("input").forEach(input=>{input.onchange=()=>{input.checked?selected.add(input.dataset.fault):selected.delete(input.dataset.fault);saveSettings();renderPriority()}});
  $("faultPriorityList").querySelectorAll(".descriptor-edit-button").forEach(button=>{button.disabled=simulationProfile==="sram"&&button.dataset.editDescriptor==="CFst";if(button.disabled)button.title="CFst 使用內建持續 state-coupling 模型，文字語法尚不支援"});
  $("faultPriorityList").querySelectorAll("button[data-edit-descriptor]").forEach(button=>button.onclick=()=>openDescriptorEditor(button.dataset.editDescriptor));
  $("faultPriorityList").querySelectorAll("button[data-move]").forEach(button=>button.onclick=()=>{const i=priority.indexOf(button.dataset.id),j=button.dataset.move==="up"?i-1:i+1;[priority[i],priority[j]]=[priority[j],priority[i]];saveSettings();renderPriority()});
  let draggedId=null;
  const clearDrag=()=>$("faultPriorityList").querySelectorAll(".priority-item").forEach(item=>item.classList.remove("dragging","drop-before","drop-after"));
  $("faultPriorityList").querySelectorAll(".drag-handle").forEach(handle=>{
    const item=handle.closest(".priority-item");
    handle.onpointerdown=()=>{item.draggable=true;item.dataset.dragArmed="1"};
    const disarm=()=>{if(!draggedId){item.draggable=false;delete item.dataset.dragArmed}};
    handle.onpointerup=disarm;
    handle.onpointercancel=disarm;
  });
  $("faultPriorityList").querySelectorAll(".priority-item").forEach(item=>{
    item.ondragstart=event=>{if(item.dataset.dragArmed!=="1"){event.preventDefault();return}draggedId=item.dataset.priorityItem;item.classList.add("dragging");event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",draggedId)};
    item.ondragover=event=>{if(!draggedId||draggedId===item.dataset.priorityItem)return;event.preventDefault();clearDrag();document.querySelector(`[data-priority-item="${draggedId}"]`)?.classList.add("dragging");const after=event.clientY>item.getBoundingClientRect().top+item.offsetHeight/2;item.classList.add(after?"drop-after":"drop-before")};
    item.ondrop=event=>{event.preventDefault();if(!draggedId||draggedId===item.dataset.priorityItem)return;const from=priority.indexOf(draggedId),target=priority.indexOf(item.dataset.priorityItem),after=event.clientY>item.getBoundingClientRect().top+item.offsetHeight/2;priority.splice(from,1);let to=priority.indexOf(item.dataset.priorityItem)+(after?1:0);priority.splice(to,0,draggedId);saveSettings();renderPriority()};
    item.ondragend=()=>{item.draggable=false;delete item.dataset.dragArmed;draggedId=null;clearDrag()};
  });
  updateAutoLimit();
}
function validate(){const depth=+$('simDepth').value,width=+$('simWidth').value,budget=+$('simBudget').value,attempts=+$('simAttempts').value;if(!Number.isInteger(depth)||depth<2||depth>65536)throw new Error("Memory depth 必須為 2–65536");if(!Number.isInteger(width)||width<2||width>1024)throw new Error("Data width 必須為 2–1024");if(analysisMode==="search"&&(!Number.isInteger(budget)||budget<1||budget>100))throw new Error("Maximum N 必須為 1–100");if(analysisMode==="search"&&(!Number.isInteger(attempts)||attempts<10||attempts>1000))throw new Error("Pareto resource guard 必須為 10–1000");const faults=priority.filter(id=>selected.has(id));if(!faults.length)throw new Error("至少選擇一種 fault");const algorithms=analysisMode==="existing"?selectedFixedAlgorithms():[];if(analysisMode==="existing"&&!algorithms.length)throw new Error("至少選擇一個已開發的 March 演算法");const limit=updateAutoLimit();return {depth,width,budget,attempts,limit,faults,algorithms,relation:"adjacent_address"}}
const opText=op=>`${op.kind}${op.pattern}`;
function groupedElements(elements){return FaultEngine.groupMarchElements(elements)}
function sequenceText(elements){return groupedElements(elements).map((e,i)=>`M${i} ${e.direction==="down"?"⇓":"⇑"} (${e.operations.map(opText).join(", ")})`).join("; ")}
function renderCandidates(){
  $("candidateMeta").textContent=synthesis.mode==="existing"?`Existing March TAGS · ${synthesis.candidates.length} candidates · ${synthesis.elapsedSeconds.toFixed(3)} s`:`Beam Search · 評估 ${synthesis.evaluatedCandidates.toLocaleString()} 個搜尋候選 · ${synthesis.elapsedSeconds.toFixed(3)} s`;
  $("candidateList").innerHTML=synthesis.candidates.map(c=>`<article class="candidate-card ${chosen&&chosen.rank===c.rank?"chosen":""}"><div class="candidate-score"><small>HYBRID PRIORITY SCORE</small><strong>${c.score.toFixed(1)}%</strong></div><div><h3>${esc(c.name)}</h3><p>${esc(sequenceText(c.elements))}</p><div class="coverage-chips">${Object.entries(c.coverages).map(([id,v])=>{const p=Number(c.descriptorProgress?.[id]);return `<span>${id} D ${v==null?"N/A":`${Number(v).toFixed(0)}%`} · P ${Number.isFinite(p)&&p>=0?`${(p/10).toFixed(0)}%`:"N/A"}</span>`}).join("")}</div></div><button data-rank="${c.rank}" type="button">${chosen&&chosen.rank===c.rank?"已選擇":"選擇"}</button></article>`).join("");
  $("candidateList").querySelectorAll("button").forEach(button=>button.onclick=()=>selectCandidateAndUpdate(Number(button.dataset.rank)));
}
function chooseCandidate(rank){chosen=synthesis.candidates.find(x=>x.rank===rank);WomView.render($("simWomReport"),chosen.womReport||null);renderCandidates();$("selectedSequence").innerHTML=`<div class="sequence-summary"><strong>${esc(chosen.name)}</strong><span>${chosen.usedN}N · detected score ${chosen.score.toFixed(1)}% ${chosen.estimatedCost==null?"":` · 成本 ${chosen.estimatedCost}／address`}</span></div><div class="sequence-elements">${groupedElements(chosen.elements).map((e,i)=>`<article><span>M${i}</span><strong>${e.direction==="down"?"⇓ down":"⇑ up"}</strong><code>${esc(e.operations.map(opText).join(", "))}</code></article>`).join("")}</div>`;$("simulateBtn").disabled=false;$("useBuilderBtn").disabled=false;const {depth,width}=validate();$("fullRunHint").textContent=`將在 ${depth} × ${width} memory 上依序注入。`;prepareFaultReplay()}
async function selectCandidateAndUpdate(rank){try{chooseCandidate(rank);setStatus(`${chosen.name} 已選定，正在更新 Fault Coverage…`,"busy");await simulate(true)}catch{}}
function setBusy(busy,label){$("searchBtn").disabled=busy;$("simulateBtn").disabled=busy||!chosen;document.querySelectorAll(".candidate-card button").forEach(button=>button.disabled=busy);if(busy)setStatus(label,"busy")}
function compareFullGeometry(a,b,faults){const map=result=>Object.fromEntries(result.models.map(model=>[model.id,model.coverage==null?-1:Number(model.coverage)])),am=map(a.result),bm=map(b.result);for(const fault of faults){const delta=(bm[fault]??-1)-(am[fault]??-1);if(delta)return delta}return Number(b.result.summary.weightedCoverage??-1)-Number(a.result.summary.weightedCoverage??-1)||a.candidate.usedN-b.candidate.usedN}
async function analyzeExisting(c){
  const definitions=[...c.algorithms];
  if(c.algorithms.length>1&&$("simWomMode").value==="legacy"){const combinedSequence=c.algorithms.flatMap(algorithm=>algorithm.sequence);definitions.push({name:"已選演算法 Coverage-preserving 合併",sequence:combinedSequence,optimize:true,algorithmCount:c.algorithms.length})}
  const analyzed=[];let elapsed=0;
  for(let index=0;index<definitions.length;index++){
    const definition=definitions[index];setStatus(definition.optimize?`正在移除不提升 coverage 的重複步驟：${FaultEngine.countN(definition.sequence)}N…`:`正在進行既有演算法 TAGS 分析 ${index+1}/${definitions.length}：${definition.name}`,"busy");
    const analysis=await callWorker(definition.optimize?"optimize":"analyze",{name:definition.name,sequence:definition.sequence,faults:c.faults,descriptorOverrides:descriptorOverridesPayload()});elapsed+=analysis.elapsedSeconds;
    if(definition.optimize)analysis.candidate.name=`優化合併 ${analysis.usedN}N（原 ${analysis.originalN}N，${definition.algorithmCount} 種）`;
    analysis.candidate.baseElements=definition.baseSequence||definition.sequence;analysis.candidate.womWidth=c.width;analysis.candidate.sourceAlgorithmId=definition.id;analysis.candidate.wordOriented=definition.wordOriented;analysis.candidate.womMode=definition.womMode;analyzed.push(analysis.candidate);
  }
  const verified=[];
  for(let index=0;index<analyzed.length;index++){
    const candidate=analyzed[index];setStatus(`正在用 full geometry 驗證 ${index+1}/${analyzed.length}：${candidate.name}`,"busy");
    const womReport=await callWorker("simulateWom",{memory:{depth:c.depth,dataWidth:c.width},algorithm:candidate.name,sequence:candidate.elements,wordPrepared:true,womMode:$("simWomMode").value,faults:c.faults,maxInstances:c.limit,descriptorOverrides:descriptorOverridesPayload()});candidate.womReport=womReport;const result=womReport.interWord;verified.push({candidate,result});elapsed+=result.elapsedSeconds;
  }
  verified.sort((a,b)=>compareFullGeometry(a,b,c.faults));verified.forEach((entry,index)=>entry.candidate.rank=index+1);
  synthesis={mode:"existing",method:"Existing March Fault-Descriptor TAGS Analysis",candidates:verified.map(entry=>entry.candidate),evaluatedCandidates:verified.length,elapsedSeconds:elapsed,activeTargetFault:null,stoppedAtN:Math.max(...verified.map(entry=>entry.candidate.usedN))};
  chosen=synthesis.candidates[0];renderCandidates();chooseCandidate(chosen.rank);renderFaultCards(verified[0].result);
  setStatus(`既有演算法 TAGS 分析完成：${chosen.name} · ${fmt(verified[0].result.summary.detected)} / ${fmt(verified[0].result.summary.injected)} detected`,"done");
}
async function search(){
  let searchingNew=false;
  try{
    const c=validate();
    saveSettings();
    if(analysisMode==="existing"){
      setBusy(true,"正在分析既有 March 演算法…");
      await analyzeExisting(c);
      return;
    }
    const coverageTarget=$("simCoverageTarget").valueAsNumber;
    const coverageTargets=FaultEngine.parseCoverageTargets($("simCoverageOverrides").value);
    const operationCosts={read:$("simReadCost").valueAsNumber,write:$("simWriteCost").valueAsNumber};
    const seeds=fixedAlgorithms.filter(a=>simulationProfile!=="sram"||a.id==="MarchC").map(algorithm=>algorithm.sequence);
    searchingNew=true;$("searchProgressLog").innerHTML="";
    renderSearchProgress({stage:"preparing",n:0,maxN:c.budget,frontierLimit:c.attempts,evaluatedCandidates:0,verifiedCandidates:0,elapsedSeconds:0});
    setBusy(true,`搜尋最多 ${c.budget}N，並驗證完整 memory geometry…`);
    const result=await callWorker("searchMarch",{
      maxN:c.budget,frontierLimit:c.attempts,faults:c.faults,wordOriented:true,womMode:$("simWomMode").value,
      memory:{depth:c.depth,dataWidth:c.width},maxInstances:c.limit,couplingRelation:c.relation,
      descriptorOverrides:descriptorOverridesPayload(),seeds,coverageTarget,coverageTargets,operationCosts
    },renderSearchProgress);
    if(!result.candidates.length)throw new Error("沒有可用候選演算法");
    synthesis={...result,mode:"search"};
    chooseCandidate(1);
    renderFaultCards(chosen.result);
    await simulate(true);
    setStatus(FaultEngine.searchStatus(chosen),"done");
  }catch(error){setStatus(error.message,"error");if(searchingNew){$("searchProgressStage").textContent=`搜尋中止：${error.message}`;$("searchProgress").dataset.state="error"}}
  finally{setBusy(false,"")}
}
function renderSearchProgress(progress){
  const labels={preparing:"準備搜尋",seeds:"分析初始演算法",expanding:"擴展候選",splitting:"評估分割",verifying:"完整 memory geometry 驗證", "layer-complete":"本層評估完成",coupling:"補強 coupling fault",minimizing:"刪減冗餘步驟",complete:"搜尋完成"};
  $("searchProgress").hidden=false;$("searchProgress").dataset.state=progress.stage==="complete"?"complete":"running";
  $("searchProgressStage").textContent=(labels[progress.stage]||progress.stage)+(progress.candidateN?` · 驗證 ${progress.candidateN}N`:"");
  $("searchProgressBar").max=progress.maxN;$("searchProgressBar").value=progress.n;
  $("searchProgressLayer").textContent=`${progress.n} / ${progress.maxN}N`;
  $("searchProgressMetrics").textContent=`已評估 ${fmt(progress.evaluatedCandidates)} · 本層保留 ${progress.kept} / ${progress.frontierLimit} · 完整驗證 ${fmt(progress.verifiedCandidates)} · ${Number(progress.elapsedSeconds).toFixed(1)} 秒`;
  $("searchProgressTarget").textContent=progress.stage==="complete"?`結果 ${progress.solutionN??"—"}N · ${progress.targetMet?"達成 coverage 目標":"尚未達成全部 coverage 目標"}`:`目前關注：${progress.activeFault||"—"} · 已通過目標的最佳候選：${progress.bestN==null?"尚無":progress.bestN+"N"}`;
  const snapshots=[
    [progress.leadingCandidate,progress.stage==="complete"?"本次搜尋結果":"目前保留的最佳候選"],
    [progress.verifyingCandidate,"正在完整驗證的候選"],
    [progress.stage==="complete"?null:progress.bestVerifiedCandidate,"已通過完整驗證與目標的最佳候選"]
  ].filter(([candidate])=>candidate);
  $("searchProgressCandidates").innerHTML=snapshots.length?snapshots.map(([candidate,label])=>`<article class="search-live-candidate"><header><strong>${esc(label)}</strong><span>${candidate.usedN}N · 成本 ${candidate.estimatedCost}</span></header><small>${candidate.basis==="full-geometry"?"完整 geometry 模擬 coverage":candidate.basis==="wom-pending"?"核心 coverage 暫估；WOM 背景序列尚待完整驗證":"小型 geometry 暫估 coverage，尚未以完整 geometry 驗證這筆數值"}</small><code>${esc(sequenceText(candidate.elements))}</code><div class="coverage-chips">${Object.entries(candidate.coverages).map(([id,value])=>`<span>${esc(id)} ${value==null?"N/A":Number(value).toFixed(1)+"%"}</span>`).join("")}</div></article>`).join(""):"<p>候選評估後，這裡會即時顯示 March 序列。</p>";
  if(progress.stage==="layer-complete"){
    const row=document.createElement("li");row.textContent=`${progress.n}N · 保留 ${progress.kept} · 分割嘗試 ${progress.splitEvaluated||0} · 排除無新貢獻 ${progress.rejectedNoContribution||0}`;
    $("searchProgressLog").prepend(row);while($("searchProgressLog").children.length>10)$("searchProgressLog").lastElementChild.remove();
  }
}
function witnessText(w){return w?`${w.element} / ${w.operation} @ A${w.address}, B${w.bit}`:"尚無 detection witness"}
function renderFaultCards(result){
  const colors={SAF:"#78a6d0",TF:"#8ab6a2",SWF:"#b7a36c",RDF:"#c99873",AF:"#9cb0c4",TRDF:"#8d98a3",CFwd:"#d29a9a",CFst:"#c69db7",CFid:"#b99191",CFin:"#a888ba",WDF:"#c47f88",TWF:"#9b8f9d",IRF:"#a996ce",RTF:"#c3ad6e",DRF:"#d7a17d",dIRF:"#7fb7bc",dRDF:"#69a5b5",dTF:"#82a7d1"};
  $("faultChartGrid").innerHTML=`<div class="vertical-chart"><div class="vertical-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><div class="vertical-plot" style="--fault-count:${result.models.length}">${result.models.map(m=>{const value=m.coverage==null?null:Number(m.coverage),color=colors[m.id]||"#7899b7";return `<div class="vertical-column ${value==null?"na":""}" style="--fault-color:${color}" title="${esc(m.description)}"><strong>${value==null?"N/A":`${value.toFixed(1)}%`}</strong><div class="vertical-bar" role="img" aria-label="${esc(m.id)} coverage ${value==null?"N/A":value+"%"}"><span style="height:${value==null?100:Math.max(0,Math.min(100,value))}%"></span></div><b>${esc(m.id)}</b><small>${value==null?"N/A":`${fmt(m.detected)}/${fmt(m.injected)}`}</small></div>`}).join("")}</div></div>`;
  const s=result.summary;$("coverageOverall").innerHTML=`<strong>${s.weightedCoverage==null?"—":`${s.weightedCoverage.toFixed(2)}%`}</strong><small>single-cell / inter-word</small>`;$("coverageFoot").innerHTML=`<span>${result.memory.depth} × ${result.memory.dataWidth}</span><span>${fmt(s.detected)} / ${fmt(s.injected)} detected</span><span>${result.elapsedSeconds.toFixed(3)} s</span><span>${s.executableModels} executable · ${s.unsupportedModels} N/A</span>`;
}
async function simulate(auto=false){try{const c=validate();setBusy(true,`正在 ${c.depth} × ${c.width} geometry 注入 fault instances…`);const report=await callWorker("simulateWom",{memory:{depth:c.depth,dataWidth:c.width},algorithm:chosen.name,sequence:chosen.elements,wordPrepared:true,womMode:$("simWomMode").value,faults:c.faults,maxInstances:c.limit,descriptorOverrides:descriptorOverridesPayload()});chosen.womReport=report;const result=report.interWord;WomView.render($("simWomReport"),report);renderFaultCards(result);setStatus(`搜尋與完整模擬完成：${fmt(result.summary.detected)} / ${fmt(result.summary.injected)} instances detected`,"done");if(!auto)$("faultChartGrid").scrollIntoView({behavior:"smooth",block:"start"})}catch(error){setStatus(error.message,"error");if(auto)throw error}finally{setBusy(false,"")}}

if(simulationProfile==="sram")descriptorTemplates.dIRF=descriptorTemplates.dIRF.replaceAll("x4","x2");
const replayBit=(pattern,bitIndex)=>FaultEngine.patternBit(String(pattern||"0"),bitIndex);
function replayConditionText(condition){
  let value=String(condition.flag||"*").toUpperCase();
  if(Number(condition.repeat||1)>1)value+=`x${condition.repeat}`;
  if(condition.predecessor)value+="+PRE";
  if(condition.timing==="next")value=`NEXT(${value})`;
  if(condition.timing==="same")value=`SAME(${value})`;
  return value;
}
function replayConditionsText(conditions){return (conditions||[]).map(replayConditionText).join(", ")||"—"}
function replayConditionMatches(condition,kind,value,before,after,hasPredecessor){
  const flag=String(condition.flag||"").toUpperCase();
  if(condition.predecessor&&!hasPredecessor)return false;
  if(flag==="R0"||flag==="R1")return kind==="r"&&before===Number(flag[1]);
  if(flag==="W0"||flag==="W1")return (kind==="w"||kind==="ws")&&value===Number(flag[1]);
  if(flag==="WS0"||flag==="WS1")return kind==="ws"&&value===Number(flag[2]);
  if(flag==="UTR")return (kind==="w"||kind==="ws")&&before===0&&after===1;
  if(flag==="DTR")return (kind==="w"||kind==="ws")&&before===1&&after===0;
  if(flag==="NW0"||flag==="NW1"){const expected=Number(flag[2]);return (kind==="w"||kind==="ws")&&before===expected&&after===expected}
  if(flag==="IDLE0"||flag==="IDLE1")return kind==="idle"&&before===Number(flag[4]);
  return flag==="*";
}
function replaySetupReady(conditions,state){
  return (conditions||[]).some(condition=>{
    const flag=String(condition.flag||"").toUpperCase();
    if(["R0","UTR","NW0","IDLE0"].includes(flag))return state===0;
    if(["R1","DTR","NW1","IDLE1"].includes(flag))return state===1;
    return true;
  });
}
function replayVariantsFor(id){
  if(descriptorOverrides[id]?.ramsesVariants)return descriptorOverrides[id].ramsesVariants;
  const source=descriptorTemplates[id];
  if(!source)return [];
  try{return parseDescriptorSource(source)}catch{return []}
}
function replayRoleLayout(suspect){
  if(suspect==="*")return {positions:{AGR:[0,0],VTM:[0,1]},agrRole:"AGR",relation:"同一 word 相鄰 bit"};
  if(suspect==="#")return {positions:{AGR:[0,0],VTM:[1,0]},agrRole:"AGR",relation:"相鄰 address 的對應 bit（A0/B0、A1/B0）"};
  return {positions:{VTM:[0,0]},agrRole:"VTM",relation:"AGR 與 VTM 是同一 cell"};
}
function replayStatus({detected,killed,pending,maxProgress,need,setup}){
  if(detected)return {label:"DETECTED",key:"detected",percent:100};
  if(killed)return {label:"KILLED",key:"killed",percent:0};
  if(pending)return {label:"ACTIVATED",key:"activated",percent:85};
  if(maxProgress>0&&maxProgress<need)return {label:`PROGRESS ${maxProgress}/${need}`,key:"progress",percent:Math.round(maxProgress/need*75)};
  if(setup)return {label:"SETUP",key:"setup",percent:18};
  return {label:"INACTIVE",key:"inactive",percent:0};
}
function buildMarchMemoryReplay(elements,width){
  const rows=[Array(width).fill(0),Array(width).fill(0)];
  const frames=[{rows:rows.map(row=>[...row]),address:null,kind:null,pattern:null,changed:[],expected:null}];
  for(let ei=0;ei<elements.length;ei++){
    const element=elements[ei],addresses=element.direction==="down"?[1,0]:[0,1];
    for(const address of addresses)for(let oi=0;oi<element.operations.length;oi++){
      const op=element.operations[oi],before=[...rows[address]],expected=Array.from({length:width},(_,bit)=>replayBit(op.pattern,bit));
      if(op.kind==="w"||op.kind==="ws")rows[address]=[...expected];
      frames.push({rows:rows.map(row=>[...row]),address,kind:op.kind,pattern:op.pattern,elementIndex:ei,operationIndex:oi,
        changed:rows[address].map((value,bit)=>value!==before[bit]?bit:-1).filter(bit=>bit>=0),expected:op.kind==="r"?expected:null});
    }
  }
  return frames;
}
function buildFaultReplay(variant,elements,sharedAddresses=null){
  const layout=replayRoleLayout(variant.suspect),positions=layout.positions,roles=Object.keys(positions),states={};
  roles.forEach(role=>states[role]=0);
  const addresses=[...new Set(sharedAddresses||roles.map(role=>positions[role][0]))].sort((a,b)=>a-b),at={};
  roles.forEach(role=>(at[positions[role][0]]||(at[positions[role][0]]=[])).push(role));
  const stateFor=role=>role==="AGR"&&layout.agrRole==="VTM"?states.VTM:states[role];
  const locationFor=role=>{const actual=role==="AGR"&&layout.agrRole==="VTM"?positions.VTM:positions[role];return `A${actual[0]} / B${actual[1]}`};
  const frames=[];let pending=false,detected=false,killed=false,maxProgress=0,vtmAccessStep=0,activatedAtVtmStep=-1;
  const firstNeed=Math.max(...(variant.agr||[]).map(condition=>Number(condition.repeat||1)),1);
  const initialStatus=replayStatus({detected:false,killed:false,pending:false,maxProgress:0,need:firstNeed,setup:replaySetupReady(variant.agr||[],stateFor("AGR"))});
  frames.push({elementIndex:0,operationIndex:-1,operation:"準備",address:"Representative instance",agrValue:stateFor("AGR"),vtmValue:stateFor("VTM"),agrChange:"初始狀態",vtmChange:"初始狀態",activeRoles:[],relationTriggered:false,message:"從代表性 fault instance 的初始狀態開始。",status:initialStatus,expected:null,faulty:null});
  for(let ei=0;ei<elements.length;ei++){
    const runs=new Map(),element=elements[ei],ordered=element.direction==="down"?[...addresses].reverse():addresses;
    for(const address of ordered)for(let oi=0;oi<(element.operations||[]).length;oi++){
      const operation=element.operations[oi],kind=operation.kind,pattern=String(operation.pattern||"0"),local=at[address]||[],before={...states},ctx={};
      if(local.includes("VTM"))vtmAccessStep++;
      for(const role of local){const value=replayBit(pattern,positions[role][1]),after=(kind==="w"||kind==="ws")?value:before[role];ctx[role]={before:before[role],value,after}}
      let activatedNow=false,matchedAgr="",recoveredNow=false,detectedNow=false,matchedVtm="";
      if(!pending&&local.includes(layout.agrRole))for(let ci=0;ci<(variant.agr||[]).length;ci++){
        const condition=variant.agr[ci],c=ctx[layout.agrRole],matched=replayConditionMatches(condition,kind,c.value,c.before,c.after,oi>0),run=matched?(runs.get(ci)||0)+1:0,need=Math.max(1,Number(condition.repeat||1));
        runs.set(ci,run);if(matched){matchedAgr=replayConditionText(condition);maxProgress=Math.max(maxProgress,Math.min(run,need))}if(matched&&run>=need){pending=true;activatedNow=true;activatedAtVtmStep=vtmAccessStep}
      }
      if(pending&&local.includes("VTM")){
        const c=ctx.VTM,matches=conditions=>(conditions||[]).find(condition=>{const timing=condition.timing||"any",timingMatches=timing==="next"?vtmAccessStep>activatedAtVtmStep:timing==="same"?vtmAccessStep===activatedAtVtmStep:true;return timingMatches&&replayConditionMatches(condition,kind,c.value,c.before,c.after,oi>0)});
        const rcvMatch=matches(variant.rcv);
        if(rcvMatch){pending=false;killed=true;recoveredNow=true;matchedVtm=replayConditionText(rcvMatch)}
        else{const vtmMatch=matches(variant.vtm);if(vtmMatch){detected=true;detectedNow=true;matchedVtm=replayConditionText(vtmMatch)}}
      }
      if(kind==="w"||kind==="ws")for(const role of local)states[role]=ctx[role].after;
      const agrActual=layout.agrRole,agrTouched=local.includes(agrActual),vtmTouched=local.includes("VTM"),agrBefore=before[agrActual],agrAfter=states[agrActual],vtmBefore=before.VTM,vtmAfter=states.VTM;
      const setup=replaySetupReady(variant.agr||[],stateFor("AGR")),status=replayStatus({detected,killed:recoveredNow,pending,maxProgress,need:firstNeed,setup});
      let message=`執行 ${kind}${pattern}，目前沒有符合 AGR／VTM 條件。`;
      if(!local.length)message=`正在存取 A${address}；這個代表 instance 未被存取，保持原值。`;
      if(matchedAgr&&!activatedNow)message=`${matchedAgr} 已累積，等待完成 ${firstNeed} 次連續條件。`;
      if(activatedNow)message=`AGR 符合 ${matchedAgr}，fault 已激發，等待 VTM 觀察。`;
      if(recoveredNow)message=`${matchedVtm} 符合 RCV，尚未讀出前 fault effect 已被覆蓋。`;
      if(detectedNow)message=`VTM 符合 ${matchedVtm}，讀取結果與預期不同，fault detected。`;
      const expected=detectedNow&&kind==="r"?replayBit(pattern,positions.VTM[1]):null;
      frames.push({elementIndex:ei,operationIndex:oi,operation:`${kind}${pattern}`,address:`${element.direction==="down"?"down":"up"} · A${address}`,agrValue:stateFor("AGR"),vtmValue:stateFor("VTM"),agrChange:agrTouched?`${agrBefore} → ${agrAfter} · ${kind}${pattern}`:"此步未存取 AGR",vtmChange:vtmTouched?`${vtmBefore} → ${vtmAfter} · ${kind}${pattern}`:"此步未存取 VTM",activeRoles:[...(agrTouched?["AGR"]:[]),...(vtmTouched?["VTM"]:[])],relationTriggered:activatedNow,message,status,expected,faulty:expected==null?null:1-expected});
    }
  }
  if(!detected&&frames.length>1){const last=frames[frames.length-1];last.message=pending?"Sequence 已結束：fault 已激發，但沒有出現符合條件的 VTM observation。":"Sequence 已結束：這個代表 instance 沒有完成 activation 與 detection 條件。"}
  return {frames,layout,positions,locationFor};
}
function stopFaultReplay(){if(faultReplay.timer){clearTimeout(faultReplay.timer);faultReplay.timer=null}if($("animationPlay"))$("animationPlay").textContent="播放"}
function resetFaultReplay(){
  stopFaultReplay();faultReplay={frames:[],index:0,timer:null,variant:null,roles:null};faultOverviewReplays={};faultOverviewTick=0;marchMemoryReplay=[];
  if(!$("animationStage"))return;
  $("animationStage").hidden=true;$("animationFaultGrid").hidden=true;$("animationEmpty").hidden=false;$("animationFault").disabled=true;$("animationVariant").disabled=true;
}
function renderReplayFaultGrid(available){
  const coverage=chosen?.coverages||{},progress=chosen?.descriptorProgress||{},active=$("animationFault").value;
  $("animationFaultGrid").innerHTML=available.map(id=>{const detected=coverage[id],rawProgress=Number(progress[id]),progressText=Number.isFinite(rawProgress)&&rawProgress>=0?`${(rawProgress/10).toFixed(0)}%`:"N/A",overview=faultOverviewReplays[id],frame=overview?.frames[Math.min(faultOverviewTick,Math.max(0,(overview?.frames.length||1)-1))],stage=frame?.status?.key||"inactive",stageLabel=frame?.status?.label||"INACTIVE";return `<button type="button" data-replay-fault="${esc(id)}" class="fault-mini-stage-${stage} ${id===active?"active":""}" aria-label="${esc(id)} ${esc(stageLabel)} AGR ${frame?.agrValue??0} VTM ${frame?.vtmValue??0}"><header><strong>${esc(id)}</strong><em>${esc(stageLabel)}</em></header><div class="fault-mini-values"><span><small>AGR</small><b>${frame?.agrValue??0}</b></span><i></i><span><small>VTM</small><b>${frame?.vtmValue??0}</b></span></div><footer><span>D ${detected==null?"N/A":`${Number(detected).toFixed(0)}%`}</span><small>P ${progressText}</small></footer></button>`}).join("");
  $("animationFaultGrid").querySelectorAll("button").forEach(button=>{
    const replay=faultOverviewReplays[button.dataset.replayFault];
    if(!replay||replay.positions.AGR?.[0]===undefined||replay.positions.AGR[0]===replay.positions.VTM[0])return;
    const frame=replay.frames[faultOverviewTick];button.classList.add("fault-address-replay");
    const cells=button.querySelectorAll(".fault-mini-values>span");
    ["AGR","VTM"].forEach((role,index)=>{
      cells[index].querySelector("small").textContent=`${role} A${replay.positions[role][0]}`;
      cells[index].title=replay.locationFor(role);
      cells[index].classList.toggle("address-active",frame?.activeRoles.includes(role)||false);
    });
    const access=document.createElement("small");access.className="fault-mini-access";
    access.textContent=frame?.operationIndex>=0?`${frame.address} · ${frame.operation}`:"雙地址 · 等待開始";
    button.querySelector(".fault-mini-values").after(access);
  });
  $("animationFaultGrid").hidden=simulationProfile==="sram"||!available.length;
  $("animationFaultGrid").querySelectorAll("button").forEach(button=>button.onclick=()=>{$("animationFault").value=button.dataset.replayFault;populateReplayVariants()});
}
function prepareFaultReplay(){
  if(!chosen||!$("animationFault"))return resetFaultReplay();
  stopFaultReplay();
  const available=priority.filter(id=>selected.has(id)&&replayVariantsFor(id).length);
  const replayElements=groupedElements(chosen.elements);
  faultReplayAddresses=[0,1];
  marchMemoryReplay=buildMarchMemoryReplay(replayElements,Number($("simWidth").value));
  faultOverviewTick=0;faultOverviewReplays=Object.fromEntries(available.map(id=>{const variant=replayVariantsFor(id)[0];return [id,variant?buildFaultReplay(variant,replayElements,faultReplayAddresses):{frames:[]}]}));
  const previous=$("animationFault").value,preferred=available.includes(previous)?previous:available.includes("TF")?"TF":available[0];
  $("animationFault").innerHTML=available.map(id=>`<option value="${esc(id)}">${esc(id)} · ${esc(activeDescriptor(id).name)}</option>`).join("");
  $("animationFault").value=preferred||"";$("animationFault").disabled=!available.length;renderReplayFaultGrid(available);populateReplayVariants();
}
function populateReplayVariants(){
  const id=$("animationFault").value,variants=replayVariantsFor(id),previous=$("animationVariant").value;
  $("animationVariant").innerHTML=variants.map((variant,index)=>`<option value="${index}">${esc(variant.id)}</option>`).join("");
  $("animationVariant").value=previous!==""&&variants[Number(previous)]?previous:"0";
  $("animationVariant").disabled=!variants.length;buildSelectedReplay();
}
function renderFullMarchSequence(elements){
  const groups=groupedElements(elements);let sequenceOrder=0;
  $("animationSequenceMeta").textContent=`${groups.length} elements · ${FaultEngine.countN(elements)}N`;
  $("animationSequence").innerHTML=groups.map((element,elementIndex)=>{
    const direction=element.direction==="down"?"⇓ down":"⇑ up";
    const operations=element.operations.map((operation,operationIndex)=>{
      const frameIndex=faultReplay.frames.findIndex(frame=>frame.elementIndex===elementIndex&&frame.operationIndex===operationIndex),order=sequenceOrder++;
      return `<button type="button" class="animation-step" data-element-index="${elementIndex}" data-operation-index="${operationIndex}" data-sequence-order="${order}" data-animation-index="${Math.max(0,frameIndex)}"><span>${esc(opText(operation))}</span></button>`;
    }).join("");
    return `<article class="animation-march-element" data-march-element="${elementIndex}"><header><b>M${elementIndex}</b><span>${direction}</span><small>${element.operations.length} ops</small></header><div>${operations}</div></article>`;
  }).join("");
  $("animationSequence").querySelectorAll("button").forEach(button=>button.onclick=()=>{stopFaultReplay();faultReplay.index=Number(button.dataset.animationIndex);faultOverviewTick=faultReplay.index;renderFaultReplayFrame()});
}
function buildSelectedReplay(){
  if(!chosen)return resetFaultReplay();
  stopFaultReplay();const variants=replayVariantsFor($("animationFault").value),variant=variants[Number($("animationVariant").value)||0];if(!variant)return resetFaultReplay();
  const replayElements=groupedElements(chosen.elements);
  const built=buildFaultReplay(variant,replayElements,faultReplayAddresses);
  faultOverviewTick=Math.min(faultOverviewTick,built.frames.length-1);
  faultReplay={...built,index:faultOverviewTick,timer:null,variant};
  faultOverviewReplays[$("animationFault").value]=built;
  $("animationEmpty").hidden=true;$("animationStage").hidden=false;
  renderReplayFaultGrid(priority.filter(id=>selected.has(id)&&replayVariantsFor(id).length));
  $("animationAgrCondition").textContent=replayConditionsText(variant.agr);$("animationSpt").textContent=variant.suspect;$("animationVtmCondition").textContent=replayConditionsText(variant.vtm);$("animationRcvCondition").textContent=replayConditionsText(variant.rcv);
  $("animationRelation").querySelector("span").textContent=built.layout.relation;$("animationAgrLocation").textContent=built.locationFor("AGR");$("animationVtmLocation").textContent=built.locationFor("VTM");
  renderFullMarchSequence(replayElements);
  renderFaultReplayFrame();
}
function renderMarchMemoryFrame(){
  const frame=marchMemoryReplay[faultOverviewTick];if(!frame)return;
  const width=frame.rows[0].length,shown=Math.min(width,16);
  $("marchMemoryMeta").textContent=`A0、A1 代表列 · B0 在左 · ${shown<width?`顯示前 ${shown} / ${width} bits`:`${width} bits / word`}`;
  $("marchMemoryAction").textContent=frame.address==null?"初始值 0":`M${frame.elementIndex} · A${frame.address} · ${frame.kind}${frame.pattern} · ${frame.kind==="r"?"讀取，內容不變":frame.kind==="w"||frame.kind==="ws"?"寫入":"等待"}`;
  $("marchMemoryRows").innerHTML=frame.rows.map((row,address)=>{
    const active=frame.address===address;
    return `<div class="march-memory-row ${active?"active "+(frame.kind==="r"?"reading":"writing"):""}"><strong>A${address}<small>${active?(frame.kind==="r"?"READ":"WRITE"):"保持"}</small></strong><div class="march-memory-bits" style="--memory-bits:${shown}">${row.slice(0,shown).map((value,bit)=>`<span class="${active&&frame.changed.includes(bit)?"changed":""}" title="A${address} / B${bit} = ${value}"><small>B${bit}</small><b>${value}</b></span>`).join("")}</div></div>`;
  }).join("");
  $("marchMemoryReadout").textContent=frame.kind==="r"?`讀出 A${frame.address}：${frame.rows[frame.address].slice(0,shown).join("")} · 預期：${frame.expected.slice(0,shown).join("")}`:"藍色列＝讀取；橘色列＝寫入；亮框 bit＝此步寫入後數值改變。";
}
function renderFaultReplayFrame(){
  const frame=faultReplay.frames[Math.min(faultReplay.index,Math.max(0,faultReplay.frames.length-1))];if(!frame)return;
  $("animationElement").textContent=`M${frame.elementIndex}`;$("animationOperation").textContent=frame.operation;$("animationAddress").textContent=`${frame.address} · ${faultReplay.index}/${faultReplay.frames.length-1}${faultReplay.index===faultReplay.frames.length-1?" · 播放完成":""}`;
  $("animationAgrValue").textContent=frame.agrValue;$("animationVtmValue").textContent=frame.vtmValue;$("animationAgrChange").textContent=frame.agrChange;$("animationVtmChange").textContent=frame.vtmChange;
  $("animationState").textContent=frame.status.label;$("animationState").dataset.state=frame.status.key;$("animationProgressBar").style.width=`${frame.status.percent}%`;$("animationMessage").textContent=frame.message;
  $("animationRelation").classList.toggle("triggered",frame.relationTriggered);["AGR","VTM"].forEach(role=>{const card=$("animation"+role[0]+role.slice(1).toLowerCase()+"Card");card.classList.toggle("active",frame.activeRoles.includes(role));card.classList.toggle("detected",frame.status.key==="detected"&&role==="VTM")});
  $("animationReadout").hidden=frame.expected==null;$("animationExpected").textContent=frame.expected??"—";$("animationFaulty").textContent=frame.faulty??"—";
  const maxTicks=Math.max(faultReplay.frames.length,...Object.values(faultOverviewReplays).map(replay=>replay.frames.length),1);$("animationPrev").disabled=faultOverviewTick===0;$("animationNext").disabled=faultOverviewTick>=maxTicks-1;
  const activeOrder=Number($("animationSequence").querySelector(`.animation-step[data-element-index="${frame.elementIndex}"][data-operation-index="${frame.operationIndex}"]`)?.dataset.sequenceOrder??-1);
  $("animationSequence").querySelectorAll(".animation-step").forEach(step=>{const order=Number(step.dataset.sequenceOrder);step.classList.toggle("active",order===activeOrder);step.classList.toggle("done",activeOrder>=0&&order<activeOrder)});
  $("animationSequence").querySelectorAll(".animation-march-element").forEach(element=>element.classList.toggle("active",Number(element.dataset.marchElement)===frame.elementIndex));
  renderReplayFaultGrid(priority.filter(id=>selected.has(id)&&replayVariantsFor(id).length));
  renderMarchMemoryFrame();
  $("animationSequence").querySelector(".animation-step.active")?.scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"});
}
function playFaultReplay(){
  if(faultReplay.timer)return stopFaultReplay();
  const maxTicks=Math.max(faultReplay.frames.length,...Object.values(faultOverviewReplays).map(replay=>replay.frames.length),1);if(faultOverviewTick>=maxTicks-1){faultOverviewTick=0;faultReplay.index=0}
  $("animationPlay").textContent="暫停";const advance=()=>{faultReplay.index=Math.min(faultOverviewTick,faultReplay.frames.length-1);renderFaultReplayFrame();if(faultOverviewTick>=maxTicks-1){stopFaultReplay();return}faultReplay.timer=setTimeout(()=>{faultOverviewTick++;advance()},Number($("animationSpeed").value)||700)};advance();
}
function useInBuilder(){
  if(!chosen)return;
  const {result,...sequence}=chosen;
  MemoryProfiles.write("custom-march",simulationProfile,{...sequence,profile:simulationProfile});
  localStorage.setItem("sttmram-custom-march-enabled","true");
  location.href=`index.html?custom=1&profile=${simulationProfile}`;
}
$("simWomMode").value=MemoryProfiles.read("wom-mode",simulationProfile,"word");
$("simWomMode").onchange=()=>{MemoryProfiles.write("wom-mode",simulationProfile,$("simWomMode").value);invalidateResults();refreshWomLabels();saveSettings()};
function refreshWomLabels(){
 const mode=$("simWomMode").value,width=+$("simWidth").value;if(!Number.isInteger(width)||width<2||width>1024)return;
 const info=FaultEngine.wom({dataWidth:width,mode});
 $("simWomNote").textContent=mode==="legacy"?"歷史核心只供舊結果比較。":`所有方法採相同 ${info.strides.length} 組背景。一般核心另加 ${info.usedN-13}N；Maximum N 包含背景操作。完整字寬模式是衍生擴充。`;
 activeFixedAlgorithms().forEach(a=>$("existing"+a.id).closest("label").querySelector("strong").textContent=a.name);
}
$("simWidth").addEventListener("input",refreshWomLabels);
loadSettings();renderPriority();renderAnalysisMode();resetFaultReplay();$("searchBtn").onclick=search;$("simulateBtn").onclick=simulate;$("useBuilderBtn").onclick=useInBuilder;$("descriptorSaveBtn").onclick=saveDescriptorEditor;$("descriptorResetBtn").onclick=resetDescriptorEditor;$("descriptorCloseBtn").onclick=()=>{$("descriptorEditor").hidden=true};$("animationFault").onchange=populateReplayVariants;$("animationVariant").onchange=buildSelectedReplay;$("animationPlay").onclick=playFaultReplay;$("animationPrev").onclick=()=>{stopFaultReplay();faultOverviewTick=Math.max(0,faultOverviewTick-1);faultReplay.index=Math.min(faultOverviewTick,faultReplay.frames.length-1);renderFaultReplayFrame()};$("animationNext").onclick=()=>{stopFaultReplay();const maxTicks=Math.max(faultReplay.frames.length,...Object.values(faultOverviewReplays).map(replay=>replay.frames.length),1);faultOverviewTick=Math.min(maxTicks-1,faultOverviewTick+1);faultReplay.index=Math.min(faultOverviewTick,faultReplay.frames.length-1);renderFaultReplayFrame()};[$("simDepth"),$("simWidth")].forEach(x=>x.addEventListener("input",updateAutoLimit));document.querySelectorAll('input[name="analysisMode"]').forEach(input=>input.addEventListener("change",()=>{synthesis=null;chosen=null;$("coverageOverall").innerHTML="<strong>—</strong><small>尚未計算</small>";$("coverageFoot").innerHTML="";$("searchProgress").hidden=true;$("candidateList").innerHTML="";$("selectedSequence").innerHTML='<p class="empty-state">執行分析後，這裡會顯示完整執行序列。</p>';$("faultChartGrid").innerHTML='<p class="empty-state">執行分析後，coverage 會顯示在這裡。</p>';$("simulateBtn").disabled=true;$("useBuilderBtn").disabled=true;resetFaultReplay();renderAnalysisMode()}));document.querySelectorAll("input,select").forEach(x=>x.addEventListener("change",()=>{updateAutoLimit();saveSettings()}));
