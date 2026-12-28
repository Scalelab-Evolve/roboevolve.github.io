const page = document.body.dataset.page;
const zh = new URLSearchParams(location.search).get('lang') === 'zh';
const lang = zh ? 'zh' : 'en';
const label = (en, cn) => zh ? cn : en;
const localLink = file => file + '?lang=' + lang;

const docs = `https://scalelab-evolve.github.io/docs/${lang}/docs/roboevolve/`;

const home = page === 'overview' ? '' : localLink('index.html');
document.documentElement.lang = label('en', 'zh-CN');
document.querySelector('header').innerHTML = `
  <div class="shell nav">
    <a class="brand" href="${localLink('index.html')}">
      <img src="mark.svg" alt="" width="30" height="30"><span>RoboEvolve <small>v0.2.0 Preview</small></span>
    </a>
    <button id="menu" type="button" aria-label="${label('Menu','导航菜单')}" aria-controls="main-nav" aria-expanded="false">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 8h20M2 16h20"/></svg>
    </button>
    <nav id="main-nav" aria-label="${label('Navigation', '导航')}">
      <a id="overview" class="jump" href="${home}#highlights">${label('Overview','任务概览')}</a>
      <a class="jump" href="${home}#platform">${label('Architecture','架构')}</a>
      <a class="jump" href="${home}#engines">${label('Engines','引擎')}</a>
      <a class="jump" href="${home}#cameras">${label('Rendering','渲染对比')}</a>
      <a class="jump" href="${home}#scenes">${label('Assets','场景资产')}</a>
      <a class="jump" href="${home}#tasks">${label('Tasks','任务集')}</a>
      <a class="jump" href="${home}#performance">${label('Performance','性能')}</a>
      <a class="jump" href="${home}#coming-soon">${label('Roadmap','未来计划')}</a>
      <a id="leaderboard" href="${localLink('leaderboard.html')}">${label('Leaderboard','排行榜')}</a>
    </nav>
    <div class="links">
      <a class="locale" href="?lang=${label('zh','en')}" lang="${label('zh','en')}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/></svg>${label('中文','EN')}</a>
      <a class="docs" href="${docs}"
         target="_blank" rel="noreferrer">${label('Docs','文档')} <span>↗</span></a>
      <a class="github" href="https://github.com/Scalelab-Evolve/RoboEvolve" target="_blank" rel="noreferrer" aria-label="${label('RoboEvolve on GitHub', 'RoboEvolve GitHub 仓库')}">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
      </a>
    </div>
  </div>`;
document.querySelector('footer').innerHTML = `
  <span class="signature"><img src="mark.svg" alt="" width="22" height="22">RoboEvolve</span>
  <div class="resources">
    <a href="${docs}" target="_blank" rel="noreferrer">${label('Documentation', '使用文档')} ↗</a>
    <a href="https://github.com/Scalelab-Evolve" target="_blank" rel="noreferrer">GitHub · Scalelab-Evolve ↗</a>
  </div>
  <a href="#top">${label('Back to top', '回到顶部')} ↑</a>`;
const menu = document.getElementById('menu');
menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menu.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    menu.focus();
  }
});
const currentPage = document.getElementById(page);
currentPage.setAttribute('aria-current', 'page');
if (page === 'overview') {
  const sections = Array.from(document.querySelectorAll('.jump'), link => ({
    link, target: document.querySelector(link.hash),
  }));
  let active = currentPage;
  function highlightSection() {
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
    const section = atBottom ? sections.at(-1) : sections.findLast(({ target }) => target.getBoundingClientRect().top < 130);
    const next = section?.link ?? currentPage;
    if (next === active) return;
    active.removeAttribute('aria-current');
    next.setAttribute('aria-current', next === currentPage ? 'page' : 'location');
    active = next;
  }
  window.addEventListener('scroll', highlightSection, { passive: true });
  highlightSection();
}
const locale = document.querySelector('.locale');
function updateLocaleLink() {
  locale.hash = location.hash;
}
window.addEventListener('hashchange', updateLocaleLink);
updateLocaleLink();
if (zh) {
  for (const node of document.querySelectorAll('[data-zh]')) node.textContent = node.dataset.zh;
  for (const link of document.querySelectorAll('[data-zh-href]')) link.href = link.dataset.zhHref;
  for (const image of document.querySelectorAll('[data-zh-alt]')) image.alt = image.dataset.zhAlt;
}
