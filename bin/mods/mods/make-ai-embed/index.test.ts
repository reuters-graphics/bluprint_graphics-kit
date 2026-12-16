import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { TestWorkingDirectory } from '$test/utils/twd';
import { createTestContext } from '$test/utils/modContext';
import fs from 'fs';
import path from 'path';
import { makeAiEmbed, slugError } from '.';
import { execSync } from 'child_process';

process.env.TESTING = 'true';

const twd = new TestWorkingDirectory();

describe('Mods: make-ai-embed', () => {
  beforeAll(async () => {
    await twd.setup();
  });

  afterAll(async () => {
    await twd.cleanup();
  });

  it('should make embed source page', async () => {
    const aiComponent = path.join(twd.TWD, 'src/lib/ai2svelte/map.svelte');
    fs.copyFileSync(
      path.join(twd.TWD, 'src/lib/ai2svelte/ai-chart.svelte'),
      aiComponent
    );

    await makeAiEmbed(createTestContext(twd.TWD), {
      component: aiComponent,
      locale: 'en',
    });

    expect(
      fs.existsSync(path.join(twd.TWD, 'pages/embeds/en/map/+page.svelte'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(twd.TWD, 'pages/embeds/en/map/+page.server.ts'))
    ).toBe(true);
    const pageContent = fs.readFileSync(
      path.join(twd.TWD, 'pages/embeds/en/map/+page.svelte'),
      'utf-8'
    );
    expect(pageContent).toMatch(
      `import Graphic from '$lib/ai2svelte/map.svelte';`
    );
  });

  it('should make a blank embed page from prompts', async () => {
    // Answers: embed kind, language, slug
    await makeAiEmbed(
      createTestContext(twd.TWD, ['blank', 'en', 'embed-name'])
    );

    const embedDir = path.join(twd.TWD, 'pages/embeds/en/embed-name');
    expect(fs.existsSync(path.join(embedDir, '+page.server.ts'))).toBe(true);
    const pageContent = fs.readFileSync(
      path.join(embedDir, '+page.svelte'),
      'utf-8'
    );
    expect(pageContent).toMatch('locale: en and slug: embed-name');
    expect(pageContent).toMatch('**Embed description**');
    expect(pageContent).not.toMatch('[locale]');
    expect(pageContent).not.toMatch('[slug]');

    const imagesDir = path.join(twd.TWD, 'src/statics/images');
    expect(
      fs.readFileSync(path.join(imagesDir, 'embeds/en/embed-name.jpg'))
    ).toEqual(fs.readFileSync(path.join(imagesDir, 'reuters-graphics.jpg')));
  });

  it('should refuse unusable slugs', () => {
    expect(slugError(twd.TWD, 'en', '')).toBeTruthy();
    expect(slugError(twd.TWD, 'en', 'Embed Name')).toBeTruthy();
    expect(slugError(twd.TWD, 'en', 'page')).toBeTruthy();
    expect(slugError(twd.TWD, 'en', 'embed-name')).toBeTruthy();
    expect(slugError(twd.TWD, 'fr', 'embed-name')).toBeUndefined();
  });

  it('should run from flags without prompting', async () => {
    // No queued answers: any prompt throws.
    const ctx = () => createTestContext(twd.TWD);

    await expect(
      makeAiEmbed(ctx(), { kind: 'blank', locale: 'fr' })
    ).rejects.toThrow('Missing --slug');
    await expect(
      makeAiEmbed(ctx(), { kind: 'blank', locale: 'xx', slug: 'chart' })
    ).rejects.toThrow('Unknown --locale');
    await expect(
      makeAiEmbed(ctx(), { kind: 'blank', locale: 'en', slug: 'page' })
    ).rejects.toThrow('reserved');
    expect(fs.existsSync(path.join(twd.TWD, 'pages/embeds/fr'))).toBe(false);
    expect(fs.existsSync(path.join(twd.TWD, 'pages/embeds/xx'))).toBe(false);

    await makeAiEmbed(ctx(), {
      kind: 'ai2svelte',
      locale: 'fr',
      component: 'map',
    });
    expect(
      fs.existsSync(path.join(twd.TWD, 'pages/embeds/fr/map/+page.svelte'))
    ).toBe(true);
  });

  it('should build the app without error', async () => {
    try {
      execSync('vite build');
    } catch {
      expect(false).toBe(true);
    }
    expect(true).toBe(true);

    expect(
      fs.existsSync(path.join(twd.TWD, 'dist/embeds/en/map/index.html'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(twd.TWD, 'dist/embeds/en/embed-name/index.html'))
    ).toBe(true);
    expect(
      fs.existsSync(path.join(twd.TWD, 'dist/embeds/en/page/index.html'))
    ).toBe(true);
    expect(fs.existsSync(path.join(twd.TWD, 'dist/index.html'))).toBe(true);
  }, 120_000);
});
