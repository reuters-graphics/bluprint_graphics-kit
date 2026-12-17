---
'@reuters-graphics/graphics-kit': minor
---

Global styles now go inside a `:where(.reuters-graphics-theme)` block in `global.scss`, so on reuters.com they can't restyle the site's header, footer and ads. A pre-commit check blocks commits with selectors outside the block, except rules for `html`, `body` and `:root` and selectors that start with your own class or id. The styling docs and Claude context are updated to match.

Needs the `reuters-graphics-theme` class from [graphics-components#546](https://github.com/reuters-graphics/graphics-components/pull/546).
