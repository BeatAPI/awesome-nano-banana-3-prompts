import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const config = JSON.parse(await readFile(new URL('data/config.json', root), 'utf8'));
const cases = JSON.parse(await readFile(new URL('data/cases.json', root), 'utf8'));
const promptsDir = new URL('prompts/', root);

const forbiddenPattern =
  new RegExp(Buffer.from('ZmFsXC5haXxvcGVucm91dGVyfHJlcGxpY2F0ZXxraWVcLmFpfHdhdmVzcGVlZHxhaW1sYXBpfHBpYXBpfG11YXBpfHlvdW1pbmR8cHJvbXB0YmFzZXxjaXZpdGFpfGZyZWViZWF0Zml0fGV2YWxjYXNlc3xyZWRkaXRcLmNvbQ==', 'base64').toString('utf8'), 'i');

const enHeroGalleryUrl =
  'https://beatapi.io/nano-banana-3-prompts?utm_source=github&utm_medium=referral&utm_campaign=awesome-nano-banana-3-prompts';
const zhHeroGalleryUrl =
  'https://beatapi.io/zh/nano-banana-3-prompts?utm_source=github&utm_medium=referral&utm_campaign=awesome-nano-banana-3-prompts';
const enCardGalleryUrl =
  'https://beatapi.io/nano-banana-3-prompts?utm_source=github&utm_medium=referral&utm_campaign=awesome-nano-banana-3-prompts';
const zhCardGalleryUrl =
  'https://beatapi.io/zh/nano-banana-3-prompts?utm_source=github&utm_medium=referral&utm_campaign=awesome-nano-banana-3-prompts';

const catZhByEn = new Map(config.categories.map((cat) => [cat.en, cat.zh]));

