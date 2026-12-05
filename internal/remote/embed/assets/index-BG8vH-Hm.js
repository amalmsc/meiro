(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))a(n);new MutationObserver(n=>{for(const o of n)if(o.type==="childList")for(const r of o.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&a(r)}).observe(document,{childList:!0,subtree:!0});function c(n){const o={};return n.integrity&&(o.integrity=n.integrity),n.referrerPolicy&&(o.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?o.credentials="include":n.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function a(n){if(n.ep)return;n.ep=!0;const o=c(n);fetch(n.href,o)}})();const m="meiro-remote-token";function g(){return""}function v(){const e=new URLSearchParams(location.search).get("token");return e?(localStorage.setItem(m,e),history.replaceState({},"",location.pathname),e):localStorage.getItem(m)}function k(e){const t=e.trim();t&&localStorage.setItem(m,t)}async function i(e){const t=v();t&&await fetch(`${g()}/api/v1/command`,{method:"POST",headers:{Authorization:`Bearer ${t}`,"Content-Type":"application/json"},body:JSON.stringify(e)})}function y(e){const t=Math.max(0,Math.floor(e/1e3)),c=Math.floor(t/60),a=t%60;return`${c}:${a.toString().padStart(2,"0")}`}let p=null;function d(e,t){var x;const c=document.getElementById("app");if(!c)return;if(t){c.innerHTML=`
      <main class="mx-auto max-w-md px-4 py-8 space-y-4">
        <h1 class="text-2xl font-semibold">Meiro Remote</h1>
        <p class="text-[#cac4d0]">${l(t)}</p>
        <label class="block text-sm text-[#cac4d0]">Token
          <input id="token-in" type="password" class="mt-1 w-full rounded-xl bg-[#2b2930] px-3 py-2" placeholder="Paste bearer token" />
        </label>
        <button id="token-save" type="button" class="rounded-full bg-[#d0bcff] px-5 py-2 text-[#381e72] font-medium">Save token</button>
      </main>`,(x=document.getElementById("token-save"))==null||x.addEventListener("click",()=>{const s=document.getElementById("token-in");s!=null&&s.value&&k(s.value),location.reload()});return}if(!e)return;p=e;const a=e.playback,n=a.durationMs||1,o=Math.min(a.positionMs,n),r=e.queue.items.map(s=>{const $=s.index===e.queue.index;return`<button type="button" data-qi="${s.index}" class="flex w-full gap-3 rounded-xl px-2 py-2 text-left ${$?"bg-[#4a4458]":"hover:bg-[#2b2930]"}">
        ${s.thumbnail?`<img src="${h(s.thumbnail)}" alt="" class="h-12 w-12 rounded-lg object-cover" />`:""}
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">${l(s.title)}</span>
          <span class="block truncate text-sm text-[#cac4d0]">${l(s.artist??"")}${s.generated?" · Similar":""}</span>
        </span>
      </button>`}).join("");c.innerHTML=`
    <main class="mx-auto max-w-md px-4 pb-10 pt-6 space-y-6">
      <header class="flex items-center justify-between">
        <h1 class="text-lg font-semibold">Meiro Remote</h1>
        <span class="text-xs text-[#cac4d0]">${a.loading?"Loading…":a.playing?"Playing":"Paused"}</span>
      </header>
      <section class="text-center space-y-3">
        ${a.thumbnail?`<img src="${h(a.thumbnail)}" alt="" class="mx-auto h-56 w-56 rounded-2xl object-cover shadow-lg" />`:'<div class="mx-auto h-56 w-56 rounded-2xl bg-[#2b2930]"></div>'}
        <div>
          <p class="text-xl font-semibold leading-tight">${l(a.title||"Nothing playing")}</p>
          <p class="text-[#cac4d0]">${l(a.artist||a.subtitle||"")}</p>
          ${a.error?`<p class="mt-2 text-sm text-[#ffb4ab]">${l(a.error)}</p>`:""}
        </div>
      </section>
      <section class="space-y-2">
        <input id="scrub" type="range" min="0" max="${n}" value="${o}" class="w-full accent-[#d0bcff]" />
        <div class="flex justify-between text-xs text-[#cac4d0] tabular-nums">
          <span>${y(o)}</span><span>${y(n)}</span>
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
        <h2 class="text-sm font-medium text-[#cac4d0]">Queue${e.queue.source?` · ${l(e.queue.source)}`:""}</h2>
        <div class="max-h-64 space-y-1 overflow-y-auto">${r||'<p class="text-sm text-[#cac4d0]">Empty</p>'}</div>
      </section>
    </main>`;const u=document.getElementById("scrub");u==null||u.addEventListener("change",async()=>{await i({cmd:"seek",positionMs:Number(u.value)}),await w()});const f=document.getElementById("vol");f==null||f.addEventListener("change",async()=>{await i({cmd:"setVolume",volume:Number(f.value)})})}let w=async()=>{};function S(e){var t;w=e,(t=document.getElementById("app"))==null||t.addEventListener("click",async c=>{const a=c.target,n=a.closest("[data-cmd]");if(n){const r=n.dataset.cmd;r==="playPause"&&await i({cmd:"playPause"}),r==="next"&&await i({cmd:"next"}),r==="previous"&&await i({cmd:"previous"}),r==="shuffle"&&p&&await i({cmd:"setShuffle",shuffle:!p.playback.shuffle}),r==="repeat"&&p&&await i({cmd:"setRepeat",repeat:{off:"queue",queue:"track",track:"off"}[p.playback.repeat]}),await e();return}const o=a.closest("[data-qi]");o&&(await i({cmd:"queuePlay",index:Number(o.dataset.qi)}),await e())})}function l(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;")}function h(e){return l(e)}const E=800;async function b(){const e=v();if(!e){d(null,"Add ?token=… to the URL or paste your token below.");return}try{const t=await fetch(`${g()}/api/v1/state`,{headers:{Authorization:`Bearer ${e}`}});if(t.status===401){d(null,"Unauthorized — check your token.");return}if(!t.ok){d(null,`Error ${t.status}`);return}const c=await t.json();d(c,null)}catch{d(null,"Cannot reach Meiro. Is the hub running and Tailscale up?")}}S(b);b();setInterval(b,E);
