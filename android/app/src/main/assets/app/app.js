(() => {
  const homeView = document.getElementById('homeView');
  const resultsView = document.getElementById('resultsView');
  const homeForm = document.getElementById('homeSearchForm');
  const topForm = document.getElementById('topSearchForm');
  const homeQuery = document.getElementById('homeQuery');
  const topQuery = document.getElementById('topQuery');
  const homeClear = document.getElementById('homeClear');
  const topClear = document.getElementById('topClear');
  const resultsMeta = document.getElementById('resultsMeta');
  const resultsList = document.getElementById('resultsList');
  const asideStat = document.getElementById('asideStat');
  const footerStats = document.getElementById('footerStats');
  const brandSmall = document.getElementById('brandSmall');

  let INDEX = [];

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function tokenize(text) {
    return (String(text || '').toLower().match(/[\w\u0980-\u09FF]+/g) || []).filter(t => t.length > 1);
  }

  function highlight(text, query) {
    const safe = escapeHtml(text || '');
    const terms = tokenize(query).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!terms.length) return safe;
    const re = new RegExp(`(${terms.join('|')})`, 'ig');
    return safe.replace(re, '<mark>$1</mark>');
  }

  function makeSnippet(content, query, maxLen = 230) {
    const text = String(content || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    const terms = tokenize(query);
    const lower = text.toLowerCase();
    let pos = -1;
    for (const t of terms) {
      const p = lower.indexOf(t);
      if (p !== -1 && (pos === -1 || p < pos)) pos = p;
    }
    let snippet;
    let end;
    if (pos === -1) {
      snippet = text.slice(0, maxLen);
      end = Math.min(text.length, maxLen);
    } else {
      const start = Math.max(0, pos - 70);
      end = Math.min(text.length, start + maxLen);
      snippet = (start > 0 ? '...' : '') + text.slice(start, end).trimStart();
    }
    if (end < text.length) snippet = snippet.trimEnd() + '...';
    return snippet;
  }

  function scoreDoc(doc, terms) {
    const title = String(doc.title || '').toLowerCase();
    const desc = String(doc.description || '').toLowerCase();
    const content = String(doc.content || '').toLowerCase();
    const site = String(doc.site_name || '').toLowerCase();
    const url = String(doc.url || '').toLowerCase();
    let score = 0;
    let matched = 0;
    for (const t of terms) {
      let termScore = 0;
      if (title.includes(t)) termScore += 5;
      if (desc.includes(t)) termScore += 2;
      if (site.includes(t)) termScore += 1.5;
      if (content.includes(t)) termScore += 1;
      if (url.includes(t)) termScore += 0.5;
      if (termScore > 0) { score += termScore; matched++; }
    }
    if (matched === 0) return 0;
    // bonus for matching all terms
    score += (matched / terms.length) * 2;
    return score;
  }

  function searchLocal(query) {
    const terms = tokenize(query);
    if (!terms.length) return { results: [], total: 0 };
    const ranked = [];
    for (const doc of INDEX) {
      const s = scoreDoc(doc, terms);
      if (s > 0) ranked.push({ doc, s });
    }
    ranked.sort((a, b) => b.s - a.s);
    const top = ranked.slice(0, 20).map(({ doc }) => ({
      title: doc.title,
      url: doc.url,
      description: doc.description,
      snippet: makeSnippet(doc.content || doc.description || '', query),
      site_name: doc.site_name,
      lang: doc.lang
    }));
    return { results: top, total: ranked.length };
  }

  function setMode(mode) {
    document.body.classList.toggle('mode-results', mode === 'results');
    homeView.hidden = mode !== 'home';
    resultsView.hidden = mode !== 'results';
  }

  function syncClear(input, btn) { btn.hidden = !input.value; }
  function setQuery(q) {
    homeQuery.value = q; topQuery.value = q;
    syncClear(homeQuery, homeClear); syncClear(topQuery, topClear);
  }

  function faviconLetter(name, url) {
    const source = (name || url || 'P').trim();
    return escapeHtml(source.charAt(0) || 'P');
  }

  function displayUrl(url) {
    try {
      const u = new URL(url);
      const path = (u.pathname + u.search).replace(/\/$/, '');
      return u.host.replace(/^www\./, '') + (path === '/' ? '' : path);
    } catch { return url; }
  }

  function renderLoading(q) {
    resultsMeta.textContent = '';
    resultsList.innerHTML = `<div class="loading-row"><div class="spinner" aria-hidden="true"></div><span>Searching Porag index for <strong>${escapeHtml(q)}</strong>...</span></div>`;
  }

  function renderEmpty(q) {
    resultsMeta.innerHTML = `No results found for <strong>${escapeHtml(q)}</strong>`;
    resultsList.innerHTML = `
      <div class="state-card">
        <div class="state-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/><path d="M8 11h6"/></svg></div>
        <h2>No results found</h2>
        <p>Porag couldn't find pages matching <span class="state-query">"${escapeHtml(q)}"</span> in its own index yet. Try different keywords, or search for Bangladesh, government, GitHub, or porag.me.</p>
      </div>`;
  }

  function renderResults(data) {
    const q = data.query || '';
    const results = data.results || [];
    const total = data.total ?? results.length;
    const seconds = ((data.elapsed_ms || 0) / 1000).toFixed(2);
    resultsMeta.innerHTML = `About <strong>${total}</strong> result${total === 1 ? '' : 's'} (${seconds} seconds) &middot; <strong>Porag Search</strong>`;
    if (!results.length) { renderEmpty(q); return; }
    resultsList.innerHTML = results.map(r => {
      const title = escapeHtml(r.title || r.url);
      const url = escapeHtml(r.url || '#');
      const site = escapeHtml(r.site_name || displayUrl(r.url || ''));
      const shownUrl = escapeHtml(displayUrl(r.url || ''));
      const snippet = highlight(r.snippet || r.description || '', q);
      const letter = faviconLetter(r.site_name, r.url);
      return `
        <article class="result-card">
          <div class="result-source">
            <span class="result-favicon" aria-hidden="true">${letter}</span>
            <span class="result-site">${site}</span>
            <span class="result-url">${shownUrl}</span>
          </div>
          <h2 class="result-title"><a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a></h2>
          <p class="result-snippet">${snippet}</p>
        </article>`;
    }).join('');
  }

  function pushQuery(q) {
    try {
      const url = q ? `?q=${encodeURIComponent(q)}` : location.pathname;
      history.pushState({ q: q || '' }, '', url);
    } catch (e) { /* file:// or restricted */ }
  }

  function doSearch(query, push = true) {
    const q = (query || '').trim();
    if (!q) {
      setMode('home'); setQuery('');
      if (push) pushQuery('');
      return;
    }
    setMode('results');
    setQuery(q);
    renderLoading(q);
    if (push) pushQuery(q);
    const start = performance.now();
    setTimeout(() => {
      const { results, total } = searchLocal(q);
      renderResults({ query: q, results, total, elapsed_ms: Math.round(performance.now() - start) });
    }, 50);
  }

  window.addEventListener('popstate', () => {
    try {
      const params = new URLSearchParams(location.search);
      const q = params.get('q') || '';
      if (q) doSearch(q, false);
      else { setMode('home'); setQuery(''); }
    } catch (e) { setMode('home'); setQuery(''); }
  });

  async function loadIndex() {
    if (window.PORAG_INDEX && Array.isArray(window.PORAG_INDEX)) {
      INDEX = window.PORAG_INDEX;
      return;
    }
    try {
      const resp = await fetch('index.json');
      INDEX = await resp.json();
    } catch (e) {
      INDEX = [];
    }
  }

  function updateStats() {
    const n = INDEX.length;
    footerStats.textContent = `${n} pages indexed by Porag`;
    asideStat.innerHTML = `<strong>${n}</strong> pages in Porag's own index`;
  }

  homeForm.addEventListener('submit', e => { e.preventDefault(); doSearch(homeQuery.value); });
  topForm.addEventListener('submit', e => { e.preventDefault(); doSearch(topQuery.value); });
  homeQuery.addEventListener('input', () => syncClear(homeQuery, homeClear));
  topQuery.addEventListener('input', () => syncClear(topQuery, topClear));
  homeClear.addEventListener('click', () => { homeQuery.value = ''; syncClear(homeQuery, homeClear); homeQuery.focus(); });
  topClear.addEventListener('click', () => { topQuery.value = ''; syncClear(topQuery, topClear); topQuery.focus(); });
  brandSmall.addEventListener('click', (e) => { e.preventDefault(); doSearch(''); });

  document.querySelectorAll('.suggestion').forEach(btn => {
    btn.addEventListener('click', () => doSearch(btn.dataset.q || btn.textContent));
  });

  loadIndex().then(() => {
    updateStats();
    setMode('home');
    syncClear(homeQuery, homeClear);
  });
})();
