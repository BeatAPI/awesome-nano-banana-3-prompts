# Contributing to awesome-nano-banana-3-prompts

Thank you for helping build the most reliable, source-backed prompt and demo library for **Nano Banana 3 / Pro 2**!

## What we accept

1. Submit a clear image and the source post or official example. Credit the creator and record the publication date when available.
2. Preserve the reported model attribution in the catalog. Place new creator-reported field tests ahead of the earlier Nano Banana examples.
3. Copy only the disclosed generation prompt. Leave its field empty when the creator only describes the result.

## How to submit

- **Fastest:** Open a structured issue via the [submission form](https://github.com/BeatAPI/awesome-nano-banana-3-prompts/issues/new?template=prompt.yml).
- **Pull Request:**
  1. Add your entry to `data/cases.json`.
  2. Run `node scripts/build.mjs` to regenerate `README.md`, `README.zh-CN.md`, and `prompts/`.
  3. Open a PR with a link to the primary source.
