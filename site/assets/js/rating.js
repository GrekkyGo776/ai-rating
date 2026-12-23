/* Шкала и веса сводного рейтинга. В браузере и в тестах используется один и тот же расчёт. */
"use strict";
const FizmatRating = (() => {
  const groups = [
    { name: "Агенты", icon: "bot", weight: 35, tests: [
      ["agent", "Агент · общий зачёт", 1], ["agent_work", "Рабочие задачи", 1],
      ["agent_code", "Код агента", 1], ["agent_outcome", "Доведение до результата", 1],
    ] },
    { name: "Код и веб", icon: "code", weight: 15, tests: [
      ["web", "Веб-разработка", 1], ["web_react", "React", 1], ["web_html", "HTML", 1],
      ["web_image", "Сайт по картинке", 1], ["code_video", "Видео кодом", 1],
    ] },
    { name: "Интеллект", icon: "brain", weight: 25, tests: [
      ["aa", "Intelligence Index", 2], ["facts", "Факты · SimpleQA", 1],
    ] },
    { name: "Общение", icon: "chat", weight: 10, tests: [
      ["ru", "Русский язык", 2], ["text", "Общий чат", 1],
    ] },
    { name: "Точные науки", icon: "atom", weight: 10, tests: [
      ["math", "Математика · Arena", 3], ["physics", "Физика · CritPt v2", 4], ["mathx", "FrontierMath", 3],
    ] },
    { name: "Зрение", icon: "eye", weight: 5, tests: [
      ["vision", "Фото и схемы", 1], ["vision_hw", "Задачи по фото", 1],
    ] },
  ];
  const total = a => a.reduce((s, x) => s + x, 0);
  const defaults = groups.map(g => g.weight);
  const sourceOf = id => id === "aa" ? "aa" : id === "code_video" ? "designarena" :
    ["physics","mathx","facts"].includes(id) ? "epoch" : "arena";
  const tests = groups.flatMap(({tests}, group) => {
    const sum = total(tests.map(t => t[2]));
    return tests.map(([id, name, w]) => ({id, name, group, weight: w / sum, source: sourceOf(id)}));
  });

  // Вес источника до исключения пропусков конкретной модели.
  function sources(weights = defaults) {
    const result = {};
    for (const t of tests) {
      const src = result[t.source] ??= {count:0, share:0};
      src.count++;
      src.share += t.weight * weights[t.group] / total(weights);
    }
    return result;
  }

  // AA передаёт в интерфейс только порядок в нашей выборке и режимы. Никаких
  // исходных баллов AA из этого порядка не восстанавливаем.
  function attachAA(data, snapshot) {
    const positions = snapshot?.positions;
    if (snapshot?.source !== "Artificial Analysis" || !positions || typeof positions !== "object"
        || Array.isArray(positions) || !Number.isFinite(Date.parse(snapshot.as_of))
        || !Number.isFinite(Date.parse(snapshot.checked)) || !/^\d+(?:\.\d+)*$/.test(snapshot.version)) return false;
    const size = Object.keys(positions).length;
    const pool = new Set(data.rating_ids);
    const matches = data.models.filter(m=>pool.has(m.id) && Object.hasOwn(positions,m.id));
    if (matches.length < 2 || matches.some(m=>{
      const row = positions[m.id];
      return !row || !(row.place >= 1 && row.place <= size) || !Number.isFinite(row.place)
        || !Number.isInteger(row.place*2) || typeof row.mode !== "string";
    })) return false;
    data.sources.aa = {url:"https://artificialanalysis.ai/", version:snapshot.version,
      count:matches.length, fetched:snapshot.checked, published:snapshot.as_of};
    for (const m of matches) m.aa = positions[m.id];
    return true;
  }
  const sample = (m, id) => m.arena?.[id] ?? m.bench?.[id] ?? m[id];
  // RANK.AVG в порядке убывания. Равные результаты получают среднее место.
  function percentiles(pool, id) {
    const ranked = pool.map(m => {
      const raw = sample(m, id);
      return {id: m.id, raw, value: id === "aa" ? raw?.place : raw?.elo ?? raw?.v};
    }).filter(x => Number.isFinite(x.value))
      .sort((a,b) => id === "aa" ? a.value - b.value : b.value - a.value);
    const count = ranked.length, scores = new Map();
    if (count < 2) return scores;
    for (let i = 0, j; i < count; i = j) {
      j = i + 1;
      while (j < count && ranked[j].value === ranked[i].value) j++;
      const place = (i + j + 1) / 2;
      const score = 100 * (count - place) / (count - 1);
      for (let k = i; k < j; k++) scores.set(ranked[k].id, {...ranked[k], score, place, count});
    }
    return scores;
  }
  function summarize(parts, weights) {
    let known = 0, count = 0, sum = 0;
    parts.forEach((part,i) => {
      if (!part || !weights[i]) return;
      known += weights[i];
      sum += part.score * weights[i];
      count++;
    });
    // Округляем только охват до 8 знаков перед проверкой порога (как в таблице).
    return {score: known ? Math.min(100, sum / known) : null, count, known,
      coverage: total(weights) ? Math.round(known / total(weights) * 1e8) / 1e8 : 0,
      possible: weights.filter(w => w > 0).length};
  }
  function create({models, rating_ids, fx}) {
    const ids = new Set(rating_ids);
    const pool = models.filter(m => ids.has(m.id));
    const scores = tests.map(t => percentiles(pool, t.id));
    const base = models.find(m => m.id === "claudeopus55")?.arena?.agent?.cost_p50;
    const entries = pool.map(m => {
      const parts = scores.map(s => s.get(m.id));
      const axes = groups.map((_,g) => summarize(parts, tests.map(t => t.group === g ? t.weight : 0)));
      const cost = m.arena?.agent?.cost_p50;
      const price = Number.isFinite(cost) && fx?.usd_rub > 0 ? Math.round(cost * fx.usd_rub) : null;
      const relative = Number.isFinite(cost) && base > 0 ? cost / base : null;
      return {m, parts, axes, price, relative};
    });
    return (weights = defaults) => {
      const w = tests.map(t => weights[t.group] * t.weight);
      return entries.map(entry => ({...entry, weights: w, overall: summarize(entry.parts, w)}));
    };
  }
  function rank(entries, axis = -1, threshold = .7) {
    return entries.map(e => {
      const result = axis < 0 ? e.overall : e.axes[axis];
      return {...e, result, qualifies: result.score != null && result.coverage >= threshold};
    }).sort((a,b) => Number(b.qualifies) - Number(a.qualifies)
      || (a.qualifies && Math.abs(b.result.score - a.result.score) > 1e-10 ? b.result.score - a.result.score : 0)
      || b.result.coverage - a.result.coverage || a.m.name.localeCompare(b.m.name, "ru"))
      .map((e,i) => ({...e, rank: e.qualifies ? i + 1 : null}));
  }
  function comparable(pair) {
    if (!pair.every(Boolean)) return null;
    const shared = pair.map(row => summarize(row.parts.map((p,i) =>
      pair.every(e=>e.parts[i]) ? p : null), row.weights));
    return shared[0].count ? shared : null;
  }
  const shortTestNames = {
    agent:"Агент", agent_work:"Работа", agent_code:"Код агента", agent_outcome:"Результат",
    web:"WebDev", web_react:"React", web_html:"HTML", web_image:"Сайт по фото", code_video:"Видео кодом",
    aa:"Artificial Analysis", facts:"SimpleQA", ru:"Русский", text:"Общий чат",
    math:"Математика Arena", physics:"CritPt v2", mathx:"FrontierMath", vision:"Фото и схемы", vision_hw:"Задачи по фото",
  };
  // Краткий список наиболее весомых недостающих источников или направлений.
  function missing(entry, axis = -1) {
    if (!entry) return [];
    if (axis >= 0) {
      return tests.map((t, i) => ({t, i}))
        .filter(({t, i}) => t.group === axis && !entry.parts[i])
        .sort((a, b) => b.t.weight - a.t.weight)
        .slice(0, 3)
        .map(({t}) => shortTestNames[t.id] || t.name);
    }
    const items = [];
    const arenaActive = tests.map((t, i) => ({t, i})).filter(({t, i}) => t.source === "arena" && entry.weights[i] > 0);
    const noArena = arenaActive.length > 0 && arenaActive.every(({i}) => !entry.parts[i]);
    if (noArena) items.push({label: "Arena", weight: arenaActive.reduce((s, {i}) => s + entry.weights[i], 0)});
    const skippedGroups = new Set();
    if (!noArena) {
      groups.forEach((g, gi) => {
        const gTests = tests.map((t, i) => ({t, i})).filter(({t, i}) => t.group === gi && entry.weights[i] > 0);
        if (!gTests.length || !gTests.some(({t}) => t.source === "arena")) return;
        if (gTests.every(({i}) => !entry.parts[i])) {
          skippedGroups.add(gi);
          items.push({label: g.name, weight: gTests.reduce((s, {i}) => s + entry.weights[i], 0)});
        }
      });
    }
    tests.forEach((t, i) => {
      if (!entry.weights[i] || entry.parts[i]) return;
      if (noArena && t.source === "arena") return;
      if (skippedGroups.has(t.group)) return;
      items.push({label: t.id === "aa" ? "AA" : (shortTestNames[t.id] || t.name), weight: entry.weights[i]});
    });
    items.sort((a, b) => b.weight - a.weight);
    const totalMissing = items.reduce((s, x) => s + x.weight, 0);
    const picked = items.filter((x, idx) => idx === 0 || x.weight >= totalMissing * 0.12).slice(0, 3).map(x => x.label);
    return picked.length === 1 && picked[0] === "AA" ? ["Artificial Analysis"] : picked;
  }
  return {groups, tests, create, defaults, rank, comparable, sources, attachAA, missing};
})();
if (typeof module !== "undefined") module.exports = FizmatRating;
