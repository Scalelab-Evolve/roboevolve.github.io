const page = document.body.dataset.page;
const language = new URLSearchParams(location.search).get('lang');
const zh = language ? language === 'zh' : navigator.language.startsWith('zh');
const lang = zh ? 'zh' : 'en';
const label = (en, cn) => zh ? cn : en;
const localLink = file => file + '?lang=' + lang;

document.documentElement.lang = label('en', 'zh-CN');
document.querySelector('header').innerHTML = `
  <div class="shell nav">
    <a class="brand" href="${localLink('index.html')}" aria-label="RoboEvolve">
      <img src="mark.svg" alt="" width="30" height="30"><span>RoboEvolve</span>
    </a>
    <nav aria-label="${label('Navigation', '导航')}">
      <a id="demos" href="${localLink('index.html')}">Demos</a>
      <a id="leaderboard" href="${localLink('leaderboard.html')}">Leaderboard</a>
    </nav>
    <div class="links">
      <a class="locale" href="?lang=${label('zh','en')}" lang="${label('zh','en')}">${label('中文','EN')}</a>
      <a class="docs" href="https://scalelab-evolve.github.io/docs/${lang}/docs/roboevolve/"
         target="_blank" rel="noreferrer">${label('Docs','文档')} <span>↗</span></a>
    </div>
  </div>`;
document.getElementById(page).setAttribute('aria-current', 'page');
if (zh) {
  for (const node of document.querySelectorAll('[data-zh]')) node.textContent = node.dataset.zh;
}
