import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

const script = path.resolve('.lefthook/pre-commit/precheck-global-styles.js');

// Inside the project, so Sass finds packages in its node_modules.
const tmp = fs.mkdtempSync(path.resolve('test/.global-styles-'));
afterAll(() => fs.rmSync(tmp, { recursive: true }));

const check = (scss: string) => {
  const file = path.join(
    fs.mkdtempSync(path.join(tmp, 'case-')),
    'global.scss'
  );
  fs.writeFileSync(file, scss);
  return spawnSync('node', [script, file], { encoding: 'utf-8' });
};

describe('precheck-global-styles', () => {
  it('passes the kit template', () => {
    const result = spawnSync('node', [script, 'src/lib/styles/global.scss'], {
      encoding: 'utf-8',
    });
    expect(result.stdout).toContain('Global styles OK');
    expect(result.status).toBe(0);
  });

  it('passes scoped, page-level and class rules', () => {
    const result = check(`
      @use '@reuters-graphics/graphics-components/scss/mixins' as mixins;
      html { scroll-behavior: smooth; }
      body.dark, :root { --story-accent: red; }
      .chart-note { @include mixins.text-xs; }
      section.body-text p { color: #666; }
      @media (min-width: 600px) { #map { height: 50vh; } }
      @keyframes fade { from { opacity: 0; } }
      :where(.reuters-graphics-theme) {
        p, :is(h1, h2) { line-height: 1.6; }
      }
    `);
    expect(result.stdout).toContain('Global styles OK');
    expect(result.status).toBe(0);
  });

  it('blocks bare element selectors, including in @media', () => {
    const result = check(`
      p { line-height: 1.6; }
      body p { color: red; }
      p:not(.note) { color: red; }
      * { box-sizing: content-box; }
      @media (min-width: 600px) { h2 { font-size: 2rem; } }
    `);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/global\.scss: p\n/);
    expect(result.stdout).toMatch(/global\.scss: body p\n/);
    expect(result.stdout).toMatch(/global\.scss: h2\n/);
    expect(result.stdout).toMatch(/global\.scss: p:not\(\.note\)\n/);
    expect(result.stdout).toMatch(/global\.scss: \*\n/);
  });
});
