"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const engine=require("./fault-engine.js");
const el=ops=>({direction:"up",operations:ops.map(([kind,pattern])=>({kind,pattern}))});
const input={memory:{depth:4,dataWidth:2},sequence:[el([["w","0"],["r","0"]])],maxInstances:10000};
assert.ok(!engine.memoryProfiles.sttmram.faults.includes("dTF"));
assert.ok(!engine.memoryProfiles.sttmram.faults.includes("dRDF"));
assert.ok(!engine.memoryProfiles.sttmram.faults.includes("CFin"));
assert.ok(!engine.memoryProfiles.sram.faults.includes("TWF"));
assert.ok(!engine.memoryProfiles.sram.faults.includes("TRDF"));
for(const method of ["simulate","searchMarch","analyze","optimize","synthesize"]){
  assert.throws(()=>engine[method]({...input,profile:"sttmram",faults:["dTF"],maxN:5}),/不包含/);
  assert.throws(()=>engine[method]({...input,profile:"sram",faults:["TWF"],maxN:5}),/不包含/);
}
const defaults=engine.simulate({...input,profile:"sttmram"});
assert.equal(defaults.profile,"sttmram");
assert.deepEqual(defaults.models.map(m=>m.id),engine.memoryProfiles.sttmram.defaults);
assert.equal(defaults.models.find(m=>m.id==="TWF").coverage,null);
assert.deepEqual(engine.simulate({...input,profile:"sram"}).models.map(m=>m.id),engine.sramFaults);
for(const profile of ["sram","sttmram"]){
  const reads=engine.simulate({...input,profile,faults:["RDF","DRF"]});
  assert.equal(reads.models[0].coverage,50,"RDF must be observable on the first read");
  assert.equal(reads.models[1].coverage,0,"DRDF must require a subsequent observation");
  const second=engine.simulate({...input,profile,faults:["DRF"],sequence:[el([["w","0"],["r","0"],["r","0"]])]});
  assert.equal(second.models[0].coverage,50);
}
const readTwice=[el([["w","0"],["r","0"],["r","0"]])];
assert.equal(engine.simulate({...input,profile:"sram",faults:["dIRF"],sequence:readTwice}).models[0].coverage,50);
assert.equal(engine.simulate({...input,profile:"sttmram",faults:["dIRF"],sequence:readTwice}).models[0].coverage,0);
const cminus=[el([["w","0"]]),el([["r","0"],["w","1"]]),el([["r","1"],["w","0"]]),{...el([["r","0"],["w","1"]]),direction:"down"},{...el([["r","1"],["w","0"]]),direction:"down"},el([["r","0"]])];
const baseline=engine.simulate({...input,profile:"sram",sequence:cminus});
assert.ok(baseline.models.every(m=>m.coverage===100),"SRAM baseline March C− must detect all modeled instances");
const search=engine.searchMarch({...input,profile:"sram",maxN:10,frontierLimit:16,seeds:[cminus]});
assert.ok(search.candidates.length);
assert.deepEqual(search.candidates[0].result.models.map(m=>m.id),engine.sramFaults);
assert.equal(search.candidates[0].result.profile,"sram");
// Storage keys are shared by both UI pages, but independent by technology.
const data=new Map(),context={FaultEngine:engine,URLSearchParams,location:{search:""},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}};
vm.runInNewContext(fs.readFileSync(require.resolve("./memory-profiles.js"),"utf8"),context);
const store=context.MemoryProfiles;
assert.equal(store.current(),"sttmram");store.set("sram");assert.equal(store.current(),"sram");
for(const bucket of ["simulator-settings","descriptor-overrides","custom-march","bist-config"]){
  store.write(bucket,"sram",{value:"SRAM"});store.write(bucket,"sttmram",{value:"STT"});
  assert.equal(store.read(bucket,"sram").value,"SRAM");assert.equal(store.read(bucket,"sttmram").value,"STT");
}
context.location.search="?profile=sttmram";assert.equal(store.current(),"sttmram");
const modified=engine.profileOverrides("sram");modified.CFst.variants=[];
assert.equal(engine.profileOverrides("sram").CFst.variants.length,4,"profile models must not mutate global descriptors");
const legacy={priority:["dTF","SAF","CFst","dIRF"],selected:["dTF","SAF","CFst","dIRF"],depth:512};
data.set("sttmram-simulator-settings",JSON.stringify(legacy));
data.delete(store.key("simulator-settings","sttmram"));
data.set("sttmram-ramses-descriptor-overrides-v1",JSON.stringify({dTF:{name:"old"},SAF:{sourceText:"custom SAF"}}));
data.delete(store.key("descriptor-overrides","sttmram"));
vm.runInNewContext(fs.readFileSync(require.resolve("./memory-profiles.js"),"utf8"),context);
const migrated=store.read("simulator-settings","sttmram");
assert.equal(migrated.depth,512);
assert.deepEqual([...migrated.selected],["SAF","dIRF"]);
assert.equal(store.read("descriptor-overrides","sttmram").SAF.sourceText,"custom SAF");
assert.equal(store.read("descriptor-overrides","sttmram").dTF,undefined);
assert.equal(JSON.parse(data.get("sttmram-simulator-settings")).selected[0],"dTF","legacy archive must remain untouched");
console.log("Memory profile isolation, read semantics, search and SRAM March C− tests passed");
