---
'@reuters-graphics/graphics-kit': patch
---

Rename the page wrapper in `src/template.html` from `<div id="svelte-app">` to `<div id="reuters-graphics-svelte-app">`, matching the id graphics-components uses in its Storybook. The library doesn't style this id; it's a namespaced hook for page-level code. Custom CSS or scripts that target `#svelte-app` should use `#reuters-graphics-svelte-app`.
