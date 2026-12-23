/* Интерфейс сводного рейтинга и карточки двух моделей. */
"use strict";
const RatingBoard = (() => {
  const {groups, tests, defaults, rank, create, missing} = FizmatRating;
  const $ = selector => document.querySelector(selector);
  const svg = {
    compare: 'M4 7h16l-4-4m4 14H4l4 4',
    menu:'M3 5h18M3 12h18M3 19h18',
    search:'M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
    sliders:'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    close:'M6 6l12 12M6 18 18 6',
    right:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',arrow:'M4 12h16m-6-6 6 6-6 6',
    external:'M6 18 18 6M7 6h11v11',
    plus:'M12 4v16M4 12h16',
    stack:'m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    chart:'M4 20V12M10 20V4M16 20V8M22 20V16',
    cube:'M12 2 3 7v10l9 5 9-5V7l-9-5ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
    test:'M8 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 2h6a1 1 0 0 1 1 1v3H8V3a1 1 0 0 1 1-1ZM8 14l2.5 2.5L16 11',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    trophy:'M7 3h10v6a5 5 0 1 1-10 0V3ZM7 5H2v2a5 5 0 0 0 6 5m9-7h5v2a5 5 0 0 1-6 5m-4 2v4m-4 3h8m-1 0-3-3-3 3',
    bot:'M12 3v4m-2-4h2M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm3 5v3m8-3v3M1 12v3m22-3v3',
    code:'m7 7-5 5 5 5M17 7l5 5-5 5M14.5 4l-5 16',
    brain:'M12 5a3 3 0 0 0-6-.5 4 4 0 0 0-2.8 5.8 4 4 0 0 0 .8 7A4.3 4.3 0 0 0 12 19V5a3 3 0 0 1 6-.5 4 4 0 0 1 2.8 5.8 4 4 0 0 1-.8 7 4.3 4.3 0 0 1-8 1.7M6 4.5 7 7m11-2.5L17 7M4 17.3a4 4 0 0 1 3-3m13 3a4 4 0 0 0-3-3M12 9q-1 3-3 3m3-3q1 3 3 3',
    chat:'M21 11.5A9 8.5 0 0 1 12 20a10 10 0 0 1-4-.9L3 21l1.5-5A8.5 8.5 0 0 1 3 11.5a9 8.5 0 1 1 18 0ZM8 10h8m-8 4h5',
    atom:'M12 12h.01m-3.5-3.5c-10 10-5 17 7 7s5-17-7-7Zm7 0c10 10 5 17-7 7s-5-17 7-7Z',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.3',
  };
  const icon = key => `<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${svg[key]}"/></svg>`;
  const brands = { OpenAI:"openai", Anthropic:"claude", Google:"gemini", "Z.ai":"zai", DeepSeek:"deepseek",
    Alibaba:"qwen", "Moonshot AI":"kimi", MiniMax:"minimax", Mistral:"mistral", Meta:"meta",
    xAI:"grok", Tencent:"hunyuan", Xiaomi:"xiaomimimo", NVIDIA:"nvidia", ByteDance:"doubao", StepFun:"stepfun", Amazon:"aws" };
  function mark(m) {
    const name = Object.hasOwn(brands, m.org) && brands[m.org];
    return name ? `<img class="mark" alt="" width="32" height="32" src="assets/marks/${name}.svg">` : `<span class="mark">${icon("cube")}</span>`;
  }
  function place(n) {
    if (!n || n > 3) return `<span class="place">${n || "–"}</span>`;
    const leaves = '<path d="M15 29Q2 24 5 10" fill="none" stroke="currentColor"/>' +
      Array.from({length:5},(_,i)=>`<path transform="rotate(${i*18} 18 15)" d="M12 27Q8 27 6 22Q11 23 12 27M12 27Q10 23 11 21Q14 24 12 27Z"/>`).join("");
    return `<span class="place p${n}"><svg viewBox="0 0 36 34" fill="currentColor" aria-hidden="true">${leaves}<g transform="translate(36) scale(-1 1)">${leaves}</g></svg>${n}</span>`;
  }
  // Разрыв шкалы означает отсутствие данных. Пропущенные вершины не соединяем с нулём.
  function radar(axes, nf) {
    const pts = axes.map(a => a.score);
    const xy = (i, r) => [210 + r*Math.sin(i*Math.PI/3), 148 - r*Math.cos(i*Math.PI/3)];
    const poly = r => pts.map((_,i) => xy(i,r)).join(" ");
    const lines = [20,40,60,80,100].map(r => `<polygon points="${poly(r)}"/>`).join("") +
      pts.map((_,i) => `<path d="M210 148L${xy(i,100)}"/>`).join("");
    const known = pts.flatMap((v,i) => v == null ? [] : [i]);
    const area = known.length > 2 ? `<polygon fill="url(#radarFill)" points="${known.map(i => xy(i,pts[i])).join(" ")}"/>` : "";
    const edges = known.map((i,k) => {
      const j = known[(k+1)%known.length];
      return known.length > 1 ? `<path d="M${xy(i,pts[i])}L${xy(j,pts[j])}" ${j === (i+1)%6 ? "" : 'stroke-dasharray="4 5" opacity=".45"'}/>` : "";
    }).join("");
    const dots = known.map(i => {
      const [x,y] = xy(i,pts[i]);
      return `<circle cx="${x}" cy="${y}" r="7.6" fill="#ad7bff" opacity=".3"/><circle cx="${x}" cy="${y}" r="4.1" fill="#d3b5ff" stroke="#fff" stroke-width="1.4"/>`;
    }).join("");
    const positions = [[210,17],[354,86],[354,190],[210,273],[59,190],[59,86]];
    const labels = groups.map((g,i) => {
      const [x,y] = positions[i];
      return `<text x="${x}" y="${y}">${g.name}<tspan x="${x}" dy="20">${nf(pts[i],1)}</tspan></text>`;
    }).join("");
    const summary = groups.map((g,i)=>g.name+" "+nf(pts[i],1)).join(", ");
    return `<svg class="radar" viewBox="0 0 420 302" role="img" aria-label="${summary}">
      <defs><linearGradient id="radarFill" x2=".75" y2="1"><stop stop-color="#b686ff" stop-opacity=".65"/><stop offset="1" stop-color="#653aff" stop-opacity=".16"/></linearGradient></defs>
      <g fill="none" stroke="#555264" stroke-width="1" opacity=".73">${lines}</g>
      ${area}<g fill="none" stroke="#ba93ff" stroke-width="2.3" stroke-linecap="round">${edges}</g>${dots}
      <g text-anchor="middle">${labels}</g></svg>`;
  }
  const storeKey = "fizmat-ranking-2";
  const initial = () => ({view:"ranked", months:"0", org:"", price:"", open:false, min:70, weights:[...defaults]});
  function fromStorage() {
    const f = initial();
    // Веса ссылки действуют при просмотре. Сохраняем их только при нажатии «Применить».
    const params = new URLSearchParams(location.search);
    const shared = params.get("weights");
    try {
      const v = params.get("compare")==="1" && shared && /^\d{1,3}(?:-\d{1,3}){6}$/.test(shared)
        ? {weights:shared.split("-").slice(0,6).map(Number), min:Number(shared.split("-")[6])}
        : JSON.parse(localStorage.getItem(storeKey));
      if (v && Array.isArray(v.weights) && v.weights.length === groups.length && v.weights.some(x=>x>0)
        && v.weights.every(x => Number.isInteger(x) && x >= 0 && x <= 100)) f.weights = v.weights;
      if (v && Number.isInteger(v.min) && v.min >= 0 && v.min <= 100) f.min = v.min;
    } catch {}
    return f;
  }
  function within(m, months, day) {
    if (months === "0") return true;
    if (months === "-1") return !m.date;
    if (!m.date || m.date > day) return false;
    const date = new Date(day), d = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - Number(months) + 1);
    date.setUTCDate(0);
    date.setUTCDate(Math.min(date.getUTCDate(), d));
    return m.date >= date.toISOString().slice(0,10);
  }
  const normal = str => str.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
  function bindCodeArena(data, nf, dayLong, esc, plural) {
    const tabs = $("#codeTabs"), search = $("#codeQuery"), more = $("#codeMore");
    let id = "web", limit = 20;
    function render() {
      tabs.querySelectorAll("[data-code]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.code===id));
      const entries = data.models.flatMap(m=>{
        const best=m.arena[id];
        return best ? (best.variants || [best]).map(v=>({m,v})) : [];
      }).sort((a,b)=>a.v.rank-b.v.rank);
      const query=normal(search.value);
      const filtered=entries.filter(({m,v})=>normal(v.source_label+" "+m.name+" "+m.org).includes(query));
      const date=data.sources.arena.dates?.[id];
      const count=new Set(entries.map(e=>e.m.id)).size;
      $("#codeMeta").textContent=[date && "Публикация "+dayLong(date)+" "+date.slice(0,4),
        count+" "+plural(count,"модель","модели","моделей"), entries.length+" "+plural(entries.length,"режим","режима","режимов"),
        query && "Найдено "+filtered.length].filter(Boolean).join("  ·  ");
      more.hidden=limit>=filtered.length;
      more.innerHTML="Показать ещё "+Math.min(30,Math.max(0,filtered.length-limit))+" "+icon("down");
      const shown=filtered.slice(0,limit);
      const top=entries[0]?.v;
      const lo=Math.min(...shown.map(({v})=>v.lo??v.elo));
      const hi=Math.max(...shown.map(({v})=>v.hi??v.elo));
      const position=v=>(v-lo)/(hi-lo||1)*100;
      $("#codeRows").innerHTML=shown.map(({m,v})=>{
        const hasBounds=v.lo!=null && v.hi!=null;
        const close=hasBounds && top.lo!=null && v.hi>=top.lo;
        const range=hasBounds?`${nf(v.lo,1)} – ${nf(v.hi,1)}`:"—";
        return `<div class="code-grid code-row">${place(v.rank)}
          <div class="name-cell">${mark(m)}<div><b>${esc(m.name)}</b> ${v.mode?`<span class="tag mode">${esc(v.mode)}</span>`:""}<small>${esc(m.org)}${!v.mode?" · режим не указан":""}</small></div></div>
          <b class="code-elo">${nf(v.elo,1)}</b>
          <div class="interval"><div class="z-ci">${hasBounds?`<i class="ci" style="left:${position(v.lo)}%;width:${position(v.hi)-position(v.lo)}%"></i>`:""}<i class="pt" style="left:${position(v.elo)}%"></i></div>${range}</div>
          <div class="code-gap">${v.rank===1?"Лидер":`−${nf(top.elo-v.elo,1)}${close?"<small>Близкая оценка</small>":""}`}</div>
          <span class="code-votes">${nf(v.votes)}</span></div>`;
      }).join("")||'<div class="empty">Нет результатов для этого запроса.</div>';
    }
    tabs.onclick=e=>{
      const el=e.target.closest("[data-code]"); if(!el)return;
      id=el.dataset.code;limit=20;render();
    };
    search.oninput=()=>{limit=20;render();};
    more.onclick=()=>{limit+=30;render();};
    render();
  }

  const providers = [
    {id:"arena", name:"Arena", icon:"chat", text:"Агенты, диалоги, математика, зрение и сайты. В разделе «Код и веб» можно сравнить все режимы Code Arena."},
    {id:"epoch", name:"Epoch AI", icon:"atom", text:"Физика CritPt v2, математика FrontierMath и проверка фактов SimpleQA Verified. Индекс ECI доступен отдельно в каталоге."},
    {id:"aa", name:"Artificial Analysis", icon:"brain", text:"Intelligence Index даёт две трети веса в направлении «Интеллект». Сравниваем лучшие режимы моделей по месту в нашей выборке."},
    {id:"designarena", name:"DesignArena", icon:"code", text:"В тесте Code to Video модели создают ролики с помощью кода. Зрители выбирают лучший результат вслепую."},
  ];

  const STALE_MS = 84 * 3600e3;
  function bindSources(data, {esc, nf, plural, dayLong}) {
    const src = data.sources, aa = src.aa;
    const fmt = date => date ? new Date(date).toLocaleString("ru-RU",{
      timeZone:"Europe/Moscow",dateStyle:"short",timeStyle:"short"})+" МСК" : "нет данных";
    const late = id => id==="aa" ? !aa || Date.now()-Date.parse(aa.published)>STALE_MS :
      data.status[id]?.ok===false || data.status[id]?.cached || Date.now()-Date.parse(src[id]?.fetched)>STALE_MS;
    const info = {
      arena:"Публикация "+dayLong(src.arena.published),
      aa:aa ? `Индекс v${aa.version} · ${aa.count} ${plural(aa.count,"модель","модели","моделей")} · ${fmt(aa.published)}` : "Нет данных для расчёта",
      epoch:"Модели по "+dayLong(src.epoch.latest_model),
      designarena:"Code to Video",
    };
    $("#fxDate").textContent="Курс на "+dayLong(data.fx?.date)+" · "+nf(data.fx?.usd_rub,2)+" ₽ за доллар";
    $("#routerDate").textContent="Загружено "+fmt(src.openrouter?.fetched);
    $("#sourceList").innerHTML=providers.map(({id,name,icon:key,text})=>{
      const url=src[id]?.url || "https://artificialanalysis.ai/";
      return `<article data-source="${id}">
        <div class="src-title"><span>${icon(key)}</span><h3><a href="${esc(url)}" target="_blank" rel="noopener">${name} ${icon("external")}</a></h3><button type="button" aria-expanded="false" aria-controls="tests-${id}" aria-label="Тесты и веса · ${name}"></button></div>
        <p>${text}</p>
        <div class="src-tests" id="tests-${id}" hidden></div>
        <div class="src-update"><span>${esc(info[id])}</span><span class="${late(id)?"late":""}">${late(id)?"Есть задержка · ":""}${id==="aa"?"Сверка":"Загрузка"} ${fmt(src[id]?.fetched)}</span></div>
        </article>`;
    }).join("");
    $("#sourceList").onclick=event=>{
      const button=event.target.closest("button[aria-controls]");
      if(!button) return;
      const panel=document.getElementById(button.getAttribute("aria-controls"));
      panel.hidden=!panel.hidden;
      button.setAttribute("aria-expanded",String(!panel.hidden));
    };
    return weights=>{
      const metrics=FizmatRating.sources(weights);
      const sum=weights.reduce((a,b)=>a+b);
      for(const {id} of providers) {
        const count=metrics[id].count;
        $("#sourceList [data-source="+id+"] button").innerHTML=
          `${count} ${plural(count,"тест","теста","тестов")} ${icon("down")}`;
        const parts=tests.filter(t=>t.source===id);
        const share=t=>t.weight*weights[t.group]/sum;
        const fields=parts.map(t=>`<div>${t.name}<b>${nf(100*share(t),2)}%</b></div>`);
        if(id==="arena"){
          const web=parts.filter(t=>t.id.startsWith("web")).reduce((v,t)=>v+share(t),0);
          fields.push(`<div class="web-share"><a href="#web">Из них Code Arena →</a><b>${nf(web*100,2)}%</b></div>`);
        }
        $("#tests-"+id).innerHTML=fields.join("");
      }
      const filter = weights.join()!==defaults.join();
      $("#sourceHint").textContent=(filter?"Показаны ваши веса. ":"Показаны исходные веса. ")+
        "Если у модели нет замера, его доля распределяется между остальными тестами.";
      $("#sourceBar").innerHTML=providers.map(s=>`<i data-source="${s.id}" style="width:${metrics[s.id].share*100}%"></i>`).join("");
      $("#sourceLegend").innerHTML=providers.map(s=>
        `<span data-source="${s.id}">${s.name}<b>${nf(metrics[s.id].share*100,1)}%</b></span>`).join("");
    };
  }

  function mount(data, {esc, nf, plural, dayLong, coversFamilies, compare}) {
    bindCodeArena(data,nf,dayLong,esc,plural);
    const renderSources = bindSources(data,{esc,nf,plural,dayLong});
    const calculate = create(data);
    let filters = fromStorage(), entries = calculate(filters.weights);
    let axis = -1, selected, sort = "score", direction = -1, limit = 12, rows = [], incoming = [], incomingAll = false, pair = [];
    const labels = [{name:"Общий", icon:"trophy"}, ...groups];
    const stamp = data.built.slice(0,10);
    const aa = data.sources.aa;
    const aaLate = !aa || Date.now() - Date.parse(aa.published) > STALE_MS;
    const stale = aaLate || Date.now() - Date.parse(data.built) > STALE_MS || Object.values(data.status || {}).some(s => !s.ok || s.cached);
    const query = $("#rankQuery");
    const rowBox = $("#rankRows");
    const incomingBox = $("#incoming");
    const incomingList = $("#incomingList");
    const incomingToggle = $("#incomingToggle");
    const form = $("#filters");
    const mobile = matchMedia("(max-width: 900px)");
    const settings = $("#filtersDialog");
    const card = $("#profileDialog");
    const modal = $("#detailsDialog");
    const close = `<button class="icon-button" data-close aria-label="Закрыть">${icon("close")}</button>`;
    const changes = () => Object.entries(initial()).filter(([k,v]) => String(filters[k])!==String(v)).length;
    const pct = n => nf(n*100,1) + "%";
    const cost = row => row.price == null ? "—" : nf(row.price)+" ₽";
    const reference = row => row.relative == null ? "" : nf(row.relative,2)+"×";
    const summarize = row => row.score == null ? "—" : nf(row.score,2);
    const joinList = items => items.length < 3 ? items.join(" и ") : items.join(", ");
    const axisName = () => axis < 0 ? "Общий рейтинг" : groups[axis].name;
    const actions = () => `<div class="profile-actions"><button class="action primary" data-details>Разбор по тестам ${icon("arrow")}</button><button class="action" data-compare>${icon("compare")}Сравнить</button></div>`;
    document.querySelectorAll("[data-icon]").forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
    document.querySelectorAll("dialog").forEach(el => el.addEventListener("click", event => {
      if (event.target.closest("[data-close]")) el.close();
      if (event.target === el) {
        const b = el.getBoundingClientRect();
        if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) el.close();
      }
    }));
    $("#updated").innerHTML = `<i class="${stale ? "late" : ""}"></i>Обновлено ${dayLong(stamp)} ${stamp.slice(0,4)}${stale ? " · есть задержка" : ""} ${icon("down")}`;
    $("#updated").onclick = () => $("#sourcesDialog").showModal();
    $("#poolSize").textContent = `В расчёте участвуют ${entries.length} из ${data.models.length} моделей каталога. Берём релизы за 550 дней с данными Arena, ECI или ценой, первые 40 моделей в основных зачётах чата, веба, зрения и ECI, а также участников Agent Arena, теста видео и пилота ЕГЭ. Поиск, срок выхода, разработчик и бюджет скрывают строки, сохраняя баллы и места.`;
    $("#ratingOrg").innerHTML = '<option value="">Все</option>' + [...new Set(entries.map(e=>e.m.org).filter(Boolean))].sort().map(o=>`<option>${esc(o)}</option>`).join("");
    $("#axes").innerHTML = labels.map((g,i) => `<button type="button" data-axis="${i-1}">${icon(g.icon)}${g.name}</button>`).join("");
    function setAxis(next) {
      axis = next; sort="score"; direction=-1; limit=12; incomingAll=false; selected=null;
      render();
      $("#axes [aria-pressed=true]").scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
    }
    $("#axes").onclick = event => {
      const el = event.target.closest("[data-axis]");
      if (!el) return;
      const next=Number(el.dataset.axis);
      if (next!==1 && location.hash==="#web") history.replaceState(null,"","#rating");
      setAxis(next);
    };
    $("#rankHeads").onclick = event => {
      const el=event.target.closest("[data-sort]");
      if(!el) return;
      const k=el.dataset.sort;
      direction=k===sort ? -direction : ["name","price"].includes(k) ? 1 : -1;
      sort=k; selected=null; limit=12; render();
    };
    $("#rankMore").onclick = () => {limit+=20;render();};
    function search(open) {
      $("#rankSearch").hidden=!open;
      $("#openSearch").setAttribute("aria-expanded",open);
      if(open) query.focus();
      else {query.value="";$("#openSearch").focus();render();}
    }
    $("#openSearch").onclick=()=>search($("#rankSearch").hidden);
    $("#closeSearch").onclick=()=>search(false);
    query.onkeydown=event=>{if(event.key==="Escape") search(false);};
    query.oninput=()=>{selected=null;limit=12;render();};

    function rowHTML(row) {
      const {result:r, m} = row;
      const value=summarize(r), prefix=!row.qualifies && r.score!=null ? "≈" : "";
      const label = esc(m.name) + (row.rank ? ", место " + row.rank : ", без места") + ", балл " + prefix + value
        + ", охват " + pct(r.coverage) + ", цена задачи " + cost(row);
      return `<button type="button" class="r-grid rank-row" data-model="${esc(m.id)}" aria-label="${label}" aria-pressed="${row===selected}">
        ${place(row.rank)}
        <span class="name-cell">${mark(m)}<span><b>${esc(m.name)}</b><small>${esc(m.org || "—")}</small></span></span>
        <span class="result-cell"><b>${prefix}${value}</b><i><i style="width:${r.score||0}%"></i></i></span>
        <span class="coverage-cell" title="${r.count} из ${r.possible} тестов"><i style="--arc:${r.coverage*360}deg"></i>${pct(r.coverage)}</span>
        <span class="cost-cell" title="Медиана Agent Arena${row.relative!=null?" · "+reference(row)+" от Opus 5.5":""}">${cost(row)}</span>
        ${icon("right")}</button>`;
    }
    function incomingCardHTML(row) {
      const {result:r, m} = row;
      const miss = missing(row, axis);
      const wait = miss.length ? "Ждёт " + joinList(miss) : "Мало замеров";
      const label = `${esc(m.name)}, предварительный балл ${summarize(r)}, охват ${pct(r.coverage)}, ${esc(wait)}`;
      return `<button type="button" class="incoming-card" data-model="${esc(m.id)}" aria-label="${label}" aria-pressed="${row===selected}">
        <span class="incoming-top">
          ${mark(m)}
          <span class="incoming-name"><b>${esc(m.name)}</b><small>${esc(m.org || "—")}${m.date ? " · " + dayLong(m.date) : ""}</small></span>
          <b class="incoming-score">≈${summarize(r)}</b>
        </span>
        <span class="incoming-meta">
          <span class="incoming-cov" title="${r.count} из ${r.possible} тестов"><i style="--arc:${r.coverage*360}deg"></i>${pct(r.coverage)} · ${r.count}/${r.possible}</span>
          <span class="incoming-wait" title="${esc(wait)}">${esc(wait)}</span>
        </span>
      </button>`;
    }
    function showProfile() {
      const side = $("#side");
      if (!selected) {side.replaceChildren();return;}
      const {m,result:r} = selected;
      const header = `<div class="profile-head">${mark(m)}<div><h2>${esc(m.name)}</h2><span>${esc(m.org || "—")}</span></div>
        ${mobile.matches ? close : `<button class="icon-button" data-details aria-label="Подробно о модели">${icon("external")}</button>`}</div>`;
      const html = `${header}${radar(selected.axes,nf)}
        <div class="profile-info"><span>${axis<0?"Общий балл":axisName()}<b>${summarize(r)}</b></span>
        <span>Тесты<b>${r.count} <em>из</em> ${r.possible}</b></span>
        <span>Охват<b>${pct(r.coverage)}</b></span></div>
        ${!selected.qualifies ? `<p class="low">Без места. ${!r.count?"Нет замеров.":"Охват ниже порога "+filters.min+"%."}</p>` : ""}
        ${actions()}`;
      if (mobile.matches) {
        side.replaceChildren();
        card.innerHTML=`<div class="profile">${html}<p class="mobile-cost">Цена задачи в Agent Arena · ${cost(selected)}</p></div>`;
      } else {
        if(card.open) card.close();
        card.replaceChildren();
        side.innerHTML=`<div class="profile">${html}</div>`+
          `<button class="weight-link" data-filters>${icon("sliders")}Настроить веса ${icon("right")}</button>`;
      }
    }
    function render() {
      const all = rank(entries, axis, filters.min/100);
      const qualified = all.filter(r=>r.qualifies);
      const shared = coversFamilies(qualified.map(r=>r.m));
      if (!shared) all.forEach(row=>{row.rank=null;});
      const count = qualified.length;
      $("#rankStats").innerHTML = `<span>${icon("cube")}<b>${count}</b> ${plural(count,"модель","модели","моделей")} ${shared?"в рейтинге":"с данными"}</span>
        <span>${icon("test")}<b>${axis<0?tests.length:groups[axis].tests.length}</b> ${axis<0?"тестов":plural(groups[axis].tests.length,"тест","теста","тестов")}</span>
        <span>${icon("grid")}<b>${groups.length}</b> направлений</span>`;
      $("#threshold").textContent=filters.min;
      const activeSources=providers.filter(s=>data.sources[s.id] && tests.some(t=>
        t.source===s.id && (axis<0 ? filters.weights[t.group]>0 : t.group===axis)));
      $("#heroSources").innerHTML=activeSources.map(s=>
        `<span data-source="${s.id}">${s.name}</span>`).join("")+icon("arrow");
      $("#heroSources").setAttribute("aria-label","Источники · "+activeSources.map(s=>s.name).join(", "));
      $("#webInfo").hidden=axis!==1;
      $("#intelligenceInfo").hidden=axis!==2;
      $("#filterCount").hidden=changes()===0;
      $("#filterCount").textContent=changes();
      $("#axes").querySelectorAll("button").forEach(el=>el.setAttribute("aria-pressed",Number(el.dataset.axis)===axis));
      $("#rankHeads").querySelectorAll("button").forEach(el=>{
        el.dataset.dir=el.dataset.sort===sort ? (direction<0?"desc":"asc") : "";
      });
      const q=normal(query.value);
      const matchCommon = r => (!filters.org || filters.org === r.m.org)
        && (!filters.open || r.m.open)
        && (filters.price==="" || r.price!=null && r.price<=Number(filters.price))
        && within(r.m,filters.months,stamp);
      rows = all.filter(r => (!q || normal(r.m.name+" "+r.m.org).includes(q))
        && matchCommon(r)
        && (filters.view==="all" || (filters.view==="low" ? !r.qualifies : r.qualifies || q)));
      incoming = filters.view==="ranked" && !q && filters.min > 0
        ? all.filter(r => !r.qualifies && r.result.count > 0
            && ["epoch","epoch_benchmark"].includes(r.m.dsrc) && within(r.m,"1",stamp) && matchCommon(r))
          .sort((a,b) => b.result.score - a.result.score || b.m.date.localeCompare(a.m.date)
            || b.result.coverage - a.result.coverage || a.m.name.localeCompare(b.m.name,"ru"))
        : [];
      const valueOf = r=>sort==="name" ? r.m.name : sort==="price" ? r.price : r.result[sort];
      if (sort!=="score" || direction!==-1) rows.sort((a,b)=>{
        const x=valueOf(a), y=valueOf(b);
        if(x==null || y==null) return Number(x==null)-Number(y==null);
        return direction * (sort==="name" ? x.localeCompare(y,"ru",{numeric:true}) : x-y);
      });
      const notes=[];
      if (aaLate && (axis===-1 || axis===2)) notes.push(aa ?
        "Artificial Analysis задерживается. Используем данные от "+dayLong(aa.published)+"." :
        "Нет данных Artificial Analysis. Индекс временно исключён из расчёта.");
      if(!shared) notes.push("Без мест. Не у всех актуальных Claude, GPT и Gemini достаточно замеров.");
      if(rows.some(x=>!x.qualifies)) notes.push("Знак ≈ означает предварительный балл при охвате ниже "+filters.min+"%.");
      if(changes() || query.value) notes.push(`Показано ${rows.length} из ${entries.length}. <button class="text-button" data-clear>Сбросить всё</button>`);
      $("#rankNote").innerHTML=notes.join(" ");
      const page=rows.slice(0,limit);
      const shownIncoming = incomingAll ? incoming : incoming.slice(0, 3);
      selected=page.find(r=>r.m.id===selected?.m.id)
        || shownIncoming.find(r=>r.m.id===selected?.m.id)
        || page[0]
        || shownIncoming[0];
      incomingBox.hidden = !incoming.length;
      if (incoming.length) {
        $("#incomingSub").textContent = "Релизы за месяц · охват ниже " + filters.min + "%";
        incomingToggle.hidden = incoming.length <= 3;
        incomingToggle.textContent = incomingAll ? "Свернуть" : "Ещё " + (incoming.length - 3);
        incomingToggle.setAttribute("aria-expanded", String(incomingAll));
        incomingList.innerHTML = shownIncoming.map(incomingCardHTML).join("");
      } else {
        incomingList.replaceChildren();
      }
      rowBox.innerHTML=page.map(rowHTML).join("") || `<div class="empty">По вашему запросу ничего не нашлось.<br><button class="text-button" data-clear>Сбросить фильтры</button> · <a href="#table" data-catalog>Искать в полном каталоге</a></div>`;
      const more=$("#rankMore");
      more.hidden=rows.length<=limit;
      more.innerHTML=`Показать ещё ${Math.min(20,Math.max(0,rows.length-limit))} ${icon("down")}`;
      showProfile();
    }
    function selectModel(next, el) {
      if (!next) return;
      const repeat = selected === next;
      selected = next;
      rowBox.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed","false");
      incomingList.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed","false");
      el.setAttribute("aria-pressed","true");
      showProfile();
      if(mobile.matches) {card.showModal();card.scrollTop=0;}
      else if(repeat) details();
    }
    rowBox.addEventListener("click",event=>{
      const el=event.target.closest("[data-model]");
      if(!el)return;
      selectModel(rows.find(r=>r.m.id===el.dataset.model), el);
    });
    incomingList.addEventListener("click",event=>{
      const el=event.target.closest("[data-model]");
      if(!el)return;
      selectModel(incoming.find(r=>r.m.id===el.dataset.model), el);
    });
    incomingToggle.onclick=()=>{incomingAll=!incomingAll;render();};
    mobile.addEventListener("change",showProfile);

    function details() {
      const {m,parts,overall,weights} = selected;
      const groupsHTML=groups.map((g,i)=>{
        const cells=tests.map(({group,id,name,source},j)=>{
          if(group!==i) return "";
          const p=parts[j];
          const raw=!p ? "—" : id==="aa" ? "v"+esc(aa.version) :
            ["facts","physics","mathx"].includes(id)?pct(p.value):nf(p.value,1);
          const w=p && overall.known ? weights[j]/overall.known : 0;
          const src=id.startsWith("agent")?"Agent Arena":id.startsWith("web")?"Code Arena":providers.find(s=>s.id===source).name;
          const date=id==="aa"?aa?.published:data.sources.arena?.dates?.[id];
          const link=data.sources[source]?.url;
          return `<div class="test-row" data-test="${id}"><span>${name}<small>${p?`<a target="_blank" rel="noopener" href="${esc(link)}">${src} ↗</a>${date?" · "+dayLong(date):""}${p.raw.mode?" · "+esc(p.raw.mode):""}`:"Нет замера"}</small></span>
            <span>${raw}</span><span>${p ? nf(p.place,Number.isInteger(p.place)?0:1)+" / "+p.count:"—"}</span>
            <span>${p?nf(p.score,2):"—"}</span><span>${p?pct(w):"—"}</span><b>${p?nf(p.score*w,2):"—"}</b></div>`;
        }).join("");
        return `<div class="test-group">${icon(g.icon)}${g.name}<b>${summarize(selected.axes[i])}</b></div>${cells}`;
      }).join("");
      modal.innerHTML=`<div class="modal-top">${mark(m)}<h2 id="detailsTitle">${esc(m.name)}</h2>${close}</div>
        <div class="dialog-body">
          <div class="breakdown"><div>Общий балл<b>${summarize(overall)} <small>/ 100</small></b></div>
          <div>Охват<b>${pct(overall.coverage)}</b></div><div>Цена задачи<b>${cost(selected)}</b></div>
          <div>К Opus 5.5<b>${reference(selected)||"—"}</b></div></div>
          <p>${overall.coverage<filters.min/100 || !overall.count ? "Для места в общем рейтинге не хватает данных. ":""}Балл за тест зависит от места. Умножаем его на вес и получаем вклад в общий балл. Показаны веса с учётом пропусков.</p>
          <div class="test-row test-header"><span>Тест</span><span>Замер</span><span>Место</span><span>Балл</span><span>Вес</span><span>Вклад</span></div>
          ${groupsHTML}
          <p>При равных замерах учитываем среднее место. Для Artificial Analysis указаны версия индекса и место в нашей выборке. Цена — медиана одной задачи Agent Arena по курсу ЦБ РФ${data.fx?.date?" на "+dayLong(data.fx.date):""}.</p>
        </div>
        <div class="modal-actions"><button class="action" data-filters>${icon("sliders")}Веса</button><button class="action primary" data-compare>${icon("compare")}Сравнить модели</button></div>`;
      modal.showModal(); modal.scrollTop=0;
    }

    $("#weightInputs").innerHTML=groups.map((g,i)=>`<label class="range-line">${g.name}<input type="range" min="0" max="100" step="1" name="w${i}"><output></output></label>`).join("");
    const readWeights=()=>groups.map((_,i)=>Number(form.elements["w"+i].value));
    function updateSliders() {
      const w=readWeights(), sum=w.reduce((a,b)=>a+b,0);
      form.querySelectorAll("output").forEach((el,i)=>{
        el.value=i===0 ? form.elements.min.value+"%" : sum?pct(w[i-1]/sum):"—";
        el.previousElementSibling.setAttribute("aria-valuetext",el.value);
      });
      form.querySelector('[type="submit"]').disabled=!sum;
      $("#weightWarning").hidden=!!sum;
    }
    function fillFilters(f) {
      for (const k of ["view","months","org","price","min"]) form.elements[k].value=f[k];
      form.elements.open.checked=f.open;
      f.weights.forEach((w,i)=>{form.elements["w"+i].value=w;});
      updateSliders();
    }
    function showFilters() {
      fillFilters(filters);settings.showModal();settings.scrollTop=0;
    }
    function applySettings(f) {
      filters=f; limit=12; incomingAll=false; selected=null;
      renderSources(f.weights);
      try {localStorage.setItem(storeKey,JSON.stringify({weights:f.weights,min:f.min}));} catch {}
      entries=calculate(f.weights);
      render();
      if(pair.length) showPair(pair);
    }
    $("#openFilters").onclick=showFilters;
    $("#resetFilters").onclick=()=>fillFilters(initial());
    form.oninput=updateSliders;
    form.onsubmit=event=>{
      event.preventDefault();
      const weights=readWeights();
      if(!weights.some(w=>w>0))return;
      const {view,org,months,price,min}=Object.fromEntries(new FormData(form));
      applySettings({view,org,months,price,min:Number(min),weights,open:form.elements.open.checked});
      settings.close();
    };
    document.addEventListener("click",event=>{
      const el=event.target.closest("button, a");
      if(!el) return;
      if(el.hasAttribute("data-clear")){
        query.value="";direction=-1;sort="score";applySettings(initial());
      } else if(el.hasAttribute("data-catalog")) {
        const q=$("#q"); q.value=query.value; q.dispatchEvent(new Event("input"));
      } else if(el.hasAttribute("data-details")) details();
      else if(el.hasAttribute("data-compare") || el.hasAttribute("data-filters")) {
        modal.close();card.close();
        if(el.hasAttribute("data-filters"))showFilters();
        else {
          const other=rank(entries,axis).find(r=>r.m.id!==selected.m.id);
          if(other) compare(selected.m.id,other.m.id);
        }
      }
    });
    $("#methodWeights").innerHTML=groups.map((g,i)=>`<div><b>${icon(g.icon)} ${g.name}<span>${pct(g.weight/defaults.reduce((a,b)=>a+b))}</span></b><p>${tests.filter(t=>t.group===i).map(t=>t.name+" "+pct(t.weight)).join(" · ")}</p></div>`).join("");
    function showPair(models) {
      pair=models;
      const items=pair.map(m=>entries.find(e=>e.m.id===m.id));
      const common=FizmatRating.comparable(items);
      const showCommon=common && items.some(e=>e.overall.count!==common[0].count);
      const target=$("#pairScores");
      if(!items.some(Boolean)){target.innerHTML='<p>У этой пары нет сводных оценок. Ниже доступны отдельные замеры.</p>';return;}
      target.innerHTML=`<div class="versus">${pair.map((m,i)=>`<div>${mark(m)}<span>${esc(m.name)}</span>
        <b>${items[i]?.overall.count ? (items[i].overall.coverage<filters.min/100?"≈":"")+summarize(items[i].overall):"—"}</b></div>`).join("")}
        ${groups.map((g,i)=>{
          const values=items.map(r=>r?.axes[i].score??null);
          const bar=(value)=>`<span><b>${nf(value,1)}</b><i><i style="width:${value||0}%"></i></i></span>`;
          return `<div class="duel-bars">${bar(values[0])}<strong>${g.name}</strong>${bar(values[1])}</div>`;
        }).join("")}
        <div class="duel-bars pair-extra"><span>${items[0]?pct(items[0].overall.coverage):"—"}</span><strong>Охват</strong><span>${items[1]?pct(items[1].overall.coverage):"—"}</span></div>
        <div class="duel-bars pair-extra"><span>${items[0]?cost(items[0]):"—"}</span><strong>Цена задачи</strong><span>${items[1]?cost(items[1]):"—"}</span></div>
        ${showCommon ?
          `<div class="duel-bars pair-extra common"><span>${summarize(common[0])}</span><strong>Общие тесты · ${common[0].count}</strong><span>${summarize(common[1])}</span></div>` : ""}
        </div><p>Сводные баллы по лучшим замерам. ${showCommon?"В строке «Общие тесты» учитываем только замеры, которые есть у обеих моделей. ":""}${items.some(e=>e && e.overall.coverage<filters.min/100)?"≈ — охват ниже "+filters.min+"%. ":""}Выбор режима меняет только таблицу ниже.</p>`;
    }
    render();
    renderSources(filters.weights);
    return {showPair, openWeb:()=>setAxis(1), shareWeights:()=>[...filters.weights, filters.min].join("-")};
  }
  return {mount,mark};
})();
