(function(root){
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  root.WomView={render(target,report){
    if(!target)return;target.hidden=!report;if(!report){target.innerHTML="";return}
    const {algorithm:a,interWord:inter,intraWord:intra}=report;
    const row=(label,m)=>`<tr><td>${label}</td><td>${m?.coverage==null?"N/A":Number(m.coverage).toFixed(2)+"%"}</td><td>${Number(m?.detected||0).toLocaleString()} / ${Number(m?.injected||0).toLocaleString()}</td></tr>`;
    const rows=(report.intraWordModels||[]).map(m=>row(`${esc(m.id)} inter-word：相鄰 address`,inter.models.find(x=>x.id===m.id))+row(`${esc(m.id)} intra-word：同 word 所有有向 bit pair`,m)).join("");
    target.innerHTML=`<h3>${esc(a.name)}</h3><p>${a.usedN}N · ${a.elements.length} elements · ${a.strides.length} 組背景 · ${a.dataWidth} bits / word · 無故障讀值驗證通過</p><p>背景區塊大小：${a.strides.join("、")} bit；<code>bgK</code> 每 K 個 bit 切換 0／1，<code>!bgK</code> 為反相。B0 在左。</p><table><thead><tr><th>Coupling 分析範圍</th><th>Coverage</th><th>Detected / injected</th></tr></thead><tbody>${rows||row("未選 coupling 模型",intra)}</tbody></table><p>${esc(intra.reason||report.scope)}</p><details><summary>WOM 來源參考（僅適用 WOM 演算法）</summary><p><a href="${a.source}" target="_blank" rel="noopener">Yoon et al., EMACS 2016, §III-D ↗</a></p>${a.notes.map(n=>`<p>${esc(n)}</p>`).join("")}<p>原文逐項列式的 M8：<code>↓(r01,w10,r10)</code>。M7 結束為 10，直接執行會在無故障 memory 的 M8 讀值不符；原文僅供對照，不直接匯出錯誤 sequence。</p></details>`;
  }};
})(globalThis);
