"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),engine=require("./fault-engine.js");
for(const width of [2,3,4,7,16,32]){
 const a=engine.wom({dataWidth:width}),phases=Math.ceil(Math.log2(width));
 assert.equal(a.usedN,13+13*phases);assert.equal(a.elements.length,6+5*phases);
 assert.equal(a.validation.valid,true);assert.equal(a.literalValidation.valid,false);assert.equal(a.literalValidation.element,8);
 const state=Array(width).fill(null);
 for(const e of a.elements)for(const o of e.operations)for(let b=0;b<width;b++){
   const expected=o.pattern==="00"?0:o.pattern==="11"?1:o.pattern==="01"?b%2:o.pattern==="10"?1-b%2:(Math.floor(b/Number(o.pattern.replace(/!?bg/,"")))%2)^(o.pattern[0]==="!"?1:0);
   if(o.kind==="w")state[b]=expected;else assert.equal(state[b],expected,`golden read width ${width}`);
 }
 // Every distinct bit index is separated by at least one generated background.
 for(let aBit=0;aBit<width;aBit++)for(let b=0;b<width;b++)if(aBit!==b)assert.ok(a.strides.some(k=>(Math.floor(aBit/k)%2)!==(Math.floor(b/k)%2)));
}
const small=engine.wom({dataWidth:2,mode:"two-bit"});
assert.equal(small.usedN,26);assert.equal(small.elements[2].direction,"up");
assert.deepEqual(small.elements[8].operations.map(o=>o.kind+o.pattern),["r10","w10","r10"]);
assert.equal(engine.wom({dataWidth:32,mode:"two-bit"}).usedN,26);
assert.equal(engine.wom({dataWidth:32,mode:"legacy"}).usedN,26);
assert.throws(()=>engine.patternBit("unsupported",0),/Unsupported/);
const cminus=[['up','w0'],['up','r0 w1'],['up','r1 w0'],['down','r0 w1'],['down','r1 w0'],['up','r0']].map(([direction,ops])=>({direction,operations:ops.split(' ').map(s=>({kind:s[0],pattern:s[1]}))}));
const word=engine.wordMarch({sequence:cminus,dataWidth:32,name:"March C−"});
assert.equal(word.baseN,10);assert.equal(word.usedN,75);assert.deepEqual(word.elements.slice(0,6),cminus);
const source=JSON.stringify(cminus);engine.wordMarch({sequence:cminus,dataWidth:4});assert.equal(JSON.stringify(cminus),source);
const descriptor=engine.descriptors.find(d=>d.id==="CFwd");
const input={profile:"sttmram",memory:{depth:3,dataWidth:4},sequence:engine.wom({dataWidth:4}).elements,faults:["CFwd"],maxInstances:10000,descriptorOverrides:{CFwd:{...descriptor,relation:"same_word_all",ramsesVariants:null}}};
const compressed=engine.simulate(input),expanded=engine.simulate({...input,includeDescriptorStates:true});
for(const key of ["injected","activated","detected","coverage"])assert.equal(compressed.models[0][key],expanded.models[0][key]);
assert.equal(compressed.models[0].injected,3*4*3*4);
const r=engine.simulateWom({profile:"sttmram",memory:{depth:256,dataWidth:32},faults:["CFwd"],maxInstances:1000000});
assert.equal(r.intraWordModels[0].status,"unsupported","SPT-defined user descriptors must not be silently remapped to intra-word");
assert.equal(r.intraWord.coverage,null);
assert.equal(r.interWord.models[0].injected,255*32*2*4);
assert.equal(r.interWord.models[0].coverage,100);assert.equal(r.intraWord.coverage,null,"backgrounds do not override the user SPT scope");
assert.equal(engine.simulateWom({profile:"sram",memory:{depth:4,dataWidth:4},maxInstances:10000}).intraWordModels.length,3);
assert.throws(()=>engine.searchWom({profile:"sttmram",memory:{depth:4,dataWidth:32},maxN:18}),/至少 66N/);
const messages=[],self={FaultEngine:engine,postMessage:m=>messages.push(m)};
vm.runInNewContext(fs.readFileSync(require.resolve("./fault-worker.js"),"utf8"),{self,importScripts(){}});
self.onmessage({data:{id:1,type:"simulateWom",payload:{profile:"sttmram",memory:{depth:4,dataWidth:4},faults:["CFwd"],maxInstances:10000}}});
assert.equal(messages.at(-1).ok,true);assert.equal(messages.at(-1).result.algorithm.usedN,39);
const progress=[];
const searched=engine.searchWom({profile:"sram",memory:{depth:4,dataWidth:4},faults:engine.sramFaults,maxN:50,frontierLimit:16,seeds:[cminus],onProgress:p=>progress.push(p)});
const best=searched.candidates[0];assert.ok(best.usedN<=50);assert.equal(best.usedN,engine.countN(best.elements));
assert.equal(best.result.summary.weightedCoverage,100);assert.equal(engine.validateMarch({memory:{dataWidth:4},sequence:best.elements}).valid,true);
assert.equal(progress.at(-1).stage,"complete");assert.equal(progress.at(-1).leadingCandidate.usedN,best.usedN);
console.log("WOM source corrections, word backgrounds, pair counts, worker and word-oriented search tests passed");
