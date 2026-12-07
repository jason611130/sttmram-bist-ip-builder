(function(root){
  "use strict";
  const valid=value=>Object.hasOwn(root.FaultEngine.memoryProfiles,value);
  // Keep the original mixed-mode data as an archive. Only migrate STT settings;
  // SRAM starts from its own baseline and never inherits STT custom descriptors.
  for(const [bucket,legacy] of [["simulator-settings","sttmram-simulator-settings"],["bist-config","sttmram-bist-config"],["descriptor-overrides","sttmram-ramses-descriptor-overrides-v1"]]){
    const key=`memory-sttmram-${bucket}-v1`;
    if(localStorage.getItem(key)!==null)continue;
    try{
      const saved=JSON.parse(localStorage.getItem(legacy));if(!saved)continue;
      const config=root.FaultEngine.memoryProfiles.sttmram;
      if(bucket==="simulator-settings"){
        saved.priority=[...(saved.priority||[]).filter(id=>config.faults.includes(id)),...config.faults.filter(id=>!(saved.priority||[]).includes(id))];
        saved.selected=(saved.selected||config.defaults).filter(id=>config.defaults.includes(id));
      }
      if(bucket==="descriptor-overrides")for(const id of Object.keys(saved))if(!config.faults.includes(id))delete saved[id];
      if(bucket==="bist-config")saved.enableCustomMarch=false;
      localStorage.setItem(key,JSON.stringify(saved));
    }catch{}
  }
  root.MemoryProfiles={
    current(){const query=new URLSearchParams(location.search).get("profile"),saved=localStorage.getItem("sttmram-memory-profile");return valid(query)?query:valid(saved)?saved:"sttmram"},
    set(profile){if(!valid(profile))throw new Error("Unknown memory profile");localStorage.setItem("sttmram-memory-profile",profile)},
    key(bucket,profile){return `memory-${profile}-${bucket}-v1`},
    read(bucket,profile,fallback=null){try{return JSON.parse(localStorage.getItem(this.key(bucket,profile)))??fallback}catch{return fallback}},
    write(bucket,profile,value){localStorage.setItem(this.key(bucket,profile),JSON.stringify(value))},
    links(profile){document.querySelectorAll('.site-nav a').forEach(a=>{const url=new URL(a.href,location.href);url.searchParams.set("profile",profile);a.href=url.href})},
    sources(profile){return root.FaultEngine.memoryProfiles[profile].sources.map(s=>`<a href="${s.url}" target="_blank" rel="noopener">${s.title} ↗</a>`).join(" · ")}
  };
})(globalThis);
