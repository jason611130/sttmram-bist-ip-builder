(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.FaultEngine=api;
})(typeof self!=="undefined"?self:globalThis,function(){
  "use strict";
  const descriptorDefinitions=[
    {id:"SAF",name:"Stuck-at fault",category:"static",detection_mode:"march",description:"Victim cell 永久被固定為 0 或 1。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"SA0",initial_state:0,trigger:{target:"VTM",operation:"write"},effect:{target:"VTM",state:"force0"}},
      {id:"SA1",initial_state:1,trigger:{target:"VTM",operation:"write"},effect:{target:"VTM",state:"force1"}}]},
    {id:"TF",name:"Transition fault",category:"static",detection_mode:"march",description:"Victim cell 永久無法完成其中一個 write transition。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"TF0to1",trigger:{target:"VTM",operation:"write",transition:"0->1"},effect:{target:"VTM",state:"hold"}},
      {id:"TF1to0",trigger:{target:"VTM",operation:"write",transition:"1->0"},effect:{target:"VTM",state:"hold"}}]},
    {id:"SWF",name:"Slow write fault",category:"static",detection_mode:"timed",description:"Cell 的 switching time 超過指定 write pulse；需要 at-speed／short-pulse write 才能與一般 TF 區分。",roles:["VTM"],relation:"single",supported:true,required_operation:"ws",not_applicable_reason:"一般功能 March 只有 untimed write；SWF 需要 at-speed／short-pulse write（ws）才能量測。",variants:[
      {id:"SWF0to1",trigger:{target:"VTM",operation:"write_short",transition:"0->1"},effect:{target:"VTM",state:"hold"}},
      {id:"SWF1to0",trigger:{target:"VTM",operation:"write_short",transition:"1->0"},effect:{target:"VTM",state:"hold"}}]},
    {id:"RDF",name:"Read destructive fault",category:"static",detection_mode:"march",description:"第一次 read 回傳原值但破壞 cell；下一次 read 才觀察到錯誤。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"RDF0",trigger:{target:"VTM",operation:"read",state:0},effect:{target:"VTM",state:"flip",timing:"after"}},
      {id:"RDF1",trigger:{target:"VTM",operation:"read",state:1},effect:{target:"VTM",state:"flip",timing:"after"}}]},
    {id:"AF",name:"Address decoder alias fault",category:"static",detection_mode:"march",description:"Decoder alias 使一個 address 的 write 同時改寫相鄰 address。",roles:["AGR","VTM"],relation:"adjacent_address",supported:true,variants:[
      {id:"AFwrite0",trigger:{target:"AGR",operation:"write",value:0,requires:{VTM:1}},effect:{target:"VTM",state:"force0"}},
      {id:"AFwrite1",trigger:{target:"AGR",operation:"write",value:1,requires:{VTM:0}},effect:{target:"VTM",state:"force1"}}]},
    {id:"TRDF",name:"Transient read disturb fault",category:"static",detection_mode:"stochastic",description:"Read 期間以小機率造成 cell 翻轉；需要 occurrence probability／trigger window。",roles:["VTM"],relation:"single",supported:false,unsupported_reason:"尚未定義 deterministic occurrence probability 或 trigger window。"},
    {id:"CFwd",name:"Write-disturb coupling fault",category:"static",detection_mode:"march",description:"Aggressor 的 write transition 翻轉相鄰 victim cell。",roles:["AGR","VTM"],relation:"same_word_adjacent",supported:true,variants:[
      {id:"CFwd01V0",trigger:{target:"AGR",operation:"write",transition:"0->1",requires:{VTM:0}},effect:{target:"VTM",state:"flip"}},
      {id:"CFwd01V1",trigger:{target:"AGR",operation:"write",transition:"0->1",requires:{VTM:1}},effect:{target:"VTM",state:"flip"}},
      {id:"CFwd10V0",trigger:{target:"AGR",operation:"write",transition:"1->0",requires:{VTM:0}},effect:{target:"VTM",state:"flip"}},
      {id:"CFwd10V1",trigger:{target:"AGR",operation:"write",transition:"1->0",requires:{VTM:1}},effect:{target:"VTM",state:"flip"}}]},
    {id:"CFst",name:"State coupling fault",category:"static",detection_mode:"march",description:"Aggressor 的靜態資料狀態使相鄰 victim 的 write transition 失敗。",roles:["AGR","VTM"],relation:"same_word_adjacent",supported:true,variants:[
      {id:"CFstA0V01",trigger:{target:"VTM",operation:"write",transition:"0->1",requires:{AGR:0}},effect:{target:"VTM",state:"hold"}},
      {id:"CFstA0V10",trigger:{target:"VTM",operation:"write",transition:"1->0",requires:{AGR:0}},effect:{target:"VTM",state:"hold"}},
      {id:"CFstA1V01",trigger:{target:"VTM",operation:"write",transition:"0->1",requires:{AGR:1}},effect:{target:"VTM",state:"hold"}},
      {id:"CFstA1V10",trigger:{target:"VTM",operation:"write",transition:"1->0",requires:{AGR:1}},effect:{target:"VTM",state:"hold"}}]},
    {id:"CFid",name:"Idempotent coupling fault",category:"static",detection_mode:"march",description:"Aggressor 的 write transition 將相鄰 victim 強迫成固定的 0 或 1。",roles:["AGR","VTM"],relation:"same_word_adjacent",supported:true,variants:[
      {id:"CFid01F0",trigger:{target:"AGR",operation:"write",transition:"0->1",requires:{VTM:1}},effect:{target:"VTM",state:"force0"}},
      {id:"CFid01F1",trigger:{target:"AGR",operation:"write",transition:"0->1",requires:{VTM:0}},effect:{target:"VTM",state:"force1"}},
      {id:"CFid10F0",trigger:{target:"AGR",operation:"write",transition:"1->0",requires:{VTM:1}},effect:{target:"VTM",state:"force0"}},
      {id:"CFid10F1",trigger:{target:"AGR",operation:"write",transition:"1->0",requires:{VTM:0}},effect:{target:"VTM",state:"force1"}}]},
    {id:"CFin",name:"Inversion coupling fault",category:"static",detection_mode:"march",description:"Aggressor 的 write transition 使相鄰 victim 狀態反相。",roles:["AGR","VTM"],relation:"same_word_adjacent",supported:true,variants:[
      {id:"CFin01V0",trigger:{target:"AGR",operation:"write",transition:"0->1",requires:{VTM:0}},effect:{target:"VTM",state:"flip"}},
      {id:"CFin01V1",trigger:{target:"AGR",operation:"write",transition:"0->1",requires:{VTM:1}},effect:{target:"VTM",state:"flip"}},
      {id:"CFin10V0",trigger:{target:"AGR",operation:"write",transition:"1->0",requires:{VTM:0}},effect:{target:"VTM",state:"flip"}},
      {id:"CFin10V1",trigger:{target:"AGR",operation:"write",transition:"1->0",requires:{VTM:1}},effect:{target:"VTM",state:"flip"}}]},
    {id:"WDF",name:"Write destructive fault",category:"static",detection_mode:"march",description:"對 cell 執行 non-transition write（w0/0 或 w1/1）時，反而破壞並翻轉其內容。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"WDF0",trigger:{target:"VTM",operation:"write",transition:"0->0"},effect:{target:"VTM",state:"flip"}},
      {id:"WDF1",trigger:{target:"VTM",operation:"write",transition:"1->1"},effect:{target:"VTM",state:"flip"}}]},
    {id:"TWF",name:"Transient write fault",category:"static",detection_mode:"stochastic",description:"Write switching 因熱擾動偶發失敗；需要 occurrence probability model。",roles:["VTM"],relation:"single",supported:false,unsupported_reason:"尚未定義 stochastic write-failure probability 或 pulse-width distribution。"},
    {id:"IRF",name:"Incorrect read fault",category:"static",detection_mode:"march",description:"Stored data 不變，但 victim read output 被反相。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"IRF0",trigger:{target:"VTM",operation:"read",state:0},effect:{target:"VTM",read_output:"invert"}},
      {id:"IRF1",trigger:{target:"VTM",operation:"read",state:1},effect:{target:"VTM",read_output:"invert"}}]},
    {id:"RTF",name:"Retention fault",category:"static",detection_mode:"timed",description:"需要明確 idle／retention interval 才能激發；一般只有 r/w 的 March 無法測試。",roles:["VTM"],relation:"single",supported:true,required_operation:"idle",not_applicable_reason:"目前 March sequence 只有 read/write，沒有 idle／retention interval，因此 RTF 無法被激發。",variants:[
      {id:"RTF0",trigger:{target:"VTM",operation:"idle",state:0},effect:{target:"VTM",state:"flip"}},
      {id:"RTF1",trigger:{target:"VTM",operation:"idle",state:1},effect:{target:"VTM",state:"flip"}}]},
    {id:"DRF",name:"Deceptive read destructive fault",category:"static",detection_mode:"march",description:"第一次 read 回傳正確值，之後 cell 才翻轉；必須再讀一次才能觀察。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"DRF0",trigger:{target:"VTM",operation:"read",state:0},effect:{target:"VTM",state:"flip",timing:"after"}},
      {id:"DRF1",trigger:{target:"VTM",operation:"read",state:1},effect:{target:"VTM",state:"flip",timing:"after"}}]},
    {id:"dIRF",name:"Dynamic incorrect read fault",category:"dynamic",detection_mode:"march",description:"同一 March element 內連續讀取四次後，victim read output 才會反相。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"dIRF0x4",trigger:{target:"VTM",operation:"read",state:0,repeat:4},effect:{target:"VTM",read_output:"invert"}},
      {id:"dIRF1x4",trigger:{target:"VTM",operation:"read",state:1,repeat:4},effect:{target:"VTM",read_output:"invert"}}]},
    {id:"dRDF",name:"Dynamic read destructive fault",category:"dynamic",detection_mode:"march",description:"同一 March element 內第二次連續 read 才使 cell 翻轉，且該次 read 回傳錯誤值。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"dRDF0x2",trigger:{target:"VTM",operation:"read",state:0,repeat:2},effect:{target:"VTM",state:"flip",timing:"before"}},
      {id:"dRDF1x2",trigger:{target:"VTM",operation:"read",state:1,repeat:2},effect:{target:"VTM",state:"flip",timing:"before"}}]},
    {id:"dTF",name:"Dynamic transition fault",category:"dynamic",detection_mode:"march",description:"同一 March element 內已有一次操作後，緊接的 transition write 才會失敗。",roles:["VTM"],relation:"single",supported:true,variants:[
      {id:"dTF0to1",trigger:{target:"VTM",operation:"write",transition:"0->1",requires_predecessor:true},effect:{target:"VTM",state:"hold"}},
      {id:"dTF1to0",trigger:{target:"VTM",operation:"write",transition:"1->0",requires_predecessor:true},effect:{target:"VTM",state:"hold"}}]}
  ];
  // Coupling location is independent of memory technology.
  for(const descriptor of descriptorDefinitions)if(["CFwd","CFst","CFid","CFin"].includes(descriptor.id)){
    descriptor.relation="adjacent_address";
    descriptor.description+=" 位置：相鄰 address 的對應 bit。";
  }
  const descriptorOrder=["SAF","TF","RDF","AF","CFwd","CFst","CFid","CFin","WDF","IRF","DRF","dIRF","dRDF","dTF","RTF","TRDF","TWF","SWF"];
  const descriptors=descriptorOrder.map(id=>descriptorDefinitions.find(descriptor=>descriptor.id===id));
  const byId=Object.fromEntries(descriptors.map(x=>[x.id,x]));
  const clone=x=>JSON.parse(JSON.stringify(x));
  const sramFaults=["SAF","TF","AF","CFst","CFid","CFin"];
  function sramBaselineOverrides(){
    const result=Object.fromEntries(sramFaults.map(id=>[id,clone(byId[id])]));
    for(const id of ["AF","CFst","CFid","CFin"])result[id].relation="adjacent_address";
    result.CFst.description="SRAM state coupling：aggressor 固定處於某狀態時，victim 被強迫為 0 或 1；跨相鄰 address、相同 bit。";
    result.CFst.variants=[0,1].flatMap(a=>[0,1].map(v=>({id:`CFst_A${a}_F${v}`,stateCoupling:{aggressorState:a,forcedValue:v},trigger:{target:"AGR",operation:"state",state:a},effect:{target:"VTM",state:`force${v}`}})));
    return result;
  }

  // User-specified descriptors, 2026-12-09. STATE is checked before AGR on VTM.
  // SAME/NEXT distinguish an immediate read fault from deceptive destruction.
  const userRows={
    SAF:[["SA0","X","W1","@","R1","W0"],["SA1","X","W0","@","R0","W1"]],
    TF:[["TF0to1","0","W1","@","R1","W0"],["TF1to0","1","W0","@","R0","W1"]],
    RDF:[["RDF0","0","R0","@","SAME(R0)","W1"],["RDF1","1","R1","@","SAME(R1)","W0"]],
    AF:[["AF_ALIAS_W0","1","W0","#","R1","W1"],["AF_ALIAS_W1","0","W1","#","R0","W0"]],
    CFwd:[...["UTR","DTR"].flatMap(t=>[0,1].map(v=>[`CFwd_${t}_V${v}`,String(v),t,"#",`R${v}`,`W${v}`]))],
    WDF:[["WDF0","0","W0","@","R0","W1"],["WDF1","1","W1","@","R1","W0"]],
    IRF:[["IRF0","0","R0","@","SAME(R0)","W1"],["IRF1","1","R1","@","SAME(R1)","W0"]],
    DRF:[["DRF0","0","R0","@","NEXT(R0)","W1"],["DRF1","1","R1","@","NEXT(R1)","W0"]],
    dIRF:[["dIRF0","0","R0*4","@","SAME(R0)","W0"],["dIRF1","1","R1*4","@","SAME(R1)","W1"]],
    RTF:[["RTF0","0","IDLE0","@","R0","W0"],["RTF1","1","IDLE1","@","R1","W0"]],
    TRDF:[["TRDF0","0","R0","@","R0","W0, W1"],["TRDF1","1","R1","@","R1","W0, W1"]],
    TWF:[["TWF0to1","0","W1","@","R1","W1"],["TWF1to0","1","W0","@","R0","W0"]],
    SWF:[["SWF0to1","0","WS1","@","R1","W1"],["SWF1to0","1","WS0","@","R0","W0"]]
  };
  function descriptorSource(profile,id){
    if(profile!=="sttmram"||!userRows[id])return null;
    return userRows[id].map(([name,state,agr,suspect,vtm,rcv])=>`# ${name}\nSTATE := ${state}\nAGR := ${agr}\nSPT := ${suspect}\nVTM := ${vtm}\nRCV := ${rcv}`).join("\n\n");
  }
  function parseDescriptorCondition(token,line=0){
    let value=token.trim().toUpperCase();if(!value||value==="-")return null;
    let timing="any";const timed=value.match(/^(NEXT|SAME)\((.+)\)$/);if(timed){timing=timed[1].toLowerCase();value=timed[2].trim()}
    const predecessor=value.endsWith("+PRE");if(predecessor)value=value.slice(0,-4);
    let repeat=1;const repeated=value.match(/^(R[01])(?:X|\*)(\d+)$/);if(repeated){value=repeated[1];repeat=Number(repeated[2])}
    if(!["R0","R1","W0","W1","WS0","WS1","UTR","DTR","NW0","NW1","IDLE0","IDLE1","*"].includes(value))throw new Error(`第 ${line} 行：不支援 ${token}`);
    if(!Number.isInteger(repeat)||repeat<1||repeat>100)throw new Error(`第 ${line} 行：repeat 必須為 1–100`);
    return {flag:value,repeat,predecessor,timing};
  }
  function parseDescriptorSource(source){
    const blocks=[];let block=null;
    source.split(/\r?\n/).forEach((raw,i)=>{const line=raw.replace(/\/\*.*?\*\//g,"").trim();if(!line)return;if(line.startsWith("#")){if(block)blocks.push(block);const id=line.slice(1).trim();if(!id)throw new Error(`第 ${i+1} 行：需要 variant 名稱`);block={id,fields:{}};return}
      const m=line.match(/^(STATE|AGR|SPT|VTM|RCV)\s*:=\s*(.+)$/i);if(!block||!m)throw new Error(`第 ${i+1} 行：格式為 STATE／AGR／SPT／VTM／RCV := value`);
      const field=m[1].toUpperCase();if(block.fields[field])throw new Error(`第 ${i+1} 行：${field} 重複`);block.fields[field]={value:m[2].trim(),line:i+1};});if(block)blocks.push(block);
    if(!blocks.length)throw new Error("至少需要一個 # variant");
    return blocks.map(b=>{for(const f of ["AGR","SPT","VTM","RCV"])if(!b.fields[f])throw new Error(`${b.id} 缺少 ${f}`);
      const suspect=b.fields.SPT.value;if(!["@","*","#"].includes(suspect))throw new Error(`${b.id}：SPT 只能是 @、*、#`);
      const conditions=f=>b.fields[f].value.split(",").map(t=>parseDescriptorCondition(t,b.fields[f].line)).filter(Boolean);
      const presentState={},state=b.fields.STATE?.value||"X";
      if(/^[01X*]$/i.test(state)){if(/[01]/.test(state))presentState.VTM=Number(state)}else for(const part of state.split(",")){const m=part.trim().match(/^(AGR|VTM)\s*=\s*([01X*])$/i);if(!m)throw new Error(`${b.id}：STATE 使用 0、1、X 或 AGR=0, VTM=1`);if(/[01]/.test(m[2]))presentState[m[1].toUpperCase()]=Number(m[2])}
      const agr=conditions("AGR"),vtm=conditions("VTM");if(!agr.length||!vtm.length)throw new Error(`${b.id}：AGR 與 VTM 不可空白`);
      if(vtm.some(c=>c.repeat>1)||conditions("RCV").some(c=>c.repeat>1))throw new Error(`${b.id}：重複次數只支援 AGR，VTM／RCV 請拆成明確的時序條件`);
      return {id:b.id,suspect,presentState,agr,vtm,rcv:conditions("RCV")};});
  }
  function descriptorPresentMatches(variant,states,agrRole){return Object.entries(variant.presentState||{}).every(([role,value])=>states[role==="AGR"?agrRole:role]===Number(value))}

  // Profiles describe the supported model set, not exclusive physical phenomena.
  const memoryProfiles={
    sttmram:{name:"STT-MRAM",faults:["SAF","TF","RDF","IRF","CFwd","dIRF","RTF","TRDF","TWF","SWF","WDF","DRF","AF"],defaults:["SAF","TF","RDF","IRF","CFwd","dIRF","RTF","TRDF","TWF","SWF"],note:"STT-MRAM 文獻模型；WDF／DRDF 為額外 fault-space 模型，AF 為周邊 write-alias 子模型。SWF 與 TF 可能重疊；dIRF 預設四次連讀是代表參數。",sources:[{title:"STT-MRAM Survey, §§IV–V",url:"https://arxiv.org/pdf/2001.05463"},{title:"STT-MRAM fault modeling framework",url:"https://doi.org/10.1109/TETC.2019.2960375"}]},
    sram:{name:"SRAM",faults:["SAF","TF","AF","CFst","CFid","CFin","RDF","IRF","WDF","DRF","dIRF","dRDF","dTF","RTF","SWF"],defaults:[...sramFaults],note:"SRAM 預設六類作 March C− 對照；可另選靜態、動態及時序模型。Coupling 僅相鄰 address 的對應 bit，AF 僅 write-alias；不是完整 SRAM 缺陷集合。",sources:[{title:"Using March Tests to Test SRAMs",url:"https://doi.org/10.1109/54.199799"},{title:"SRAM dynamic fault models",url:"https://doi.org/10.1109/ATS.2008.13"}]}
  };
  function profileOverrides(profile,custom={}){
    const config=memoryProfiles[profile];if(!config)throw new Error(`Unknown memory profile: ${profile}`);
    const overrides=profile==="sram"?sramBaselineOverrides():{};
    // Separate immediate destructive read from deceptive read (legacy ID DRF).
    overrides.RDF={...clone(byId.RDF),description:"Read 破壞 cell，該次 read 即回傳錯誤值。",variants:byId.RDF.variants.map(v=>({...clone(v),effect:{...clone(v.effect),timing:"before"}}))};
    overrides.DRF={...clone(byId.DRF),name:"Deceptive read destructive fault (DRDF)",description:"DRDF：讀出原值後破壞 cell；後續 read 才偵測到。內部相容 ID：DRF。"};
    if(profile==="sram")overrides.dIRF={...clone(byId.dIRF),description:"代表性兩次連讀 incorrect-read 模型；實際連讀次數依缺陷設定。",variants:byId.dIRF.variants.map(v=>({...clone(v),trigger:{...clone(v.trigger),repeat:2}}))};
    if(profile==="sttmram")for(const id of config.faults){const source=descriptorSource(profile,id);if(source)overrides[id]={...clone(byId[id]),...overrides[id],descriptorSchema:"user-present-state/v1",sourceText:source,ramsesVariants:parseDescriptorSource(source)};}
    return Object.fromEntries(config.faults.map(id=>[id,{...clone(byId[id]),...overrides[id],...clone(custom[id]||{}),id}]));
  }
  function profileDescriptors(profile,custom={}){return Object.values(profileOverrides(profile,custom))}
  function profileGroup(profile,id){
    const config=memoryProfiles[profile];if(!config?.faults.includes(id))return "不適用此模式";
    if(config.defaults.includes(id))return profile==="sram"?"SRAM 基準":"STT-MRAM 文獻模型";
    return profile==="sram"?"SRAM 進階模型":id==="AF"?"周邊電路子模型":"額外 fault-space 模型";
  }
  function profileRequest(request){
    if(!request.profile)return request;
    const config=memoryProfiles[request.profile];if(!config)throw new Error(`Unknown memory profile: ${request.profile}`);
    const faults=request.faults??config.defaults;
    const invalid=faults.filter(id=>!config.faults.includes(id));
    if(invalid.length)throw new Error(`${config.name} 模式不包含：${invalid.join(", ")}`);
    if(!faults.length)throw new Error("至少選擇一個 fault descriptor");
    return {...request,faults,descriptorOverrides:profileOverrides(request.profile,request.descriptorOverrides)};
  }
  function bit(p,b){
    if(p==="0"||p==="00")return 0;if(p==="1"||p==="11")return 1;
    if(p==="01")return b&1;if(p==="10")return 1-(b&1);
    const group=String(p).match(/^(!?)bg([1-9]\d*)$/);
    if(group)return (Math.floor(b/Number(group[2]))&1)^Number(Boolean(group[1]));
    throw new Error(`Unsupported data background: ${p}`);
  }
  function invertPattern(p){return ({"0":"1","1":"0","00":"11","11":"00","01":"10","10":"01"})[p]||(p.startsWith("!")?p.slice(1):"!"+p)}
  function validateMarch({memory,sequence}){
    const width=Number(memory?.dataWidth),depth=Number(memory?.depth||2);
    if(!Number.isInteger(width)||width<2||width>1024)throw new Error("Data width 必須為 2–1024");
    // Word backgrounds are address-independent; every word starts/ends each
    // element in the same state. One symbolic word suffices for this check.
    const state=Array(width).fill(null);let operations=0;
    for(let ei=0;ei<(sequence||[]).length;ei++)for(let oi=0;oi<sequence[ei].operations.length;oi++){
      const op=sequence[ei].operations[oi];operations++;
      for(let b=0;b<width;b++){
        const expected=bit(String(op.pattern||"0"),b);
        if(op.kind==="w"||op.kind==="ws")state[b]=expected;
        else if(op.kind==="r"&&state[b]!==expected)return {valid:false,element:ei,operation:oi,address:sequence[ei].direction==="down"?depth-1:0,bit:b,expected,actual:state[b],reason:state[b]===null?"Read before initialization":"Fault-free read mismatch"};
      }
    }
    return {valid:Boolean(sequence?.length),operations};
  }
  function wom({dataWidth=2,mode="word"}={}){
    if(!Number.isInteger(dataWidth)||dataWidth<2||dataWidth>1024)throw new Error("WOM data width 必須為 2–1024");
    if(!["word","two-bit","legacy"].includes(mode))throw new Error("Unknown WOM mode");
    const el=(direction,ops)=>({direction,operations:ops.map(([kind,pattern])=>({kind,pattern}))});
    // EMACS §III-D has contradictory M2 arrows in its two listings. Use the
    // explicitly numbered M2 (up). Its M8 read mismatches the M7 final state;
    // change only that expected read, retaining M8's same-value write to 10.
    const elements=[el("up",[["w","00"]]),el("up",[["r","00"],["w","11"],["r","11"]]),el("up",[["r","11"],["w","00"],["r","00"]]),el("down",[["r","00"],["w","11"],["r","11"]]),el("down",[["r","11"],["w","00"]]),el("up",[["r","00"]])];
    const strides=[];for(let stride=1;stride<(mode==="word"?dataWidth:2);stride*=2)strides.push(stride);
    strides.forEach((stride,index)=>{
      const p=stride===1?"01":`bg${stride}`,q=invertPattern(p);
      const tail=[el("up",[["r","00"],["w",p],["r",p]]),el("up",[["r",p],["w",q],["r",q]]),el("down",[["r",q],["w",q],["r",q]]),el("down",[["r",q],["w","11"],["r","11"]]),el("up",[["r","11"]])];
      // Alternate the polarity of subsequent phases: the previous phase's
      // final all-1/all-0 background becomes the next phase's starting value.
      if(index&1)for(const e of tail)for(const op of e.operations)op.pattern=invertPattern(op.pattern);
      elements.push(...tail);
    });
    if(mode==="legacy"){
      elements[2].direction="down";
      elements[8]=el("down",[["r","10"],["w","01"],["r","01"]]);
      elements[9]=el("down",[["r","01"],["w","11"],["r","11"]]);
    }
    const usedN=elements.reduce((n,e)=>n+e.operations.length,0);
    const validation=validateMarch({memory:{depth:2,dataWidth},sequence:elements});
    if(!validation.valid)throw new Error("Internal WOM sequence inconsistency");
    const literal=clone(elements.slice(0,11));literal[2].direction="up";literal[8]=el("down",[["r","01"],["w","10"],["r","10"]]);literal[9]=el("down",[["r","10"],["w","11"],["r","11"]]);
    return {name:mode==="legacy"?"WOM 舊版 26N（歷史比較）":mode==="two-bit"?"WOM EMACS 26N（最小校正）":`WOM 全字寬背景 ${usedN}N（衍生擴充）`,elements,usedN,dataWidth,mode,strides,validation,
      source:"https://doi.org/10.1109/TEST.2016.7805834",sourceSection:"III-D, p. 3",literalValidation:validateMarch({memory:{depth:2,dataWidth},sequence:literal}),
      notes:[mode==="legacy"?"歷史模式保留 v2.39 的 M2、M8、M9，不作為原文忠實重現。":"M2 採原文逐項列式的上行方向；原文另一列式為下行。",mode==="legacy"?"此模式僅用於重現先前比較表數據。":"M8 僅將起始 r01 改為 r10，保留 w10 同值寫入；並非已確認的作者勘誤。",mode==="word"?"全字寬模式為本工具的衍生擴充：13N inter-word 前段＋每組背景 13N。":"26N 僅含 2-bit 週期背景，不代表任意字寬所有 bit pair 都已區分。","每個背景對每一 address 完整寫／讀；N 為每 word 的 operation 數。"]};
  }
  function simulateWom(request){
    const width=Number(request.memory?.dataWidth),mode=request.womMode||"word";
    const algorithm=request.sequence?(request.wordPrepared?{name:request.algorithm||"Word-oriented March",elements:clone(request.sequence),usedN:countN(request.sequence),dataWidth:width,mode,strides:[...new Set(request.sequence.flatMap(e=>e.operations).map(o=>String(o.pattern).replace(/^!/,"")).filter(p=>/^(bg[1-9]\d*|01|10)$/.test(p)).map(p=>p.startsWith("bg")?Number(p.slice(2)):1))],notes:["依所選序列直接模擬；未額外附加 WOM 背景。"],source:"https://doi.org/10.1109/TEST.2016.7805834"}:wordMarch({sequence:request.sequence,dataWidth:width,mode,name:request.algorithm})):wom({dataWidth:width,mode});
    if(request.wordPrepared){if(mode==="legacy")algorithm.strides=[...new Set(algorithm.elements.flatMap(e=>e.operations).filter(o=>["01","10"].includes(o.pattern)).map(()=>1))]}
    const validation=validateMarch({memory:request.memory,sequence:algorithm.elements});
    if(!validation.valid)throw new Error(`無故障讀值不一致：M${validation.element} / operation ${validation.operation} / B${validation.bit}`);
    const prepared={...request,profile:request.profile||"sttmram",sequence:algorithm.elements,algorithm:algorithm.name,operationComplexity:`${algorithm.usedN}N`};
    const interWord=simulate(prepared);
    const overrides=profileOverrides(prepared.profile,request.descriptorOverrides);
    const coupling=Object.values(overrides).filter(d=>d.id!=="AF"&&d.roles?.includes("AGR")&&interWord.models.some(m=>m.id===d.id));
    const intraWordModels=coupling.map(descriptor=>{
      if(descriptor.ramsesVariants)return {id:descriptor.id,status:"unsupported",reason:"此 descriptor 的位置由 SPT 定義；不自動改寫成 intra-word 模型。"};
      const depth=Number(request.memory.depth),width=algorithm.dataWidth,max=depth*width*(width-1)*descriptor.variants.length;
      return simulateDescriptor({...descriptor,description:"同一 word 所有有向 bit pair 的內建數位行為模型。",relation:"same_word_all"},depth,width,algorithm.elements,null,max);
    });
    const count=intraWordModels.reduce((n,m)=>n+(m.injected||0),0),detected=intraWordModels.reduce((n,m)=>n+(m.detected||0),0);
    const intraWord={status:count?"complete":"not-applicable",injected:count,detected,coverage:count?detected/count*100:null,reason:count?undefined:coupling.length?"所選 descriptor 使用 SPT 指定位置，未建立獨立 intra-word 模型。":"未選可執行 coupling 模型"};
    return {algorithm,interWord,intraWord,intraWordModels,scope:"inter-word 與 intra-word 分開報告；intra-word 為所選內建 coupling 行為在同 word 所有有向 bit pair 的數位模擬，非完整物理缺陷重現。"};
  }
  function wordMarch({sequence,dataWidth,mode="word",name="March"}){
    const baseElements=clone(sequence||[]),check=validateMarch({memory:{dataWidth},sequence:baseElements});
    if(!check.valid)throw new Error(`核心序列無故障讀值不一致：M${check.element} / operation ${check.operation}`);
    const suite=wom({dataWidth,mode}),elements=clone(baseElements);
    if(mode!=="legacy"){
      const writes=baseElements.flatMap(e=>e.operations).filter(o=>o.kind==="w"||o.kind==="ws"),last=writes.at(-1)?.pattern;
      const values=Array.from({length:dataWidth},(_,b)=>bit(last,b));
      const uniform=values.every(v=>v===values[0]);
      if(!uniform)elements.push({direction:"up",operations:[{kind:"w",pattern:"0"}]});
      const tail=clone(suite.elements.slice(6));
      if(uniform&&values[0]===1)for(const e of tail)for(const op of e.operations)op.pattern=invertPattern(op.pattern);
      elements.push(...tail);
    }
    const validation=validateMarch({memory:{dataWidth},sequence:elements});
    if(!validation.valid)throw new Error("WOM conversion produced inconsistent reads");
    const usedN=countN(elements),baseN=countN(baseElements);
    return {...suite,name:mode==="legacy"?`${name}（歷史核心）`:`${name} → WOM ${usedN}N`,elements,baseElements,usedN,baseN,intraN:usedN-baseN,validation,wordOriented:mode!=="legacy",notes:[`核心 ${baseN}N＋word-oriented 背景 ${usedN-baseN}N。`,"所有方法套用相同背景流程；轉換後 N 重新計數。",...suite.notes]};
  }
  function searchWom(request){
    const width=Number(request.memory?.dataWidth),mode=request.womMode||"word";
    const overhead=mode==="legacy"?0:wom({dataWidth:width,mode}).usedN-13;
    const maximum=request.maxN;
    if(maximum<overhead+1)throw new Error(`此 word width 的 WOM 背景需要 ${overhead}N；Maximum N 至少 ${overhead+1}N（包含核心）。`);
    const convert=elements=>wordMarch({sequence:elements,dataWidth:width,mode,name:"Custom March"});
    const snapshot=c=>{if(!c)return null;const a=convert(c.elements);return {...c,basis:"wom-pending",targetMet:false,baseN:c.usedN,usedN:a.usedN,elements:a.elements,estimatedCost:a.elements.reduce((sum,e)=>sum+e.operations.reduce((n,o)=>n+(o.kind==="r"?(request.operationCosts?.read||1):(request.operationCosts?.write||1)),0),0)}};
    const result=searchMarch({...request,maxN:maximum-overhead,onProgress:typeof request.onProgress==="function"?p=>request.onProgress({...p,stage:p.stage==="complete"?"verifying":p.stage,maxN:maximum,n:p.n?Math.min(maximum,p.n+overhead):0,bestN:p.bestN==null?null:p.bestN+overhead,solutionN:p.solutionN==null?null:p.solutionN+overhead,leadingCandidate:snapshot(p.leadingCandidate),verifyingCandidate:snapshot(p.verifyingCandidate),bestVerifiedCandidate:snapshot(p.bestVerifiedCandidate)}):undefined});
    const candidates=result.candidates.map(c=>{
      const a=convert(c.elements),full=simulate({...request,sequence:a.elements,algorithm:a.name,operationComplexity:`${a.usedN}N`});
      const unavailable=full.models.filter(m=>["unsupported","not-applicable"].includes(m.status)).map(m=>m.id);
      const unmet=full.models.filter(m=>!unavailable.includes(m.id)&&(m.status!=="complete"||!m.injected||m.detected<Math.ceil((request.coverageTargets?.[m.id]??request.coverageTarget??100)*m.injected/100-1e-8))).map(m=>m.id);
      const met=!unmet.length&&full.models.some(m=>m.status==="complete"&&m.injected>0);
      return {...c,...snapshot(c),basis:"full-geometry",targetMet:met,met,unmet,unavailable,name:`Word-oriented March ${a.usedN}N · Candidate ${c.rank}`,wordOriented:mode!=="legacy",womMode:mode,womWidth:width,baseElements:a.baseElements,baseN:a.baseN,intraN:a.intraN,result:full,coverages:Object.fromEntries(full.models.map(m=>[m.id,m.coverage]))};
    }).filter(c=>c.usedN<=maximum);
    if(typeof request.onProgress==="function")request.onProgress({stage:"complete",maxN:maximum,n:result.stoppedAtN+overhead,solutionN:candidates[0]?.usedN,targetMet:Boolean(candidates[0]?.met),leadingCandidate:candidates[0],frontierLimit:request.frontierLimit??16,evaluatedCandidates:result.evaluatedCandidates,verifiedCandidates:candidates.length,elapsedSeconds:result.elapsedSeconds,kept:candidates.length});
    return {...result,candidates,maxN:maximum,stoppedAtN:result.stoppedAtN+overhead,wordOriented:mode!=="legacy",intraN:overhead};
  }
  function* roleMaps(depth,width,relation){
    if(relation==="same_word_all"){for(let a=0;a<depth;a++)for(let b=0;b<width;b++)for(let v=0;v<width;v++)if(b!==v)yield {AGR:[a,b],VTM:[a,v]};return}
    if(relation==="single"){for(let a=0;a<depth;a++)for(let b=0;b<width;b++)yield {VTM:[a,b]};return}
    if(relation==="same_word_adjacent"){for(let a=0;a<depth;a++)for(let b=0;b<width-1;b++){yield {AGR:[a,b],VTM:[a,b+1]};yield {AGR:[a,b+1],VTM:[a,b]}}return}
    if(relation==="adjacent_address"){for(let a=0;a<depth-1;a++)for(let b=0;b<width;b++){yield {AGR:[a,b],VTM:[a+1,b]};yield {AGR:[a+1,b],VTM:[a,b]}}return}
    throw new Error(`Unsupported address relation: ${relation}`);
  }
  function matches(t,op,target,before,writes,hasPredecessor=false){
    if(t.operation!==op||(t.target||"VTM")!==target)return false;
    if(t.requires_predecessor&&!hasPredecessor)return false;
    if(t.value!==undefined&&writes[target]!==Number(t.value))return false;
    if(t.state!==undefined&&t.state!=="*"&&before[target]!==Number(t.state))return false;
    if(t.transition&&t.transition!=="*"){
      if((op!=="write"&&op!=="write_short")||t.transition!==`${before[target]}->${writes[target]}`)return false;
    }
    return Object.entries(t.requires||{}).every(([r,v])=>before[r]===Number(v));
  }
  function stateEffect(states,target,action,before){
    if(!action||action==="none")return;
    if(action==="hold")states[target]=before[target];
    else if(action==="flip")states[target]=1-before[target];
    else if(action==="force0")states[target]=0;
    else if(action==="force1")states[target]=1;
  }
  const outputEffect=(v,a)=>!a||a==="stored"?v:a==="invert"?1-v:a==="force0"?0:1;
  function setupReady(trigger,effect,states){
    const target=trigger.target||"VTM";
    let required=null;
    if(trigger.transition&&trigger.transition!=="*")required=Number(String(trigger.transition).split("->")[0]);
    else if(trigger.state!==undefined&&trigger.state!=="*")required=Number(trigger.state);
    else if(effect.state==="force0")required=0;
    else if(effect.state==="force1")required=1;
    if(required!==null&&states[target]!==required)return false;
    return Object.entries(trigger.requires||{}).every(([role,value])=>states[role]===Number(value));
  }
  function instanceDescriptorState(trigger,effect,golden,faulty,repeats,need,activated,detected){
    const pending=Object.keys(faulty).some(role=>faulty[role]!==golden[role]);
    const setup=setupReady(trigger,effect,faulty);
    const progress=Math.min(Math.max(repeats,0),Math.max(need-1,0));
    if(detected)return {label:"DETECTED",rank:1000,progress,need,killed:false};
    if(activated&&pending)return {label:"ACTIVATED",rank:800,progress,need,killed:false};
    if(progress>0)return {label:"PROGRESS",rank:400+Math.round(progress/need*300),progress,need,killed:false};
    if(setup)return {label:"SETUP",rank:200,progress:0,need,killed:false};
    return {label:activated?"KILLED":"INACTIVE",rank:0,progress:0,need,killed:activated};
  }
  function simulateInstance(descriptor,variant,roles,elements){
    const golden={},faulty={}; Object.keys(roles).forEach(r=>golden[r]=faulty[r]=0);
    if(variant.initial_state!==undefined)faulty[variant.effect.target||"VTM"]=Number(variant.initial_state);
    const trigger=variant.trigger,effect=variant.effect,need=Math.max(1,Number(trigger.repeat||1));
    let repeats=0,activated=false,globalStep=0;
    const applyStaticCoupling=()=>{if(variant.stateCoupling&&faulty.AGR===variant.stateCoupling.aggressorState){faulty.VTM=variant.stateCoupling.forcedValue;activated=true}};
    applyStaticCoupling();
    const addresses=[...new Set(Object.values(roles).map(x=>x[0]))].sort((a,b)=>a-b);
    const at={}; Object.entries(roles).forEach(([r,l])=>(at[l[0]]||(at[l[0]]=[])).push(r));
    for(let ei=0;ei<elements.length;ei++){
      // A new March element is a new full-memory pass. Dynamic consecutive-access
      // triggers must restart here because other addresses were visited in between.
      if(need>1)repeats=0;
      const element=elements[ei],ordered=element.direction==="down"?[...addresses].reverse():addresses;
      for(const address of ordered){
        const local=at[address];
        for(let oi=0;oi<(element.operations||[]).length;oi++){
          globalStep++; const operation=element.operations[oi],kind=operation.kind,pattern=String(operation.pattern||"0");
          const before={...faulty},writes={}; Object.keys(roles).forEach(r=>writes[r]=bit(pattern,roles[r][1]));
          const target=trigger.target||"VTM",op=kind==="w"?"write":kind==="ws"?"write_short":kind==="r"?"read":"idle";
          const matched=local.includes(target)&&matches(trigger,op,target,before,writes,oi>0);
          repeats=matched?repeats+1:0; const fires=matched&&repeats>=need;
          if(kind==="w"||kind==="ws"){
            local.forEach(r=>golden[r]=faulty[r]=writes[r]);
            if(fires){activated=true;stateEffect(faulty,effect.target||"VTM",effect.state,before)}
            applyStaticCoupling();
            continue;
          }
          if(kind==="idle"){
            if(fires){activated=true;stateEffect(faulty,effect.target||"VTM",effect.state,before)}
            continue;
          }
          if(kind!=="r")throw new Error(`Unsupported operation: ${kind}`);
          if(fires&&effect.timing==="before")stateEffect(faulty,effect.target||"VTM",effect.state,before);
          const faultyOut={},goldenOut={}; local.forEach(r=>{faultyOut[r]=faulty[r];goldenOut[r]=golden[r]});
          if(fires){activated=true;const outTarget=effect.target||"VTM";if(outTarget in faultyOut)faultyOut[outTarget]=outputEffect(faultyOut[outTarget],effect.read_output)}
          for(const role of local)if(faultyOut[role]!==goldenOut[role])return {detected:true,activated,witness:{instance:`${variant.id} · ${Object.entries(roles).map(([r,l])=>`${r}=A${l[0]}/B${l[1]}`).join(", ")}`,element:`M${ei}`,operation_index:oi,global_projected_step:globalStep,address,bit:roles[role][1],role,operation:`r${pattern}`,golden_output:goldenOut[role],faulty_output:faultyOut[role]},descriptorState:instanceDescriptorState(trigger,effect,golden,faulty,repeats,need,activated,true)};
          if(fires&&effect.timing!=="before")stateEffect(faulty,effect.target||"VTM",effect.state,before);
        }
      }
    }
    const terminalKey=JSON.stringify([golden,faulty,Math.min(repeats,need),activated]);
    return {detected:false,activated,witness:null,terminalKey,descriptorState:instanceDescriptorState(trigger,effect,golden,faulty,repeats,need,activated,false)};
  }
  function ramsesConditionMatches(condition,kind,value,before,after,hasPredecessor){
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
  function ramsesSetupReady(conditions,state){
    return conditions.some(condition=>{
      const flag=String(condition.flag||"").toUpperCase();
      if(["R0","UTR","NW0","IDLE0"].includes(flag))return state===0;
      if(["R1","DTR","NW1","IDLE1"].includes(flag))return state===1;
      return true;
    });
  }
  function simulateRamsesInstance(variant,roles,elements){
    const states={};Object.keys(roles).forEach(role=>states[role]=0);
    const agrRole=variant.suspect==="@"?"VTM":"AGR",vtmRole="VTM",addresses=[...new Set(Object.values(roles).map(location=>location[0]))].sort((a,b)=>a-b),at={};
    Object.entries(roles).forEach(([role,location])=>(at[location[0]]||(at[location[0]]=[])).push(role));
    let pending=false,activated=false,recovered=false,maxProgress=0,agrRuns=new Map(),globalStep=0,vtmAccessStep=0,activatedAtVtmStep=-1;
    for(let ei=0;ei<elements.length;ei++){
      agrRuns=new Map();const element=elements[ei],ordered=element.direction==="down"?[...addresses].reverse():addresses;
      for(const address of ordered)for(let oi=0;oi<(element.operations||[]).length;oi++){
        globalStep++;const operation=element.operations[oi],kind=operation.kind,pattern=String(operation.pattern||"0"),local=at[address],ctx={};if(local.includes(vtmRole))vtmAccessStep++;
        for(const role of local){const before=states[role],value=bit(pattern,roles[role][1]),after=(kind==="w"||kind==="ws")?value:before;ctx[role]={before,value,after}}
        if(!pending&&local.includes(agrRole))for(let ci=0;ci<(variant.agr||[]).length;ci++){
          const condition=variant.agr[ci],c=ctx[agrRole],matched=descriptorPresentMatches(variant,states,agrRole)&&ramsesConditionMatches(condition,kind,c.value,c.before,c.after,oi>0),run=matched?(agrRuns.get(ci)||0)+1:0,need=Math.max(1,Number(condition.repeat||1));
          agrRuns.set(ci,run);maxProgress=Math.max(maxProgress,Math.min(run,need));if(matched&&run>=need){pending=true;activated=true;activatedAtVtmStep=vtmAccessStep}
        }
        if(pending&&local.includes(vtmRole)){
          const c=ctx[vtmRole],matches=conditions=>(conditions||[]).some(condition=>{const timing=condition.timing||"any",timingMatches=timing==="next"?vtmAccessStep>activatedAtVtmStep:timing==="same"?vtmAccessStep===activatedAtVtmStep:true;return timingMatches&&ramsesConditionMatches(condition,kind,c.value,c.before,c.after,oi>0)});
          if(vtmAccessStep>activatedAtVtmStep&&matches(variant.rcv)){pending=false;recovered=true;agrRuns=new Map()}
          else if(matches(variant.vtm))return {detected:true,activated:true,witness:{instance:`${variant.id} · ${Object.entries(roles).map(([role,location])=>`${role}=A${location[0]}/B${location[1]}`).join(", ")}`,element:`M${ei}`,operation_index:oi,global_projected_step:globalStep,address,bit:roles[vtmRole][1],role:vtmRole,operation:`${kind}${pattern}`,golden_output:bit(pattern,roles[vtmRole][1]),faulty_output:1-bit(pattern,roles[vtmRole][1])},descriptorState:{label:"DETECTED",rank:1000,progress:maxProgress,need:Math.max(...(variant.agr||[]).map(condition=>Number(condition.repeat||1)),1),killed:false}};
        }
        if(kind==="w"||kind==="ws")for(const role of local)states[role]=ctx[role].after;
      }
    }
    const need=Math.max(...(variant.agr||[]).map(condition=>Number(condition.repeat||1)),1),setup=descriptorPresentMatches(variant,states,agrRole)&&ramsesSetupReady(variant.agr||[],states[agrRole]);
    const descriptorState=pending?{label:"ACTIVATED",rank:800,progress:maxProgress,need,killed:false}:maxProgress>0&&maxProgress<need?{label:"PROGRESS",rank:400+Math.round(maxProgress/need*300),progress:maxProgress,need,killed:false}:setup?{label:"SETUP",rank:200,progress:0,need,killed:false}:{label:recovered?"KILLED":"INACTIVE",rank:0,progress:0,need,killed:recovered};
    const terminalKey=JSON.stringify([states,pending,[...agrRuns].map(([index,run])=>[index,Math.min(run,Number(variant.agr[index].repeat||1))]),pending?Math.min(1,vtmAccessStep-activatedAtVtmStep):0]);
    return {detected:false,activated,witness:null,terminalKey,descriptorState};
  }
  function simulateRamsesDescriptor(d,depth,width,elements,maxInstances,includeDescriptorStates=false){
    const variants=d.ramsesVariants||[],relation=variants.some(variant=>variant.suspect==="#")?"adjacent_address":variants.some(variant=>variant.suspect==="*")?"same_word_adjacent":"single",maps=[...roleMaps(depth,width,relation)],total=maps.length*variants.length;
    if(!variants.length)return {id:d.id,name:d.name,description:d.description,status:"unsupported",reason:"Editable descriptor 沒有可執行 variant。",injected:0,detected:0,undetected:0,coverage:null};
    if(total>maxInstances)return {id:d.id,name:d.name,description:d.description,status:"limit",reason:`${total.toLocaleString()} instances 超過 ${maxInstances.toLocaleString()} 上限。`,injected:total,activated:0,detected:0,undetected:total,coverage:null};
    let detected=0,activated=0,first=null;const instanceStates=[],terminalStates=[];
    for(const variant of variants)for(const roles of maps){const outcome=simulateRamsesInstance(variant,roles,elements);if(outcome.activated)activated++;if(outcome.detected){detected++;if(!first)first=outcome.witness}if(includeDescriptorStates){instanceStates.push(outcome.descriptorState.rank);terminalStates.push(outcome.detected?"D":outcome.terminalKey)}}
    const result={id:d.id,name:d.name,description:d.description,status:"complete",relation,injected:total,activated,detected,undetected:total-detected,coverage:total?Math.round(detected/total*1e8)/1e6:null,first_detection:first};
    if(includeDescriptorStates){result.instanceStates=instanceStates;result.descriptorProgress=instanceStates.length?Math.round(instanceStates.reduce((sum,value)=>sum+value,0)/instanceStates.length*1e4)/1e4:0;result.stateCounts=instanceStates.reduce((counts,value)=>{const label=value>=1000?"DETECTED":value>=800?"ACTIVATED":value>=400?"PROGRESS":value>=200?"SETUP":"INACTIVE";counts[label]=(counts[label]||0)+1;return counts},{})}
    if(includeDescriptorStates)result.terminalStates=terminalStates;
    return result;
  }
  function simulateDescriptor(d,depth,width,elements,override,maxInstances,includeDescriptorStates=false){
    if(!d.supported||d.detection_mode==="stochastic")return {id:d.id,name:d.name,description:d.description,status:"unsupported",reason:d.unsupported_reason,injected:0,detected:0,undetected:0,coverage:null};
    if(d.required_operation&&!elements.some(element=>(element.operations||[]).some(operation=>operation.kind===d.required_operation)))return {id:d.id,name:d.name,description:d.description,status:"not-applicable",reason:d.not_applicable_reason||`需要 ${d.required_operation} operation。`,injected:0,activated:0,detected:0,undetected:0,coverage:null};
    if(d.ramsesVariants)return simulateRamsesDescriptor(d,depth,width,elements,maxInstances,includeDescriptorStates);
    const relation=d.relation;
    const multiplicity=relation==="same_word_all"&&!includeDescriptorStates?depth:1;
    const maps=[...roleMaps(multiplicity>1?1:depth,width,relation)],total=maps.length*d.variants.length*multiplicity;
    if(total>maxInstances)return {id:d.id,name:d.name,description:d.description,status:"limit",reason:`${total.toLocaleString()} instances 超過 ${maxInstances.toLocaleString()} 上限。`,injected:total,activated:0,detected:0,undetected:total,coverage:null};
    let detected=0,activated=0,first=null;const instanceStates=[],terminalStates=[];
    for(const variant of d.variants)for(const roles of maps){const r=simulateInstance(d,variant,roles,elements);if(r.activated)activated+=multiplicity;if(r.detected){detected+=multiplicity;if(!first)first=r.witness}if(includeDescriptorStates){instanceStates.push(r.descriptorState.rank);terminalStates.push(r.detected?"D":r.terminalKey)}}
    const result={id:d.id,name:d.name,description:d.description,status:"complete",relation,injected:total,activated,detected,undetected:total-detected,coverage:total?Math.round(detected/total*1e8)/1e6:null,first_detection:first};
    if(includeDescriptorStates){
      result.instanceStates=instanceStates;
      result.terminalStates=terminalStates;
      result.descriptorProgress=instanceStates.length?Math.round(instanceStates.reduce((sum,value)=>sum+value,0)/instanceStates.length*1e4)/1e4:0;
      result.stateCounts=instanceStates.reduce((counts,value)=>{const label=value>=1000?"DETECTED":value>=800?"ACTIVATED":value>=400?"PROGRESS":value>=200?"SETUP":"INACTIVE";counts[label]=(counts[label]||0)+1;return counts},{});
    }
    return result;
  }
  function simulate(request){
    request=profileRequest(request);
    const started=performance.now(),depth=Number(request.memory&&request.memory.depth),width=Number(request.memory&&request.memory.dataWidth);
    if(!Number.isInteger(depth)||depth<2||depth>65536)throw new Error("Memory depth 必須為 2–65536");
    if(!Number.isInteger(width)||width<2||width>1024)throw new Error("Data width 必須為 2–1024");
    const elements=request.sequence||[];if(!elements.length)throw new Error("至少需要一個 sequence element");
    const faults=request.faults&&request.faults.length?request.faults:descriptors.map(x=>x.id),max=Number(request.maxInstances||250000),relation=request.couplingRelation||"adjacent_address";
    const includeDescriptorStates=Boolean(request.includeDescriptorStates);
    const descriptorOverrides=request.descriptorOverrides||{},models=faults.map(id=>{if(!byId[id])throw new Error(`Unknown descriptor: ${id}`);const descriptor=descriptorOverrides[id]?{...byId[id],...clone(descriptorOverrides[id]),id}:byId[id];return simulateDescriptor(descriptor,depth,width,elements,relation,max,includeDescriptorStates)});
    const complete=models.filter(x=>x.status==="complete"),injected=complete.reduce((s,x)=>s+x.injected,0),detected=complete.reduce((s,x)=>s+x.detected,0);
    return {schema:"sttmram-fault-coverage/v1",profile:request.profile||null,memory:{depth,dataWidth:width},algorithm:request.algorithm||"Custom sequence",operationComplexity:request.operationComplexity,couplingRelation:relation,models,summary:{injected,detected,undetected:injected-detected,weightedCoverage:injected?Math.round(detected/injected*1e8)/1e6:null,executableModels:complete.length,unsupportedModels:models.length-complete.length},elapsedSeconds:Math.round((performance.now()-started)*1000)/1e6};
  }
  const patterns=["0","1","01","10"],directions=["up","down"];
  const countN=e=>e.reduce((s,x)=>s+x.operations.length,0);
  function groupMarchElements(elements){
    // Preserve the real March element boundaries. Operations that are already in
    // one element share one pair of parentheses; equal directions alone do not.
    return (elements||[]).map(element=>({direction:element.direction,operations:(element.operations||[]).map(operation=>({...operation}))}));
  }
  const candidateKey=e=>JSON.stringify(e);
  function normalizeReadPatterns(elements){
    const normalized=clone(elements);let current="0";
    for(const element of normalized)for(const operation of element.operations){if(operation.kind==="w"||operation.kind==="ws")current=operation.pattern;else if(operation.kind==="r")operation.pattern=current}
    return normalized;
  }
  function patternBefore(elements,elementIndex,operationIndex=0){
    let pattern="0";
    for(let ei=0;ei<elements.length;ei++){
      const stop=ei===elementIndex?operationIndex:elements[ei].operations.length;
      for(let oi=0;oi<stop;oi++)if(elements[ei].operations[oi].kind==="w"||elements[ei].operations[oi].kind==="ws")pattern=elements[ei].operations[oi].pattern;
      if(ei===elementIndex)break;
    }
    return pattern;
  }
  function expandTemplate(elements){
    const out=[],push=value=>out.push(normalizeReadPatterns(value));
    // Extend an existing pair of parentheses first. This makes repeated-access
    // descriptors (for example dIRF r0×4) reachable before the evaluation cap
    // is consumed by candidates that start unrelated full-memory passes.
    for(let ei=0;ei<elements.length;ei++){
      const first=patternBefore(elements,ei,0),last=patternBefore(elements,ei,elements[ei].operations.length);
      for(const [where,expected] of [["first",first],["last",last]]){
        const read=clone(elements);where==="first"?read[ei].operations.unshift({kind:"r",pattern:expected}):read[ei].operations.push({kind:"r",pattern:expected});push(read);
        for(const pattern of patterns){const write=clone(elements);where==="first"?write[ei].operations.unshift({kind:"w",pattern}):write[ei].operations.push({kind:"w",pattern});push(write)}
      }
    }
    for(let pos=1;pos<=elements.length;pos++){
      const expected=patternBefore(elements,pos,0);
      for(const direction of directions){
        const read=clone(elements);read.splice(pos,0,{direction,operations:[{kind:"r",pattern:expected}]});push(read);
        for(const pattern of patterns){const write=clone(elements);write.splice(pos,0,{direction,operations:[{kind:"w",pattern}]});push(write)}
      }
    }
    return out;
  }
  function evaluate(elements,faults,descriptorOverrides){
    const result=simulate({memory:{depth:4,dataWidth:2},sequence:elements,faults,couplingRelation:"adjacent_address",maxInstances:10000,includeDescriptorStates:true,descriptorOverrides});
    let sum=0,total=0,detectedModels=0;const coverages={},descriptorProgress={},descriptorStates={},stateCounts={};
    result.models.forEach((m,i)=>{
      coverages[m.id]=m.coverage;descriptorProgress[m.id]=m.descriptorProgress??-1;descriptorStates[m.id]=m.instanceStates||[];stateCounts[m.id]=m.stateCounts||{};
      if(m.coverage!=null){const w=faults.length-i;sum+=m.coverage*w;total+=w;if(m.coverage>0)detectedModels++}
    });
    const stateVector=faults.flatMap(id=>descriptorStates[id]||[]);
    // Preserve the actual unresolved states, not just their SETUP/PROGRESS rank.
    const terminalSignature=JSON.stringify(result.models.map(model=>model.terminalStates||[]));
    return {score:total?Math.round(sum/total*1e6)/1e6:0,detectedModels,coverages,priorityVector:faults.map(id=>coverages[id]==null?-1:Number(coverages[id])),descriptorProgress,descriptorVector:faults.map(id=>descriptorProgress[id]??-1),descriptorStates,stateCounts,stateVector,terminalSignature,canonicalSummary:result.summary};
  }
  function compareCandidates(a,b,faults){
    // Strict priority: finish each fault's detected/progress objective before the
    // next fault is allowed to influence ranking.
    for(let i=0;i<faults.length;i++){
      const detectedDelta=b.priorityVector[i]-a.priorityVector[i];if(detectedDelta)return detectedDelta;
      const progressDelta=b.descriptorVector[i]-a.descriptorVector[i];if(progressDelta)return progressDelta;
    }
    return b.score-a.score||b.detectedModels-a.detectedModels||futurePotential(b.elements)-futurePotential(a.elements)||a.usedN-b.usedN;
  }
  function futurePotential(elements){
    let activePattern=null,readRun=0,transitions=0,lastWrite=null,directionChanges=0,lastDirection=null;const readProgress={};
    for(const element of elements){
      readRun=0;
      if(lastDirection&&lastDirection!==element.direction)directionChanges++;lastDirection=element.direction;
      for(const op of element.operations){
        if(op.kind==="r"&&activePattern!==null){readRun++;readProgress[activePattern]=Math.max(readProgress[activePattern]||0,readRun)}
        else if(op.kind==="w"){readRun=0;activePattern=op.pattern;if(lastWrite!==null&&lastWrite!==op.pattern)transitions++;lastWrite=op.pattern}
      }
    }
    const readScore=Object.entries(readProgress).reduce((sum,[pattern,count])=>sum+Math.min(4,count)*(pattern==="01"||pattern==="10"?2:1),0);
    return readScore*20+transitions*8+directionChanges*2;
  }
  function hybridDominates(a,b){
    // Paper TAGS coverage dominance is the first dimension. Descriptor state is
    // the second dimension, so a path that is preparing/activating a dynamic
    // fault cannot be removed only because its current detected coverage is low.
    if(a.usedN>b.usedN||a.priorityVector.length!==b.priorityVector.length||a.stateVector.length!==b.stateVector.length)return false;
    let better=a.usedN<b.usedN;
    for(let i=0;i<a.priorityVector.length;i++){
      if(a.priorityVector[i]<b.priorityVector[i])return false;
      if(a.priorityVector[i]>b.priorityVector[i])better=true;
    }
    for(let i=0;i<a.stateVector.length;i++){
      if(a.stateVector[i]<b.stateVector[i])return false;
      if(a.stateVector[i]>b.stateVector[i])better=true;
    }
    return better;
  }
  function structuralSignature(candidate){
    const structure=candidate.elements.map(e=>`${e.direction[0]}(${e.operations.map(o=>`${o.kind}${o.pattern}`).join(",")})`);
    return `${candidate.stateVector.join(".")}|${structure.slice(-6).join(";")}`;
  }
  function pruneLevel(candidates,limit,faults){
    const ordered=[...candidates].sort((a,b)=>compareCandidates(a,b,faults)),kept=[],signatures=new Set();
    for(const candidate of ordered){
      const signature=structuralSignature(candidate);if(signatures.has(signature))continue;
      if(kept.some(other=>hybridDominates(other,candidate)))continue;
      for(let i=kept.length-1;i>=0;i--)if(hybridDominates(candidate,kept[i]))kept.splice(i,1);
      signatures.add(signature);kept.push(candidate);
    }
    return kept.sort((a,b)=>compareCandidates(a,b,faults)).slice(0,limit);
  }
  function fullCoverage(candidate){
    const values=candidate.priorityVector.filter(value=>value>=0);
    return values.length>0&&values.every(value=>value>=100);
  }
  function coverageContribution(candidate,parentVector){
    if(!parentVector||candidate.priorityVector.length!==parentVector.length)return true;
    return candidate.priorityVector.some((value,index)=>value>parentVector[index]);
  }
  function descriptorContribution(candidate,parentStateVector){
    if(!parentStateVector||candidate.stateVector.length!==parentStateVector.length)return true;
    return candidate.stateVector.some((value,index)=>value>parentStateVector[index]);
  }
  function descriptorContributionForFault(candidate,parentStates,faultId){
    const current=candidate.descriptorStates[faultId]||[],previous=parentStates?.[faultId]||[];
    if(current.length!==previous.length)return current.length>0;
    return current.some((value,index)=>value>previous[index]);
  }
  function activeTargetFault(candidate,faults){
    if(!candidate)return null;
    for(let i=0;i<faults.length;i++){
      const coverage=candidate.priorityVector[i],progress=candidate.descriptorVector[i];
      if(coverage<0&&progress<0)continue;
      if(coverage<100)return faults[i];
    }
    return null;
  }
  function minimizeCandidate(candidate,faults,descriptorOverrides){
    if(!fullCoverage(candidate))return candidate;
    let elements=clone(candidate.elements),changed=true;
    while(changed){
      changed=false;
      outer:for(let ei=elements.length-1;ei>=0;ei--)for(let oi=elements[ei].operations.length-1;oi>=0;oi--){
        let trial=clone(elements);trial[ei].operations.splice(oi,1);if(!trial[ei].operations.length)trial.splice(ei,1);if(!trial.length)continue;trial=normalizeReadPatterns(trial);
        const assessed={usedN:countN(trial),elements:trial,...evaluate(trial,faults,descriptorOverrides)};
        if(fullCoverage(assessed)){elements=trial;changed=true;break outer}
      }
    }
    return {usedN:countN(elements),elements,...evaluate(elements,faults,descriptorOverrides),irredundant:true};
  }
  function synthesize(request){
    request=profileRequest(request);
    const started=performance.now(),maxN=Number(request.maxN??request.budgetN),frontierLimit=Number(request.frontierLimit??request.attempts??60);
    if(!Number.isInteger(maxN)||maxN<1||maxN>100)throw new Error("Maximum N 必須為 1–100");
    if(!Number.isInteger(frontierLimit)||frontierLimit<10||frontierLimit>1000)throw new Error("Frontier limit 必須為 10–1000");
    const faults=(request.faults||[]).filter(x=>byId[x]),descriptorOverrides=request.descriptorOverrides||{};if(!faults.length)throw new Error("至少選擇一個 fault descriptor");
    let evaluatedCandidates=0,frontier=[],history=[],stopReason="maximum-n";
    const roots=[];for(const pattern of patterns)for(const direction of directions)roots.push([{direction,operations:[{kind:"w",pattern}]}]);
    frontier=roots.map(elements=>({usedN:1,elements,...evaluate(elements,faults,descriptorOverrides)}));evaluatedCandidates+=frontier.length;
    frontier=pruneLevel(frontier,frontierLimit,faults);
    history.push({n:1,generated:roots.length,evaluated:roots.length,contributed:frontier.length,targetContributed:frontier.length,improved:frontier.length,kept:frontier.length,activeFault:activeTargetFault(frontier[0],faults),bestScore:frontier[0]?.score??0,bestDescriptorProgress:frontier[0]?.descriptorVector??[],fullCoverage:frontier.some(fullCoverage)});
    let stoppedAtN=1;
    if(frontier.some(fullCoverage))stopReason="full-coverage";
    for(let n=2;n<=maxN&&stopReason!=="full-coverage";n++){
      const targetFault=activeTargetFault(frontier[0],faults);
      const perParent=frontier.map(parent=>expandTemplate(parent.elements).map(elements=>({elements,parent}))),seen=new Set(),generated=[];
      const evaluationCap=Math.max(frontierLimit,frontierLimit*10);
      for(let round=0;generated.length<evaluationCap;round++){
        let added=false;
        for(const expansions of perParent){
          const item=expansions[round];if(!item)continue;added=true;const key=candidateKey(item.elements);if(seen.has(key))continue;seen.add(key);generated.push(item);if(generated.length>=evaluationCap)break;
        }
        if(!added)break;
      }
      const assessed=generated.map(({elements,parent})=>({usedN:n,elements,parentVector:parent.priorityVector,parentStateVector:parent.stateVector,parentDescriptorStates:parent.descriptorStates,...evaluate(elements,faults,descriptorOverrides)}));evaluatedCandidates+=assessed.length;
      const coverageContributed=assessed.filter(candidate=>coverageContribution(candidate,candidate.parentVector));
      const descriptorContributed=assessed.filter(candidate=>descriptorContribution(candidate,candidate.parentStateVector));
      const contributed=assessed.filter(candidate=>coverageContribution(candidate,candidate.parentVector)||descriptorContribution(candidate,candidate.parentStateVector));
      const targetContributed=targetFault?assessed.filter(candidate=>descriptorContributionForFault(candidate,candidate.parentDescriptorStates,targetFault)):[];
      const pool=contributed.length?contributed:assessed;
      frontier=pruneLevel(pool,frontierLimit,faults);stoppedAtN=n;
      const complete=frontier.some(fullCoverage);history.push({n,generated:generated.length,evaluated:assessed.length,coverageContributed:coverageContributed.length,descriptorContributed:descriptorContributed.length,contributed:contributed.length,targetContributed:targetContributed.length,improved:contributed.length,kept:frontier.length,activeFault:activeTargetFault(frontier[0],faults),bestScore:frontier[0]?.score??0,bestDescriptorProgress:frontier[0]?.descriptorVector??[],fullCoverage:complete});
      if(complete)stopReason="full-coverage";
      if(!frontier.length){stopReason="frontier-empty";break}
    }
    let ranked=[...frontier].sort((a,b)=>compareCandidates(a,b,faults)).slice(0,5);
    ranked=ranked.map(candidate=>minimizeCandidate(candidate,faults,descriptorOverrides)).sort((a,b)=>compareCandidates(a,b,faults));
    const top=ranked.map((x,i)=>({...x,rank:i+1,name:`Hybrid TAGS March ${x.usedN}N · Candidate ${i+1}`}));
    return {schema:"sttmram-tags-synthesis/v5",method:"Hybrid Coverage-Descriptor TAGS",maxN,frontierLimit,stoppedAtN,stopReason,history,canonicalMemory:{depth:4,dataWidth:2},faultPriority:faults,rankingMode:"coverage-contribution-plus-descriptor-pareto-with-strict-priority",activeTargetFault:activeTargetFault(top[0],faults),candidates:top,evaluatedCandidates,elapsedSeconds:Math.round((performance.now()-started)*1000)/1e6,note:"先依論文 TAGS 保留 coverage contribution，再保留 SETUP、PROGRESS、ACTIVATED、DETECTED descriptor contribution；coverage 與 descriptor state 共同做 Pareto dominance，fault priority 只用於超額候選排序。"};
  }
  function analyze(request){
    request=profileRequest(request);
    const started=performance.now(),faults=request.faults||descriptors.map(x=>x.id),elements=groupMarchElements(request.sequence||request.elements||[]),descriptorOverrides=request.descriptorOverrides||{};
    if(!elements.length)throw new Error("Analysis sequence 不可為空");
    const metrics=evaluate(elements,faults,descriptorOverrides),usedN=countN(elements);
    return {schema:"sttmram-tags-analysis/v1",method:"Fixed-Algorithm Fault-Descriptor TAGS Analysis",canonicalMemory:{depth:4,dataWidth:2},faultPriority:faults,candidate:{...metrics,rank:1,name:request.name||`Existing March ${usedN}N`,usedN,elements},elapsedSeconds:Math.round((performance.now()-started)*1000)/1e6};
  }
  // Search by operation count. Compound edits land in their true N bucket.
  // The beam is a heuristic; only full-geometry simulation accepts a solution.
  function searchMarch(request){
    request=profileRequest(request);
    const started=performance.now();
    const {memory,maxInstances,couplingRelation,descriptorOverrides={}}=request;
    const {maxN}=request,limit=request.frontierLimit??16;
    const faults=[...new Set(request.faults||[])].filter(id=>byId[id]);
    const {read=1,write=1}=request.operationCosts||{};
    if(!Number.isInteger(maxN)||maxN<1||maxN>100)throw new Error("Maximum N 必須為 1–100");
    if(!Number.isInteger(limit)||limit<10||limit>1000)throw new Error("Frontier limit 必須為 10–1000");
    if(!faults.length)throw new Error("至少選擇一種 Fault");
    if(![read,write].every(value=>Number.isSafeInteger(value)&&value>0))throw new Error("讀寫成本必須為正整數");
    const targets=Object.fromEntries(faults.map(id=>[id,request.coverageTargets?.[id]??request.coverageTarget??100]));
    if(Object.values(targets).some(value=>!Number.isFinite(value)||value<0||value>100))throw new Error("Coverage 目標必須為 0–100%");
    const cost=elements=>elements.reduce((sum,element)=>sum+element.operations.reduce((total,op)=>total+(op.kind==="r"?read:write),0),0);
    const run=(elements,geometry)=>simulate({profile:request.profile,memory:geometry,sequence:elements,faults,maxInstances,couplingRelation,descriptorOverrides});
    const meets=(detected,injected,target)=>detected>=Math.ceil(target*injected/100-1e-8);
    const classify=result=>{
      const unavailable=result.models.filter(model=>model.status==="unsupported"||model.status==="not-applicable").map(model=>model.id);
      const unmet=result.models.filter(model=>!unavailable.includes(model.id)&&(model.status!=="complete"||!model.injected||!meets(model.detected,model.injected,targets[model.id]))).map(model=>model.id);
      return {unavailable,unmet,met:!unmet.length&&result.models.some(model=>model.injected&&model.status==="complete")};
    };
    const buckets=Array.from({length:maxN+1},()=>new Map()),history=[];
    const checked=new Set(),verified=[];
    let evaluatedCandidates=0,best=null,shortlist=[],stagnantLayers=0,lastProgress=null;
    let progressState={stage:"preparing",n:0,kept:0,activeFault:null},lastReport=-Infinity;
    function candidateSnapshot(candidate){
      if(!candidate)return null;
      return {usedN:candidate.usedN,estimatedCost:candidate.estimatedCost,elements:clone(candidate.elements),
        coverages:candidate.result?Object.fromEntries(candidate.result.models.map(model=>[model.id,model.coverage])):{...candidate.coverages},
        basis:candidate.result?"full-geometry":"canonical",targetMet:candidate.met===true};
    }
    function report(stage,extra={},force=false){
      progressState={...progressState,...extra,stage};
      if(typeof request.onProgress!=="function")return;
      const now=performance.now();if(!force&&now-lastReport<120)return;
      lastReport=now;
      request.onProgress({...progressState,maxN,frontierLimit:limit,evaluatedCandidates,
        verifiedCandidates:verified.length,bestN:best?.usedN??null,bestVerifiedCandidate:candidateSnapshot(best),elapsedSeconds:(now-started)/1000});
    }
    report("preparing",{},true);
    const put=(elements,family,parent=null)=>{
      const usedN=countN(elements);
      if(!usedN||usedN>maxN||(best&&cost(elements)>=best.estimatedCost))return;
      let list=buckets[usedN].get(family);
      if(!list)buckets[usedN].set(family,list=new Map());
      if(list.size<limit*2)list.set(candidateKey(elements),{elements,parent});
    };
    const readContextLimit=Math.max(1,...faults.flatMap(id=>{
      const model=descriptorOverrides[id]||byId[id];
      return (model.ramsesVariants||model.variants||[]).flatMap(variant=>(variant.agr||[variant.trigger]).map(condition=>Number(condition?.repeat||1)));
    }));
    const contextKey=elements=>{
      const last=elements.at(-1),operations=last.operations,op=operations.at(-1);
      let reads=0;for(let i=operations.length-1;i>=0&&operations[i].kind==="r";i--)reads++;
      // Include continuation context: splitting a read run changes what a later
      // extension can activate even when the current terminal ranks are equal.
      return [last.direction,op.kind,op.pattern,Math.min(reads,readContextLimit),operations.length>1];
    };
    const assess=elements=>{
      const metrics=evaluate(elements,faults,descriptorOverrides);
      return {elements,usedN:countN(elements),estimatedCost:cost(elements),...metrics,
        searchStateKey:JSON.stringify([metrics.terminalSignature,contextKey(elements)])};
    };
    function verify(candidate){
      const key=candidateKey(candidate.elements);
      if(checked.has(key))return null;
      checked.add(key);
      const previousStage=progressState.stage;
      report("verifying",{candidateN:candidate.usedN,verifyingCandidate:candidateSnapshot(candidate)},true);
      const result=run(candidate.elements,memory),status=classify(result);
      const entry={...candidate,...status,result};
      verified.push(entry);
      if(entry.met&&(!best||entry.estimatedCost<best.estimatedCost||entry.estimatedCost===best.estimatedCost&&entry.elements.length<best.elements.length))best=entry;
      report(previousStage,{candidateN:null,verifyingCandidate:null},true);
      return entry;
    }
    function compare(a,b){
      if(a.met!==b.met)return a.met?-1:1;
      if(a.met)return a.estimatedCost-b.estimatedCost||a.usedN-b.usedN||a.elements.length-b.elements.length;
      for(const id of faults){
        const coverage=entry=>(entry.result?entry.result.models.find(model=>model.id===id)?.coverage:entry.coverages[id])??-1;
        const delta=Math.min(targets[id],coverage(b))-Math.min(targets[id],coverage(a));
        if(delta)return delta;
      }
      for(let i=0;i<faults.length;i++){
        const delta=b.descriptorVector[i]-a.descriptorVector[i];if(delta)return delta;
      }
      return a.estimatedCost-b.estimatedCost||a.usedN-b.usedN||a.elements.length-b.elements.length;
    }
    function retain(candidates){
      const retained=[],states=new Set();
      for(const candidate of candidates.sort(compare)){
        const elements=candidate.elements;
        const signature=candidate.searchStateKey;
        if(states.has(signature))continue;
        states.add(signature);
        retained.push(candidate);
        if(retained.length>=limit)break;
      }
      return retained;
    }
    // Expand the final element and independently try whole-memory passes.
    // Reading an already-activated victim is tried before starting a new write.
    function* extensions(candidate){
      const elements=candidate.elements,last=elements.at(-1),background=patternBefore(elements,elements.length);
      const missing=faults.filter(id=>candidate.coverages[id]!=null&&candidate.coverages[id]<targets[id]);
      const repeats=new Set(),targetWrites=new Set();
      for(const id of missing){
        const model=descriptorOverrides[id]||byId[id];
        for(const variant of model.ramsesVariants||model.variants||[]){
          const triggers=variant.agr||[variant.trigger];
          for(const trigger of triggers){
            if(trigger?.repeat>1)repeats.add(trigger.repeat);
            const flag=trigger?.flag;
            const target=trigger?.transition?.at(-1)??trigger?.value??
              ({W0:"0",W1:"1",NW0:"0",NW1:"1",UTR:"1",DTR:"0"})[flag];
            if(target!=null)targetWrites.add(String(target));
          }
        }
      }
      const writes=[...new Set([...targetWrites,...patterns.filter(pattern=>pattern!==background),background])];
      const r={kind:"r",pattern:background};
      const extend=operations=>[...elements.slice(0,-1),{...last,operations:[...last.operations,...operations]}];
      yield [extend([r]),"extend"];
      for(const direction of directions)yield [[...elements,{direction,operations:[r]}],"pass"];
      for(const repeat of repeats){
        let trailing=0;
        for(let i=last.operations.length-1;i>=0&&last.operations[i].kind==="r";i--)trailing++;
        if(repeat-trailing>1)yield [extend(Array.from({length:repeat-trailing},()=>r)),"repeat"];
      }
      for(const pattern of writes){
        const w={kind:"w",pattern},verify={kind:"r",pattern};
        yield [extend([w]),"extend"];
        yield [extend([w,verify]),"pair"];
        for(const direction of directions){
          yield [[...elements,{direction,operations:[w]}],"pass"];
          yield [[...elements,{direction,operations:[r,w]}],"march"];
          yield [[...elements,{direction,operations:[w,verify]}],"march"];
        }
      }
    }
    for(const pattern of patterns)for(const direction of directions)put([{direction,operations:[{kind:"w",pattern}]}],"root");
    const seeds=request.seeds||[];
    report("seeds",{},true);
    const combinations=seeds.flatMap((left,index)=>seeds.slice(index+1).map(right=>[...left,...right]));
    for(const elements of [...seeds,...combinations,seeds.flat()]){
      if(countN(elements)>maxN||!countN(elements))continue;
      const candidate=assess(elements);
      verify(candidate);
      // Keep shorter prefixes of known algorithms eligible for recombination.
      for(let end=1;end<=elements.length;end++)put(elements.slice(0,end),"seed");
    }
    for(let n=1;n<=maxN;n++){
      if(best&&n*Math.min(read,write)>=best.estimatedCost)break;
      report("expanding",{n,kept:0},true);
      const layer=new Map();let rejectedNoContribution=0;
      function add(elements,parent=null){
        const key=candidateKey(elements);
        if(!layer.has(key)&&(!best||cost(elements)<best.estimatedCost)){
          const candidate=assess(elements);
          evaluatedCandidates++;
          report(progressState.stage);
          const previousCoverage=parent?.contributionCoverage||parent?.priorityVector;
          const previousStates=parent?.contributionStates||parent?.stateVector;
          // Compare against the entire path's high-water marks. Resetting and
          // re-creating an already-seen SETUP/PROGRESS state is not new work.
          const seenStates=parent?.seenTerminalStates||[parent?.searchStateKey];
          const newPreparation=parent&&!seenStates.includes(candidate.searchStateKey);
          if(parent&&!newPreparation&&!coverageContribution(candidate,previousCoverage)&&!descriptorContribution(candidate,previousStates)){
            rejectedNoContribution++;return;
          }
          candidate.contributionCoverage=candidate.priorityVector.map((value,i)=>Math.max(value,previousCoverage?.[i]??-1));
          candidate.contributionStates=candidate.stateVector.map((value,i)=>Math.max(value,previousStates?.[i]??-1));
          candidate.seenTerminalStates=[...(parent?seenStates:[]),candidate.searchStateKey];
          layer.set(key,candidate);
        }
      }
      for(const family of buckets[n].values())for(const entry of family.values())add(entry.elements,entry.parent);
      buckets[n].clear();
      let beam=retain([...layer.values()]);
      const leader=[...beam].sort(compare)[0];
      const progress=leader?JSON.stringify([leader.priorityVector,leader.descriptorVector]):null;
      stagnantLayers=progress!==null&&progress===lastProgress?stagnantLayers+1:0;lastProgress=progress;
      // Every distinct retained state gets a turn. Prefer write/read boundaries
      // for unresolved coupling/address faults and avoid breaking required runs.
      const proposals=beam.map(candidate=>{
        const missing=faults.filter(id=>candidate.coverages[id]!=null&&candidate.coverages[id]<targets[id]);
        const crossCell=missing.some(id=>(descriptorOverrides[id]||byId[id]).roles?.includes("AGR")||id==="AF");
        const cuts=[];
        candidate.elements.forEach((element,index)=>{
          for(let cut=1;cut<element.operations.length;cut++){
            const left=element.operations[cut-1],right=element.operations[cut];
            const priority=(crossCell&&left.kind!==right.kind?4:0)-(left.kind==="r"&&right.kind==="r"?2:0);
            for(const direction of [element.direction==="up"?"down":"up",element.direction])cuts.push({candidate,index,cut,direction,priority});
          }
        });
        return cuts.sort((a,b)=>b.priority-a.priority||b.index-a.index||a.cut-b.cut);
      });
      const splitBudget=limit*4*(1+Math.min(stagnantLayers,3));
      report("splitting",{kept:beam.length,splitBudget,activeFault:activeTargetFault(leader,faults),leadingCandidate:candidateSnapshot(leader)},true);
      let splitEvaluated=0;const splitParents=new Set();
      for(let round=0;splitEvaluated<splitBudget&&proposals.some(cuts=>round<cuts.length);round++){
        for(let i=0;i<proposals.length&&splitEvaluated<splitBudget;i++){
          const proposal=proposals[i][round];if(!proposal)continue;
          const {candidate,index,cut,direction}=proposal,element=candidate.elements[index];
          add([...candidate.elements.slice(0,index),
            {...element,operations:element.operations.slice(0,cut)},
            {direction,operations:element.operations.slice(cut)},...candidate.elements.slice(index+1)],candidate);
          splitEvaluated++;splitParents.add(i);
        }
      }
      beam=retain([...layer.values()]);
      shortlist=[...shortlist,...beam].sort(compare).slice(0,8);
      const ready=beam.filter(candidate=>faults.some(id=>candidate.coverages[id]!=null)&&faults.every(id=>candidate.coverages[id]==null||candidate.coverages[id]>=targets[id]));
      ready.sort((a,b)=>a.estimatedCost-b.estimatedCost);
      for(const candidate of ready.slice(0,6))if(!best||candidate.estimatedCost<best.estimatedCost)verify(candidate);
      history.push({n,kept:beam.length,generated:layer.size,rejectedNoContribution,splitBudget,splitEvaluated,splitParents:splitParents.size,stagnantLayers,activeFault:activeTargetFault([...beam].sort(compare)[0],faults)});
      report("layer-complete",{kept:beam.length,activeFault:history.at(-1).activeFault,rejectedNoContribution,splitEvaluated,leadingCandidate:candidateSnapshot([...beam].sort(compare)[0])},true);
      const iterators=beam.map(extensions);
      for(let next=iterators.map(iterator=>iterator.next());next.some(item=>!item.done);next=iterators.map(iterator=>iterator.next())){
        for(let i=0;i<next.length;i++)if(!next[i].done)put(...next[i].value,beam[i]);
      }
    }
    // Descriptor-guided preparation/activation/observation blocks. Evaluate the
    // whole block so a necessary background write may temporarily leave ranks flat.
    // This is a greedy complement to the beam, not a claim of exhaustive search.
    function completeCoupling(start){
      report("coupling",{},true);
      let current=start;
      const coupling=faults.filter(id=>["CFwd","CFid","CFin","CFst"].includes(id));
      if(!coupling.length)return current;
      while(current.usedN<maxN){
        let next=null;
        for(const from of patterns)for(const to of patterns){
          const background=patternBefore(current.elements,current.elements.length);
          const block=[...(from===background?[]:[{kind:"w",pattern:from}]),{kind:"w",pattern:to},{kind:"r",pattern:to}];
          const last=current.elements.at(-1);
          const elements=[...current.elements.slice(0,-1),{...last,operations:[...last.operations,...block]}];
          if(countN(elements)>maxN)continue;
          const trial=assess(elements);evaluatedCandidates++;
          report("coupling");
          if(!coupling.some(id=>trial.coverages[id]>current.coverages[id]))continue;
          if(faults.some(id=>current.coverages[id]!=null&&trial.coverages[id]<current.coverages[id]))continue;
          if(!next||compare(trial,next)<0)next=trial;
        }
        if(!next)break;
        current=next;
        verify(current);
        if(faults.every(id=>current.coverages[id]==null||current.coverages[id]>=targets[id]))break;
      }
      return current;
    }
    for(const candidate of shortlist.slice(0,2))completeCoupling(candidate);
    // Retain a short construction path too: long high-ranking beam entries
    // may have no N budget left for the missing coupling backgrounds.
    if(faults.some(id=>["CFwd","CFid","CFin","CFst"].includes(id)))
      completeCoupling(assess([{direction:"up",operations:[{kind:"w",pattern:"0"}]}]));
    for(const candidate of shortlist)if(!best||candidate.estimatedCost<best.estimatedCost)verify(candidate);
    // Remove redundant operations or join adjacent passes only after full verification.
    if(best){
      report("minimizing",{},true);
      let trials=0,improved=true;
      while(improved&&trials<32){
        improved=false;
        const current=best;
        outer:for(let ei=current.elements.length-1;ei>=0;ei--){
          const element=current.elements[ei];
          if(ei>0&&trials<32){
            const previous=current.elements[ei-1];
            if(previous.direction===element.direction){
              const trial=[...current.elements.slice(0,ei-1),
                {...previous,operations:[...previous.operations,...element.operations]},...current.elements.slice(ei+1)];
              trials++;
              if(verify(assess(trial))?.met){improved=true;break outer;}
            }
          }
          for(let oi=element.operations.length-1;oi>=0&&trials<32;oi--){
            let trial=clone(current.elements);
            trial[ei].operations.splice(oi,1);
            if(!trial[ei].operations.length)trial.splice(ei,1);
            if(!trial.length||trial[0].operations[0].kind!=="w")continue;
            trial=normalizeReadPatterns(trial);
            trials++;
            if(verify(assess(trial))?.met){improved=true;break outer;}
          }
        }
      }
    }
    const candidates=verified.sort(compare).slice(0,5).map((entry,index)=>({
      ...entry,rank:index+1,name:`Descriptor Beam March ${entry.usedN}N · Candidate ${index+1}`,
      coverages:Object.fromEntries(entry.result.models.map(model=>[model.id,model.coverage]))
    }));
    report("complete",{n:history.at(-1)?.n??0,solutionN:candidates[0]?.usedN??null,targetMet:Boolean(candidates[0]?.met),leadingCandidate:candidateSnapshot(candidates[0])},true);
    return {candidates,history,targets,evaluatedCandidates,maxN,frontierLimit:limit,stoppedAtN:history.at(-1)?.n??0,
      activeTargetFault:candidates[0]?.unmet[0],elapsedSeconds:(performance.now()-started)/1000};
  }
  function optimize(request){
    request=profileRequest(request);
    const started=performance.now(),faults=request.faults||descriptors.map(x=>x.id),descriptorOverrides=request.descriptorOverrides||{};let elements=groupMarchElements(request.sequence||request.elements||[]);
    if(!elements.length)throw new Error("Optimization sequence 不可為空");
    const originalN=countN(elements),baseline=evaluate(elements,faults,descriptorOverrides),preserves=metrics=>faults.every(id=>baseline.coverages[id]==null||Number(metrics.coverages[id])>=Number(baseline.coverages[id]));
    let removedN=0,passes=0,changed=true;
    while(changed){changed=false;passes++;
      outer:for(let ei=elements.length-1;ei>=0;ei--)for(let oi=elements[ei].operations.length-1;oi>=0;oi--){
        let trial=clone(elements);trial[ei].operations.splice(oi,1);if(!trial[ei].operations.length)trial.splice(ei,1);if(!trial.length)continue;trial=normalizeReadPatterns(trial);
        const metrics=evaluate(trial,faults,descriptorOverrides);if(preserves(metrics)){elements=trial;removedN++;changed=true;break outer}
      }
    }
    const metrics=evaluate(elements,faults,descriptorOverrides),usedN=countN(elements);
    return {schema:"sttmram-tags-optimization/v1",method:"Coverage-Preserving Greedy Irredundancy",canonicalMemory:{depth:4,dataWidth:2},faultPriority:faults,originalN,usedN,removedN,passes,candidate:{...metrics,rank:1,name:request.name||`Optimized March ${usedN}N`,usedN,elements,originalN,removedN},elapsedSeconds:Math.round((performance.now()-started)*1000)/1e6};
  }
  function parseCoverageTargets(source){
    const targets={};
    for(const entry of source.trim().split(/[,，]/).filter(Boolean)){
      const match=entry.trim().match(/^(\w+)\s*=\s*(\d+(?:\.\d+)?)\s*%?$/);
      if(!match||!byId[match[1]]||Number(match[2])>100)throw new Error(`Coverage 目標格式錯誤：${entry}（例如 AF=90）`);
      targets[match[1]]=Number(match[2]);
    }
    return targets;
  }
  function searchStatus(candidate){
    const outcome=candidate.met?"找到通過完整驗證的最低成本候選":
      candidate.unmet.length?`未達目標：${candidate.unmet.join("、")}。顯示目前最佳候選`:"目前沒有可驗證的 fault";
    const unavailable=candidate.unavailable.length?` · N/A：${candidate.unavailable.join("、")}`:"";
    return `${outcome} · ${candidate.usedN}N · 成本 ${candidate.estimatedCost}／address${unavailable}`;
  }
  return {descriptorSource,parseDescriptorSource,parseDescriptorCondition,descriptorPresentMatches,userDescriptorRows:clone(userRows),descriptors:clone(descriptors),sramFaults:[...sramFaults],sramBaselineOverrides,memoryProfiles:clone(memoryProfiles),profileDescriptors,profileOverrides,profileGroup,patternBit:bit,validateMarch,wom,wordMarch,simulateWom,searchWom,simulate,synthesize,searchMarch,parseCoverageTargets,searchStatus,analyze,optimize,countN,groupMarchElements};
});