function escHtml(s = '') {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function anchorId(s) {
  return String(s).toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').replace(/ /g, '-');
}

function isOwnedBeatApiMedia(url = '') {
  return url.startsWith('https://media.beatapi.io/') || url.startsWith('https://cdn.beatapi.io/');
}

function renderVisualGrid(items, lang) {
  const isZh = lang === 'zh';
  const cardGalleryUrl = isZh ? zhCardGalleryUrl : enCardGalleryUrl;
  const webGalleryLabel = isZh ? '官网画廊' : 'Web Gallery';
  const rows = [];
  for (let i = 0; i < items.length; i += 3) {
    const chunk = items.slice(i, i + 3);
    const tds = chunk.map((item) => {
      const title = isZh ? (item.titleZh || item.title) : item.title;
      const preview = item.mediaUrl || item.localPreview;
      const ownedVideo = isOwnedBeatApiMedia(item.videoUrl || '') ? item.videoUrl : '';
      const clickTarget = `./prompts/${item.slug}.md`;
      const imgTag = preview
        ? `<a href="${escHtml(clickTarget)}"><img src="${escHtml(preview)}" alt="${escHtml(title)}" width="100%"></a><br>\n`
        : '';
      const creditText = `<a href="${escHtml(item.sourceUrl)}">${escHtml(item.author)}</a>`;
      const promptLink = `<a href="./prompts/${item.slug}.md">${item.prompt ? (isZh ? '完整提示词' : 'Full prompt') : (isZh ? '案例记录' : 'Case notes')}</a>`;
      const videoLink = ownedVideo
        ? ` · <a href="${escHtml(ownedVideo)}">${isZh ? '播放视频' : 'Video'}</a>`
        : '';
      const rawTag = (item.tags && item.tags[0]) || item.category || '';
      const tag1 = isZh ? (catZhByEn.get(rawTag) || rawTag) : rawTag;
      const subParts = [tag1 ? escHtml(tag1) : '', `<a href="${cardGalleryUrl}">${webGalleryLabel}</a>`].filter(Boolean);
      const metaLine = `<sub>${subParts.join(' · ')}</sub>`;
      return `<td width="33%" valign="top">\n${imgTag}<a href="./prompts/${item.slug}.md"><strong>${escHtml(title)}</strong></a><br>\n${creditText} · ${promptLink}${videoLink}<br>\n${metaLine}\n</td>`;
    });
    while (tds.length < 3) tds.push('<td width="33%" valign="top"></td>');
    rows.push(`<tr>\n${tds.join('\n')}\n</tr>`);
  }
  return `<table>\n${rows.join('\n')}\n</table>`;
}

function buildPromptFile(item) {
  const ownedVideo = isOwnedBeatApiMedia(item.videoUrl || '') ? item.videoUrl : '';
  const relPreview = item.mediaUrl || (item.localPreview ? `../${item.localPreview.replace(/^\.\//, '')}` : '');
  const lines = [`# ${item.title}`, ''];
  if (item.titleZh && item.titleZh !== item.title) {
    lines.push(`> ${item.titleZh}`, '');
  }
  if (relPreview) {
    if (ownedVideo) {
      lines.push(`<a href="${ownedVideo}"><img src="${relPreview}" alt="${escHtml(item.title)}" width="720" /></a>`, '');
    } else {
      lines.push(`<img src="${relPreview}" alt="${escHtml(item.title)}" width="720" />`, '');
    }
  }
  lines.push('## Metadata', '');
  lines.push(`- **Collection:** ${config.name}`);
  lines.push(`- **Category:** ${item.category}`);
  lines.push(`- **Source:** [${item.author}](${item.sourceUrl})`);
  if (item.publishedAt) lines.push(`- **Published:** ${item.publishedAt}`);
  if (item.promptEvidenceUrl && item.promptEvidenceUrl !== item.sourceUrl) lines.push(`- **Prompt source:** [Original publication](${item.promptEvidenceUrl})`);
  if (item.articleUrl) lines.push(`- **Article:** [Original article](${item.articleUrl})`);
  if (item.duration) lines.push(`- **Duration:** ${item.duration}`);
  if (item.aspectRatio) lines.push(`- **Aspect Ratio:** ${item.aspectRatio}`);
  if (item.tags?.length) lines.push(`- **Tags:** ${item.tags.join(', ')}`);

  for (const media of [...(item.references || []), ...(item.additionalOutputs || [])]) {
    lines.push('', `![${media.alt}](${media.url})`, '');
  }
  if (ownedVideo) lines.push(`- **BeatAPI Video:** [Watch WebM](${ownedVideo})`);
  if (item.summary) lines.push('', '## Notes', '', item.summary);
  lines.push('', '## Prompt', '');
  if (item.prompt) lines.push('~~~~text', item.prompt, '~~~~', '');
  else lines.push('The source does not disclose a generation prompt.', '');
  if (item.promptTranslations) {
    for (const [locale, heading] of [['en', 'English translation'], ['ja', '日本語訳']]) {
      lines.push(`## ${heading}`, '', '~~~~text', item.promptTranslations[locale], '~~~~', '');
    }
  }
  lines.push(
    '---',
    '',
    `Curated & self-hosted by [BeatAPI](${config.primaryCtaUrl}) · [Live Prompt Gallery](${config.galleryUrlEn || 'https://beatapi.io/nano-banana-3-prompts'}) · [Back to gallery](../README.md)`,
    '',
  );
  return lines.join('\n');
}

function buildReadme(lang) {
  const isZh = lang === 'zh';
  const c = isZh ? config.zh : config.en;
  const heroUrl = isZh ? zhHeroGalleryUrl : enHeroGalleryUrl;
  const altLink = isZh ? '[English](./README.md) · **简体中文**' : '**English** · [简体中文](./README.zh-CN.md)';

  const catOrder = config.categories.map((x) => x.id);
  const byCat = new Map(catOrder.map((id) => [id, []]));
  for (const item of cases.filter(item => item.prompt)) {
    const cid = byCat.has(item.categoryId) ? item.categoryId : catOrder[0];
    byCat.get(cid).push(item);
  }

  const categoryAnchorItems = config.categories
    .filter((cat) => (byCat.get(cat.id) || []).length > 0)
    .map((cat) => {
      const label = isZh ? cat.zh : cat.en;
      return `[${label}](#${anchorId(label)}) (${byCat.get(cat.id).length})`;
    });

  const showcases = cases.filter(item => !item.prompt);
  const showcaseHeading = isZh ? '只公开图片的案例' : 'Image studies without a published prompt';
  if (showcases.length) {
    categoryAnchorItems.push(`[${showcaseHeading}](#${anchorId(showcaseHeading)}) (${showcases.length})`);
  }
  categoryAnchorItems.push(
    `[${isZh ? `全部 ${cases.length} 条索引表` : `All ${cases.length} table`}](./prompts/README.md)`,
  );

  const sections = [
    '<!-- Generated by scripts/build.mjs. Edit data/cases.json or data/config.json and run `node scripts/build.mjs`. -->',
    '',
    `<p align="center"><a href="${heroUrl}"><img src="./assets/readme-hero.webp" alt="${escHtml(c.title)}" width="100%" /></a></p>`,
    '',
    `# ${c.title}`,
    '',
    altLink,
    '',
    c.tagline,
    '',
    `**${cases.length} ${isZh ? '条自托管精选案例' : 'self-hosted visual cases'}** · ` + c.ctaLinks.map((l) => `**[${l.label}](${l.url})**`).join(' · '),
    '',
    `**${isZh ? '分类直达：' : 'Browse:'}** ${categoryAnchorItems.join(' · ')}`,
    '',
  ];

  for (const cat of config.categories) {
    const list = byCat.get(cat.id) || [];
    if (!list.length) continue;
    const label = isZh ? cat.zh : cat.en;
    sections.push(`## ${label}`, '', renderVisualGrid(list, lang), '');
  }

  if (showcases.length) sections.push(`## ${showcaseHeading}`, '', renderVisualGrid(showcases, lang), '');

  sections.push(
    `> **${c.statusBadge}**`,
    `> ${c.statusNote}`,
    '',
  );

  if (c.trackerTable?.rows?.length) {
    sections.push(`## ${c.trackerTable.heading}`, '');
    sections.push(`| ${c.trackerTable.headers.join(' | ')} |`);
    sections.push(`| ${c.trackerTable.headers.map(() => '---').join(' | ')} |`);
    for (const row of c.trackerTable.rows) {
      sections.push(`| ${row.join(' | ')} |`);
    }
    sections.push('');
  }

  if (c.extraSection) {
    sections.push(`## ${c.extraSection.heading}`, '', c.extraSection.body, '');
  }

  sections.push(
    `## ${isZh ? '如何使用提示词' : 'How to use these prompts'}`,
    '',
    ...c.howToUse.map((step, i) => `${i + 1}. ${step}`),
    '',
    `## ${isZh ? '更多 BeatAPI 提示词与编程画廊' : 'More BeatAPI Prompt & Coding Galleries'}`,
    '',
    '- [Awesome Seedance 2.6 Prompts](https://github.com/BeatAPI/awesome-seedance-2-6-prompts) — Seedance 2.6 & 2.6 Flash showcases + live Seedance 2.5 & HappyWan baselines',
    '- [Awesome Opus 5.6 Videos](https://github.com/BeatAPI/awesome-opus-5-6-videos) — 201 Claude Opus 5.6 showcases, including WebGPU, Three.js and SVG demos (LIVE · 65% off)',
    isZh
      ? '- [Awesome Midjourney V9 Prompts](https://github.com/BeatAPI/awesome-midjourney-v9-prompts) — Midjourney V9 API（LIVE on BeatAPI：`$0.085` / 4 张图 standard & HD · `$0.10` / 4K 1 张图 ~6K · 无需 Discord · 按量计费 · 失败任务 100% 自动退款）· [API 入口](https://beatapi.io/midjourney-api) · [网页画廊](https://beatapi.io/midjourney-v9-prompts)'
      : '- [Awesome Midjourney V9 Prompts](https://github.com/BeatAPI/awesome-midjourney-v9-prompts) — Midjourney V9 API (LIVE on BeatAPI: `$0.085` / 4 images standard & HD · `$0.10` / 4K 1 image ~6K · No Discord required · Pay-as-you-go · 100% failed-task refund) · [API Page](https://beatapi.io/midjourney-api) · [Web Gallery](https://beatapi.io/midjourney-v9-prompts)',
    '- [Awesome Gemini 4 Krypton Videos](https://github.com/BeatAPI/awesome-gemini-4-krypton-videos) — 54+ self-hosted Gemini 4 Neon / Argon creative coding demos → Krypton',
    '- [Awesome AI Games (277+ Playable Multi-Model Games)](https://github.com/BeatAPI/awesome-ai-games) — 135 directly playable browser games + 100% free prompts across Fable 5.2, Astra 6.2, Gemini 4 & Opus 5.5',
    '- [Awesome 3D Prompts (Evergreen)](https://github.com/BeatAPI/awesome-3d-prompts) — 300+ self-hosted 3D prompts for Blender, Three.js & WebGL',
    '- [Awesome MiniMax H3 Prompts](https://github.com/BeatAPI/awesome-minimax-h3-prompts) — 550+ MiniMax H3 video generation prompts',
    '',
    ...(isZh
      ? []
      : [
          '## Also Available On',
          '',
          '[![Try on RapidAPI](https://img.shields.io/badge/Try%20on-RapidAPI-0055DA?style=flat-square)](https://rapidapi.com/kh844257437/api/nano-banana-3-api-ai-image-generator-editor-8k1) [![Run on Apify](https://img.shields.io/badge/Run%20on-Apify-00B388?style=flat-square)](https://apify.com/beatapi/beatapi-nano-banana-3)',
          '',
          '- **RapidAPI Hub:** [Nano Banana 3 API on RapidAPI](https://rapidapi.com/kh844257437/api/nano-banana-3-api-ai-image-generator-editor-8k1) — official BeatAPI access channel on RapidAPI Hub',
          '- **Apify Store:** [Nano Banana 3 Actor on Apify](https://apify.com/beatapi/beatapi-nano-banana-3) — official BeatAPI access channel on Apify Store',
          '',
        ]),
    `## ${isZh ? '版权与署名说明' : 'Credits & License'}`,
    '',
    c.credits,
    '',
    `## ${isZh ? '现已上线 BeatAPI：Claude Opus 5.6 与 Sonnet 5.6（立省 65%）' : 'LIVE Now on BeatAPI: Claude Opus 5.6 & Sonnet 5.6 (65% Off)'}`,
    '',
    isZh
      ? '- **官方 API 页面：** [BeatAPI Claude Opus 5.6 API](https://beatapi.io/claude-opus-5-6-api) — 已上线 `claude-opus-5-6`（`$1.40/$7.00` per 1M、缓存读 `$0.07`、1M 上下文）与 `claude-sonnet-5-6`（`$0.70/$3.50`、较官价立省 65%）'
      : '- **Official API Page:** [BeatAPI Claude Opus 5.6 API](https://beatapi.io/claude-opus-5-6-api) — LIVE `claude-opus-5-6` (`$1.40/$7.00` per 1M, Cached `$0.07`, 1M context) & `claude-sonnet-5-6` (`$0.70/$3.50`, 65% off Anthropic official)',
    isZh
      ? '- **官网交互式画廊：** [BeatAPI Claude Opus 5.6 Prompts](https://beatapi.io/claude-opus-5-6-prompts) — 可视化纯代码与 WebGPU 精选案例 · [Claude Messages API 文档](https://beatapi.io/docs/api-reference/text-api/claude-messages)'
      : '- **Interactive Web Gallery:** [BeatAPI Claude Opus 5.6 Prompts](https://beatapi.io/claude-opus-5-6-prompts) — visual pure-code & WebGPU showcases on BeatAPI · [Claude Messages API Docs](https://beatapi.io/docs/api-reference/text-api/claude-messages)',
    isZh
      ? '- **开源视频与代码画廊：** [BeatAPI/awesome-opus-5-6-videos](https://github.com/BeatAPI/awesome-opus-5-6-videos) — 201 条 Claude Opus 5.6 精选案例，含 WebGPU、Three.js 与 SVG 演示'
      : '- **Open-Source Video & Code Repo:** [BeatAPI/awesome-opus-5-6-videos](https://github.com/BeatAPI/awesome-opus-5-6-videos) — 201 Claude Opus 5.6 showcases, including WebGPU, Three.js and SVG demos',
    isZh
      ? '- **API 起步包、MCP 与 n8n：** [BeatAPI/claude-opus-5-6-api](https://github.com/BeatAPI/claude-opus-5-6-api) · [BeatAPI/claude-opus-5-6-mcp](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [BeatAPI/n8n-nodes-claude-opus-5-6](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6)'
      : '- **API Starter Kit, MCP & n8n:** [BeatAPI/claude-opus-5-6-api](https://github.com/BeatAPI/claude-opus-5-6-api) · [BeatAPI/claude-opus-5-6-mcp](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [BeatAPI/n8n-nodes-claude-opus-5-6](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6)',
    '',
    `## ${isZh ? '现已上线 BeatAPI：Muse Video 2（$0.01/秒）与 Muse Image 2（$0.008/张）' : 'Live Now on BeatAPI: Muse Video 2 ($0.01/s) & Muse Image 2 ($0.008/img)'}`,
    '',
    isZh
      ? '- **Muse Video 2 API（$0.01/秒 · 对比 Meta 官价省 87.5%）：** [beatapi.io/muse-video-2-api](https://beatapi.io/muse-video-2-api)（[API 文档](https://beatapi.io/docs/api-reference/video-api/muse-video-2)） — 4–30 秒 720p 原生同步音频，支持 1–10 张 `reference_images`'
      : '- **Muse Video 2 API ($0.01/s · 87.5% off Meta official):** [beatapi.io/muse-video-2-api](https://beatapi.io/muse-video-2-api) ([API Docs](https://beatapi.io/docs/api-reference/video-api/muse-video-2)) — 4–30s 720p with native synced audio & up to 10 `reference_images`',
    isZh
      ? '- **Muse Image 2 API（$0.008/张 全画幅同价）：** [beatapi.io/muse-image-2-api](https://beatapi.io/muse-image-2-api)（[API 文档](https://beatapi.io/docs/api-reference/image-api/muse-image-2)） — 高清生图与多轮 `images` 精准编辑'
      : '- **Muse Image 2 API ($0.008/img flat):** [beatapi.io/muse-image-2-api](https://beatapi.io/muse-image-2-api) ([API Docs](https://beatapi.io/docs/api-reference/image-api/muse-image-2)) — high-res generation & multi-turn editing via `images`',
    isZh
      ? '- **开源画廊与 API 起步包：** [BeatAPI/awesome-muse-video-2-prompts](https://github.com/BeatAPI/awesome-muse-video-2-prompts) · [BeatAPI/muse-video-2-api](https://github.com/BeatAPI/muse-video-2-api)'
      : '- **Prompt Gallery & Starter Kit:** [BeatAPI/awesome-muse-video-2-prompts](https://github.com/BeatAPI/awesome-muse-video-2-prompts) · [BeatAPI/muse-video-2-api](https://github.com/BeatAPI/muse-video-2-api)',
    isZh
      ? '- **ComfyUI 自定义节点：** [BeatAPI/comfyui-muse-video-2](https://github.com/BeatAPI/comfyui-muse-video-2) — Muse Image 2 -> Muse Video 2 多图参考链路'
      : '- **ComfyUI Custom Nodes:** [BeatAPI/comfyui-muse-video-2](https://github.com/BeatAPI/comfyui-muse-video-2) — Muse Image 2 -> Muse Video 2 multi-reference workflows',
    '',
    `## ${isZh ? 'BeatAPI 已上线：Seedance 2.6 与 Seedance 2.6 Flash' : 'LIVE Now on BeatAPI: Seedance 2.6 & Seedance 2.6 Flash'}`,
    '',
    isZh
      ? '- **官方 API 页面：** [BeatAPI Seedance 2.6 API](https://beatapi.io/seedance-2.6-api) — BytePlus ModelArk 官方规格已确认（Flagship：4–30s、720p/1080p/原生 4K、最多 50 路参考、新增 Video Edit & Extend；Flash：4–30s、720p/1080p、最多 20 路参考；现已上线 LIVE now（限时 8 折，较官方挂牌价省 20%）· [接口文档](https://beatapi.io/docs/api-reference/video-api/seedance-2-6)）'
      : '- **Official API Page:** [BeatAPI Seedance 2.6 API](https://beatapi.io/seedance-2.6-api) — BytePlus ModelArk specs confirmed (Flagship: 4–30s, 720p/1080p/native 4K, up to 50 refs, Video Edit & Extend; Flash: 4–30s, 720p/1080p, up to 20 refs; LIVE now (20% off launch pricing) · [API Docs](https://beatapi.io/docs/api-reference/video-api/seedance-2-6))',
    isZh
      ? '- **提示词画廊与现网基线：** [BeatAPI/awesome-seedance-2-6-prompts](https://github.com/BeatAPI/awesome-seedance-2-6-prompts) — Seedance 2.6 实测案例 + Seedance 2.5 / HappyWan 现网基线'
      : '- **Prompt Gallery & Live Baselines:** [BeatAPI/awesome-seedance-2-6-prompts](https://github.com/BeatAPI/awesome-seedance-2-6-prompts) — real Seedance 2.6 showcases + Seedance 2.5 & HappyWan live baselines',
    isZh
      ? '- **API 起步包与 PyPI CLI：** [BeatAPI/seedance-2-6-api](https://github.com/BeatAPI/seedance-2-6-api) — Day-1 探测工具（`beatapi-seedance-2-6`）与 Python / Node.js / TypeScript / cURL 示例'
      : '- **API Starter Kit & PyPI CLI:** [BeatAPI/seedance-2-6-api](https://github.com/BeatAPI/seedance-2-6-api) — Day-1 availability probe (`beatapi-seedance-2-6`) + Python / Node.js / TypeScript / cURL starters',
    isZh
      ? '- **MCP 服务器与 n8n 节点：** [BeatAPI/seedance-2-6-mcp](https://github.com/BeatAPI/seedance-2-6-mcp) · [BeatAPI/n8n-nodes-seedance-2-6](https://github.com/BeatAPI/n8n-nodes-seedance-2-6)'
      : '- **MCP Server & n8n Node:** [BeatAPI/seedance-2-6-mcp](https://github.com/BeatAPI/seedance-2-6-mcp) · [BeatAPI/n8n-nodes-seedance-2-6](https://github.com/BeatAPI/n8n-nodes-seedance-2-6)',
    '',
    `## ${isZh ? 'BeatAPI 现已上线：Midjourney V9 API' : 'LIVE Now on BeatAPI: Midjourney V9 API'}`,
    '',
    isZh
      ? '- **Midjourney V9 API（LIVE on BeatAPI）：** [beatapi.io/midjourney-api](https://beatapi.io/midjourney-api) — **`$0.085` / 4 张图（standard & HD）· `$0.10` / 4K（1 张图 ~6K）· 无需 Discord · 按量计费（Pay-as-you-go）· 失败任务 100% 自动退款**'
      : '- **Midjourney V9 API (LIVE on BeatAPI):** [beatapi.io/midjourney-api](https://beatapi.io/midjourney-api) — **`$0.085` / 4 images (standard & HD) · `$0.10` / 4K (1 image ~6K) · No Discord required · Pay-as-you-go · 100% failed-task refund**',
    isZh
      ? '- **官网可视化提示词画廊：** [beatapi.io/midjourney-v9-prompts](https://beatapi.io/midjourney-v9-prompts) — Midjourney V9 精选视觉案例与可复制提示词'
      : '- **Interactive Prompt Gallery:** [beatapi.io/midjourney-v9-prompts](https://beatapi.io/midjourney-v9-prompts) — visual Midjourney V9 showcases & copyable prompts on BeatAPI',
    isZh
      ? '- **开源提示词画廊仓库：** [BeatAPI/awesome-midjourney-v9-prompts](https://github.com/BeatAPI/awesome-midjourney-v9-prompts) — Midjourney V9 开源提示词库与 API 接入示例'
      : '- **Open-Source Prompt Repo:** [BeatAPI/awesome-midjourney-v9-prompts](https://github.com/BeatAPI/awesome-midjourney-v9-prompts) — Midjourney V9 curated prompt gallery & API integration examples',
    '',
  );

  return sections.join('\n');
}

function buildPromptsIndex() {
  const lines = [
    `# All ${cases.length} Cases — ${config.en.title}`,
    '',
    `Complete machine-readable catalog: [\`data/cases.json\`](../data/cases.json) · [Back to README](../README.md)`,
    '',
    '| # | Title | Category | Creator Credit | File |',
    '| --- | --- | --- | --- | --- |',
  ];
  cases.forEach((item, i) => {
    lines.push(`| ${i + 1} | ${item.title.replaceAll('|', '\\|')} | ${item.category} | ${item.author || 'Creator'} | [${item.prompt ? 'Prompt' : 'Case notes'}](./${item.slug}.md) |`);
  });
  lines.push('');
  return lines.join('\n');
}

const outputs = new Map(cases.map(item => [`prompts/${item.slug}.md`, buildPromptFile(item)]));

const records = cases.map(item => ({
  id: item.id,
  title: item.title,
  category: item.category,
  author: item.author,
  source_url: item.sourceUrl,
  prompt: item.prompt,
  image_url: item.mediaUrl,
  model: item.modelTag,
  published_at: item.publishedAt || '',
  prompt_source_url: item.prompt ? item.promptEvidenceUrl || item.sourceUrl : '',
  prompt_en: item.promptTranslations?.en || '',
  prompt_ja: item.promptTranslations?.ja || '',
  additional_images: (item.additionalOutputs || []).map(media => media.url),
  reference_images: (item.references || []).map(media => media.url),
  tags: item.tags,
  gallery_url: new URL(`/prompts/nano-banana-3/${item.slug}`, config.primaryCtaUrl).href,
}));
const csvCell = (value) => {
  const text = Array.isArray(value) ? JSON.stringify(value) : value;
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
};
outputs.set('prompts.csv', [Object.keys(records[0]).join(','), ...records.map(row => Object.values(row).map(csvCell).join(','))].join('\r\n') + '\r\n');
outputs.set('prompts.jsonl', records.map(record => JSON.stringify(record)).join('\n') + '\n');

outputs.set('prompts/README.md', buildPromptsIndex());
outputs.set('README.md', buildReadme('en'));
outputs.set('README.zh-CN.md', buildReadme('zh'));
if (new Set(cases.map(item => item.slug)).size !== cases.length) throw new Error('Duplicate case slug');
const categories = new Set(config.categories.map(category => category.id));
for (const item of cases) {
  if (!categories.has(item.categoryId) || !item.author || !item.sourceUrl.startsWith('https://') ||
      !item.mediaUrl.startsWith('https://cdn.beatapi.io/') || !item.mediaUrl.endsWith('.webp')) {
    throw new Error(`Incomplete provenance or preview: ${item.slug}`);
  }
  if (forbiddenPattern.test(JSON.stringify(item))) {
    throw new Error(`Forbidden competitor/Reddit domain found in case: ${item.slug}`);
  }
}
for (const [path, content] of outputs) {
  if (forbiddenPattern.test(content)) {
    throw new Error(`Forbidden competitor/Reddit domain found in output: ${path}`);
  }
  const legacyDemo = Buffer.from('bmFuby1iYW5hbmEtMy1kZW1vLTIxMDIxYjA2Y2M1OA==', 'base64').toString('utf8');
  const legacyCount = Buffer.from('NjYr', 'base64').toString('utf8');
  if (content.includes(legacyDemo) || content.includes(legacyCount)) {
    throw new Error(`Stale legacy hero asset or count badge found in output: ${path}`);
  }
}
const check = process.argv.includes('--check');
if (!check) await mkdir(promptsDir, {recursive: true});
for (const [path, content] of outputs) {
  const url = new URL(path, root);
  if (check) {
    if (await readFile(url, 'utf8') !== content) throw new Error(`Stale output: ${path}`);
  } else {
    await writeFile(url, content, 'utf8');
  }
}
console.log(`${check ? 'Verified' : 'Built'} ${cases.length} cases and ${outputs.size} catalog files`);
