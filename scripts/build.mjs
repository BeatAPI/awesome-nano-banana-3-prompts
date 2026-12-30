/**
 * [INPUT]: 读取提示词目录、媒体地址和作者署名。
 * [OUTPUT]: 生成双语 README、案例页和索引。
 * [POS]: 画廊文档构建入口。保留原始提示词与署名。
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const config = JSON.parse(await readFile(new URL('data/config.json', root), 'utf8'));
const cases = JSON.parse(await readFile(new URL('data/cases.json', root), 'utf8'));
const promptsDir = new URL('prompts/', root);

const forbiddenPattern =
  new RegExp(Buffer.from('ZmFsXC5haXxvcGVucm91dGVyfHJlcGxpY2F0ZXxraWVcLmFpfHdhdmVzcGVlZHxhaW1sYXBpfHBpYXBpfG11YXBpfHlvdW1pbmR8cHJvbXB0YmFzZXxjaXZpdGFpfGZyZWViZWF0Zml0fGV2YWxjYXNlc3xyZWRkaXRcLmNvbQ==', 'base64').toString('utf8'), 'i');

const enHeroGalleryUrl =
  'https://beatapi.io/nano-banana-3-prompts';
const zhHeroGalleryUrl =
  'https://beatapi.io/zh/nano-banana-3-prompts';
const enCardGalleryUrl =
  'https://beatapi.io/nano-banana-3-prompts';
const zhCardGalleryUrl =
  'https://beatapi.io/zh/nano-banana-3-prompts';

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
      const title = (isZh ? (item.titleZh || item.title) : item.title).replaceAll(' — ', ': ');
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
    `[Nano Banana 3 image examples and prompts](https://beatapi.io/nano-banana-3-prompts) · [Back to gallery](../README.md)`,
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
    `[${isZh ? `全部 ${cases.length} 条索引表` : `All ${cases.length} cases`}](./prompts/README.md)`,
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
    isZh ? "## 署名与许可" : "## Credits & License",
    "",
    c.credits,
    "",
    isZh ? `## 配套仓库

| 仓库 | 用途 |
| --- | --- |
| [nano-banana-3-api](https://github.com/BeatAPI/nano-banana-3-api) | Python 客户端与多语言调用示例 |
| [nano-banana-3-mcp](https://github.com/BeatAPI/nano-banana-3-mcp) | 智能体工具与任务查询 |
| [n8n-nodes-nano-banana-3](https://github.com/BeatAPI/n8n-nodes-nano-banana-3) | n8n 自动化工作流 |
| [nano-banana-3-comfyui](https://github.com/BeatAPI/nano-banana-3-comfyui) | ComfyUI 节点与工作流 |
| [awesome-nano-banana-3-prompts](https://github.com/BeatAPI/awesome-nano-banana-3-prompts) | 提示词、作品与作者署名 |` : `## Companion repositories

| Repository | Use case |
| --- | --- |
| [nano-banana-3-api](https://github.com/BeatAPI/nano-banana-3-api) | Python client and API examples |
| [nano-banana-3-mcp](https://github.com/BeatAPI/nano-banana-3-mcp) | MCP tools for AI assistants |
| [n8n-nodes-nano-banana-3](https://github.com/BeatAPI/n8n-nodes-nano-banana-3) | n8n workflow automation |
| [nano-banana-3-comfyui](https://github.com/BeatAPI/nano-banana-3-comfyui) | ComfyUI nodes and workflows |
| [awesome-nano-banana-3-prompts](https://github.com/BeatAPI/awesome-nano-banana-3-prompts) | Prompts and credited image examples |`,
    "",
  );

  return sections.join('\n');
}

function buildPromptsIndex() {
  const lines = [
    `# All ${cases.length} Cases - ${config.en.title}`,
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
