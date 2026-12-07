"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync(require.resolve("./fault-simulator.js"),"utf8");
// Exercise the real replay builder without starting the browser/worker UI.
const {build,buildMemory}=new Function("FaultEngine",source.slice(source.indexOf("const replayBit="),source.indexOf("function stopFaultReplay"))+";return {build:buildFaultReplay,buildMemory:buildMarchMemoryReplay};")(require("./fault-engine.js"));
const sequence=[
  {direction:"up",operations:[{kind:"w",pattern:"0"},{kind:"r",pattern:"0"}]},
  {direction:"down",operations:[{kind:"w",pattern:"1"},{kind:"r",pattern:"1"}]}
];
const tf={suspect:"@",agr:[{flag:"UTR"}],vtm:[{flag:"R1"}],rcv:[{flag:"W0"}]};
const af={suspect:"#",agr:[{flag:"W0"}],vtm:[{flag:"R1"}],rcv:[{flag:"W1"}]};
const single=build(tf,sequence),shared=build(tf,sequence,[0,1]),alias=build(af,sequence,[0,1]);
assert.equal(shared.frames.length,9);
assert.equal(alias.frames.length,shared.frames.length);
assert.deepEqual(shared.frames.map(frame=>[frame.elementIndex,frame.operationIndex,frame.address]),alias.frames.map(frame=>[frame.elementIndex,frame.operationIndex,frame.address]));
assert.deepEqual(alias.frames.slice(1).map(frame=>frame.address),["up · A0","up · A0","up · A1","up · A1","down · A1","down · A1","down · A0","down · A0"]);
const relevant=shared.frames.filter(frame=>frame.activeRoles.length);
assert.deepEqual(relevant.map(frame=>[frame.agrValue,frame.vtmValue,frame.status.key]),single.frames.slice(1).map(frame=>[frame.agrValue,frame.vtmValue,frame.status.key]));
for(let i=1;i<shared.frames.length;i++)if(!shared.frames[i].activeRoles.length){
  assert.equal(shared.frames[i].vtmValue,shared.frames[i-1].vtmValue);
  assert.equal(shared.frames[i].agrValue,shared.frames[i-1].agrValue);
}
assert.deepEqual(alias.frames[1].activeRoles,["AGR"]);
assert.deepEqual(alias.frames[3].activeRoles,["VTM"]);
assert.equal(shared.frames.at(-1).operationIndex,1);
assert.equal(alias.frames.at(-1).operationIndex,1);
const memory=buildMemory(sequence,4);
assert.equal(memory.length,shared.frames.length);
assert.deepEqual(memory[5].rows,[[0,0,0,0],[1,1,1,1]]);
assert.deepEqual(memory[6].rows,memory[5].rows,"read must not modify memory");
assert.deepEqual(memory[6].expected,[1,1,1,1]);
assert.deepEqual(memory[0].rows,[[0,0,0,0],[0,0,0,0]],"snapshots must remain unchanged for rewind");
const checker=buildMemory([{direction:"up",operations:[{kind:"w",pattern:"01"}]}],4);
assert.deepEqual(checker[1].rows,[[0,1,0,1],[0,0,0,0]]);
assert.deepEqual(checker[1].changed,[1,3]);
assert.deepEqual(checker[2].rows,[[0,1,0,1],[0,1,0,1]]);
console.log("Shared March replay and AF address tests passed");
