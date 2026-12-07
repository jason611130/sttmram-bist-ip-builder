"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const engine=require("./fault-engine.js");
const messages=[];
const self={FaultEngine:engine,postMessage:message=>messages.push(structuredClone(message))};
vm.runInNewContext(fs.readFileSync(require.resolve("./fault-worker.js"),"utf8"),{self,importScripts(){}});
self.onmessage({data:{id:7,type:"searchMarch",payload:{memory:{depth:4,dataWidth:4},faults:["dIRF"],maxN:5,frontierLimit:16,coverageTarget:50}}});
const progress=messages.filter(message=>message.event==="progress").map(message=>message.progress);
assert.equal(progress[0].stage,"preparing");
assert.equal(progress.at(-1).stage,"complete");
assert.ok(progress.some(message=>message.stage==="layer-complete"));
assert.ok(progress.some(message=>message.stage==="verifying"));
assert.ok(progress.every((message,index)=>!index||message.evaluatedCandidates>=progress[index-1].evaluatedCandidates));
assert.ok(progress.every(message=>message.n<=message.maxN&&message.kept<=16));
assert.equal(messages.at(-1).ok,true);
assert.equal(messages.at(-1).result.candidates[0].usedN,5);
assert.equal(progress.at(-1).evaluatedCandidates,messages.at(-1).result.evaluatedCandidates);
const checking=progress.find(message=>message.stage==="verifying");
assert.ok(checking.verifyingCandidate.elements.length>0);
assert.equal(checking.verifyingCandidate.basis,"canonical");
assert.ok(progress.some(message=>message.stage==="layer-complete"&&message.leadingCandidate?.elements.length));
const finalCandidate=progress.at(-1).leadingCandidate;
assert.equal(finalCandidate.basis,"full-geometry");
assert.deepEqual(finalCandidate.elements,messages.at(-1).result.candidates[0].elements);
assert.deepEqual(finalCandidate.coverages,messages.at(-1).result.candidates[0].coverages);
assert.equal(progress.at(-1).bestVerifiedCandidate.targetMet,true);
// A progress notification must not settle or remove the pending UI request.
const uiSource=fs.readFileSync(require.resolve("./fault-simulator.js"),"utf8");
class FakeWorker{postMessage(message){this.sent=message}}
const transportSource=uiSource.slice(uiSource.indexOf("const pending="),uiSource.indexOf("const esc="));
const ui=new Function("Worker","let requestId=0;"+transportSource+";return {worker,callWorker,pending};")(FakeWorker);
async function checkTransport(){
  const seen=[],result=ui.callWorker("searchMarch",{},value=>seen.push(value));
  const id=ui.worker.sent.id;
  ui.worker.onmessage({data:{id,event:"progress",progress:{n:2}}});
  assert.equal(ui.pending.size,1);assert.deepEqual(seen,[{n:2}]);
  ui.worker.onmessage({data:{id,ok:true,result:{done:true}}});
  assert.deepEqual(await result,{done:true});assert.equal(ui.pending.size,0);
  console.log("Search progress and worker transport tests passed");
}
checkTransport().catch(error=>{console.error(error);process.exitCode=1});
