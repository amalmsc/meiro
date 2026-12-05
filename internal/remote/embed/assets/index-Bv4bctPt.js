(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))a(n);new MutationObserver(n=>{for(const o of n)if(o.type==="childList")for(const c of o.addedNodes)c.tagName==="LINK"&&c.rel==="modulepreload"&&a(c)}).observe(document,{childList:!0,subtree:!0});function s(n){const o={};return n.integrity&&(o.integrity=n.integrity),n.referrerPolicy&&(o.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?o.credentials="include":n.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function a(n){if(n.ep)return;n.ep=!0;const o=s(n);fetch(n.href,o)}})();const y="meiro-remote-token";function $(){return""}function x(){const e=new URLSearchParams(location.search).get("token");return e?(localStorage.setItem(y,e),history.replaceState({},"",location.pathname),e):localStorage.getItem(y)}function I(e){const t=e.trim();t&&localStorage.setItem(y,t)}async function u(e){const t=x();t&&await fetch(`${$()}/api/v1/command`,{method:"POST",headers:{Authorization:`Bearer ${t}`,"Content-Type":"application/json"},body:JSON.stringify(e)})}function g(e){const t=Math.max(0,Math.floor(e/1e3)),s=Math.floor(t/60),a=t%60;return`${s}:${a.toString().padStart(2,"0")}`}let f=null,b="";function M(e){var d,p;const t=document.getElementById("phone-audio");if(!t)return;const s=x(),a=(d=e.audio)==null?void 0:d.streamId,n=(p=e.audio)==null?void 0:p.url;if(!s||!a||!n){t.removeAttribute("src"),b="";return}const c=`${location.origin}${n}?token=${encodeURIComponent(s)}&streamId=${encodeURIComponent(a)}`;b!==a&&(t.src=c,b=a),t.volume=Math.min(1,Math.max(0,e.playback.volume/100));const l=e.playback.positionMs/1e3;Math.abs(t.currentTime-l)>2.5&&(t.currentTime=l),e.playback.playing&&!e.playback.loading?t.play().catch(()=>{}):t.pause()}function m(e,t){var p;const s=document.getElementById("app");if(!s)return;if(t){s.innerHTML=`
      <main class="mx-auto max-w-md px-4 py-8 space-y-4">
        <h1 class="text-2xl font-semibold">Meiro Remote</h1>
        <p class="text-[#cac4d0]">${i(t)}</p>
        <label class="block text-sm text-[#cac4d0]">Token
          <input id="token-in" type="password" class="mt-1 w-full rounded-xl bg-[#2b2930] px-3 py-2" placeholder="Paste bearer token" />
        </label>
        <button id="token-save" type="button" class="rounded-full bg-[#d0bcff] px-5 py-2 text-[#381e72] font-medium">Save token</button>
      </main>`,(p=document.getElementById("token-save"))==null||p.addEventListener("click",()=>{const r=document.getElementById("token-in");r!=null&&r.value&&I(r.value),location.reload()});return}if(!e)return;f=e;const a=e.playback,n=a.durationMs||1,o=Math.min(a.positionMs,n),c=e.queue.items.map(r=>{const k=r.index===e.queue.index;return`<button type="button" data-qi="${r.index}" class="flex w-full gap-3 rounded-xl px-2 py-2 text-left ${k?"bg-[#4a4458]":"hover:bg-[#2b2930]"}">
        ${r.thumbnail?`<img src="${v(r.thumbnail)}" alt="" class="h-12 w-12 rounded-lg object-cover" />`:""}
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">${i(r.title)}</span>
          <span class="block truncate text-sm text-[#cac4d0]">${i(r.artist??"")}${r.generated?" · Similar":""}</span>
        </span>
      </button>`}).join("");s.innerHTML=`
    <main class="mx-auto max-w-md px-4 pb-10 pt-6 space-y-6">
      <header class="flex items-center justify-between">
        <h1 class="text-lg font-semibold">Meiro Remote</h1>
        <span class="text-xs text-[#cac4d0]">${a.loading?"Loading…":a.playing?"Playing":"Paused"}</span>
      </header>
      <section class="text-center space-y-3">
        ${a.thumbnail?`<img src="${v(a.thumbnail)}" alt="" class="mx-auto h-56 w-56 rounded-2xl object-cover shadow-lg" />`:'<div class="mx-auto h-56 w-56 rounded-2xl bg-[#2b2930]"></div>'}
        <div>
          <p class="text-xl font-semibold leading-tight">${i(a.title||"Nothing playing")}</p>
          <p class="text-[#cac4d0]">${i(a.artist||a.subtitle||"")}</p>
          ${a.error?`<p class="mt-2 text-sm text-[#ffb4ab]">${i(a.error)}</p>`:""}
        </div>
      </section>
      <section class="space-y-2">
        <input id="scrub" type="range" min="0" max="${n}" value="${o}" class="w-full accent-[#d0bcff]" />
        <div class="flex justify-between text-xs text-[#cac4d0] tabular-nums">
          <span>${g(o)}</span><span>${g(n)}</span>
        </div>
      </section>
      <section class="flex items-center justify-center gap-4">
        <button type="button" data-cmd="previous" class="rounded-full p-3 hover:bg-[#2b2930]" aria-label="Previous">⏮</button>
        <button type="button" data-cmd="playPause" class="rounded-full bg-[#d0bcff] p-4 text-2xl text-[#381e72]" aria-label="Play pause">${a.playing?"⏸":"▶"}</button>
        <button type="button" data-cmd="next" class="rounded-full p-3 hover:bg-[#2b2930]" aria-label="Next">⏭</button>
      </section>
      <section class="flex flex-wrap gap-2 justify-center text-sm">
        <button type="button" data-cmd="shuffle" class="rounded-full border border-[#4a4458] px-3 py-1 ${a.shuffle?"bg-[#4a4458]":""}">Shuffle</button>
        <button type="button" data-cmd="repeat" class="rounded-full border border-[#4a4458] px-3 py-1">Repeat: ${a.repeat}</button>
      </section>
      <label class="block text-sm text-[#cac4d0]">Volume
        <input id="vol" type="range" min="0" max="100" value="${Math.round(a.volume)}" class="w-full accent-[#d0bcff]" />
      </label>
      <section class="space-y-1">
        <h2 class="text-sm font-medium text-[#cac4d0]">Queue${e.queue.source?` · ${i(e.queue.source)}`:""}</h2>
        <div class="max-h-64 space-y-1 overflow-y-auto">${c||'<p class="text-sm text-[#cac4d0]">Empty</p>'}</div>
      </section>
    </main>`;const l=document.getElementById("scrub");l==null||l.addEventListener("change",async()=>{await u({cmd:"seek",positionMs:Number(l.value)}),await w()});const d=document.getElementById("vol");d==null||d.addEventListener("change",async()=>{await u({cmd:"setVolume",volume:Number(d.value)})})}let w=async()=>{};function S(e){var t;w=e,(t=document.getElementById("app"))==null||t.addEventListener("click",async s=>{const a=s.target,n=a.closest("[data-cmd]");if(n){const c=n.dataset.cmd;c==="playPause"&&await u({cmd:"playPause"}),c==="next"&&await u({cmd:"next"}),c==="previous"&&await u({cmd:"previous"}),c==="shuffle"&&f&&await u({cmd:"setShuffle",shuffle:!f.playback.shuffle}),c==="repeat"&&f&&await u({cmd:"setRepeat",repeat:{off:"queue",queue:"track",track:"off"}[f.playback.repeat]}),await e();return}const o=a.closest("[data-qi]");o&&(await u({cmd:"queuePlay",index:Number(o.dataset.qi)}),await e())})}function i(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;")}function v(e){return i(e)}const E=800;async function h(){const e=x();if(!e){m(null,"Add ?token=… to the URL or paste your token below.");return}try{const t=await fetch(`${$()}/api/v1/state`,{headers:{Authorization:`Bearer ${e}`}});if(t.status===401){m(null,"Unauthorized — check your token.");return}if(!t.ok){m(null,`Error ${t.status}`);return}const s=await t.json();m(s,null),M(s)}catch{m(null,"Cannot reach Meiro. Is the hub running and Tailscale up?")}}S(h);h();setInterval(h,E);
