import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import dedent from 'dedent';
import * as sass from 'sass';

// Pass a file to check it directly (used by the test); otherwise check every
// stylesheet in src/lib/styles when any .scss file is staged.
const STYLES_DIR = 'src/lib/styles';
let files = process.argv.slice(2);

if (!files.length) {
  const stagedFiles = execSync('git diff --cached --name-only', {
    encoding: 'utf-8',
  }).split('\n');
  if (!stagedFiles.some((f) => f.endsWith('.scss'))) process.exit(0);
  if (!fs.existsSync(STYLES_DIR)) process.exit(0);
  console.log(`🎨 Checking global styles stay inside Theme ...\n`);
  // Partials are checked through the stylesheets that use them.
  files = fs
    .readdirSync(STYLES_DIR, { recursive: true })
    .filter((f) => f.endsWith('.scss') && !path.basename(f).startsWith('_'))
    .map((f) => path.join(STYLES_DIR, f));
}

const NESTING_AT_RULE = /^@(media|supports|container|layer)\b/;

/** Splits a selector list on commas that aren't inside brackets. */
const splitList = (list) => {
  const parts = [''];
  let depth = 0;
  for (const char of list) {
    if ('(['.includes(char)) depth++;
    if (')]'.includes(char)) depth--;
    if (char === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim());
};

/** Selectors of rules at the top level, or nested only in @media and similar. */
const topLevelSelectors = (css) => {
  const selectors = [];
  const stack = [];
  let buffer = '';
  for (const char of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (char === '{') {
      const prelude = buffer.trim();
      const atTopLevel = stack.every((parent) => NESTING_AT_RULE.test(parent));
      if (atTopLevel && !prelude.startsWith('@')) {
        selectors.push(...splitList(prelude));
      }
      stack.push(prelude);
      buffer = '';
    } else if (char === '}' || char === ';') {
      if (char === '}') stack.pop();
      buffer = '';
    } else {
      buffer += char;
    }
  }
  return selectors;
};

const isScoped = (selector) => {
  if (selector.startsWith(':where(.reuters-graphics-theme)')) return true;
  const [first] = selector.split(/[\s>+~]+/);
  // html, body and :root are fine on their own, but not as an ancestor.
  if (/^(html|body|:root)\b/.test(first)) return first === selector;
  // Otherwise the first part must name your own class, id or attribute.
  return /[.#[]/.test(first.replace(/\(.*?\)/g, ''));
};

/** Compiles a stylesheet, or returns null if it can't be compiled here. */
const compile = (file) => {
  try {
    // Sass resolves `pkg:` imports through package exports, as Vite does.
    // ponytail: only the checked file's imports are rewritten, so a partial that
    // imports a package fails to compile and skips the check. Use a custom
    // importer if projects start splitting global styles into partials.
    const source = fs
      .readFileSync(file, 'utf-8')
      .replace(/(@(?:use|forward|import)\s+['"])@/g, '$1pkg:@');
    return sass.compileString(source, {
      url: pathToFileURL(path.resolve(file)),
      importers: [new sass.NodePackageImporter(process.cwd())],
      quietDeps: true,
      silenceDeprecations: ['import'],
    }).css;
  } catch (error) {
    console.log(`⚠️ Couldn't compile ${file} to check it, skipping.`);
    console.log(`   ${error.message.split('\n')[0]}\n`);
    return null;
  }
};

const unscoped = files.flatMap((file) => {
  const css = compile(file);
  if (!css) return [];
  return topLevelSelectors(css)
    .filter((s) => !isScoped(s))
    .map((s) => `${file}: ${s}`);
});

if (unscoped.length) {
  console.log(dedent`
  💀 GIT COMMIT BLOCKED

  These global style selectors aren't scoped to Theme, so on reuters.com they'd also restyle the site's header, footer and ads:
  `);
  console.log(`\n${unscoped.map((s) => `  - ${s}`).join('\n')}\n`);
  console.log(dedent`
  Move them inside the :where(.reuters-graphics-theme) block:

    :where(.reuters-graphics-theme) {
      p {
        line-height: 1.6;
      }
    }

  Rules for html, body and :root can stay outside it, and so can selectors that start with your own class or id, like .chart-note p.
  `);
  process.exit(1);
} else {
  console.log(`✅ Global styles OK!`);
}
