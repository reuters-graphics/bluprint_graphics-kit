# Routing conventions

## Routes directory

This project uses `pages/` as its SvelteKit routes directory instead of SvelteKit's default `src/routes/`. This is configured in `svelte.config.js`. Everything else follows standard SvelteKit filesystem routing.

## Default structure

```
pages/
  +page.svelte              # Project homepage (reuters.com dotcom page)
  +layout.ts                # Shared layout
  embed-previewer/
    +page.svelte            # Dev-only page for previewing embeds in an iframe
  embeds/
    en/
      page/
        +page.svelte        # Embeddable version of the homepage for media clients
```

## Adding dotcom pages

New pages for reuters.com go at least one directory below the homepage:

```
pages/
  another-page/
    +page.svelte
```

Each additional page **must** include unique SEO metadata via the `SEO` component from `@reuters-graphics/graphics-components`, and ideally its own ArchieML content doc in `locales/`.

## Adding embeds

Embeddable graphics go in `pages/embeds/` and must follow a strict two-level structure: `pages/embeds/<language-code>/<slug>/+page.svelte`.

```
pages/
  embeds/
    en/
      map/
        +page.svelte        # Embeddable graphic at /embeds/en/map/
```

### Making a new embed

**Create new embed pages with the embed mod, not by hand.** It applies the kit's embed template, the data loader that reads the embeds doc, the slug rules and a placeholder preview image. Always pass every option so it runs without interactive prompts:

```sh
# Any custom component (Svelte component, Datawrapper chart, etc.)
pnpm mods:embed --kind blank --locale en --slug <slug>

# An ai2svelte graphic in src/lib/ai2svelte/<name>.svelte
pnpm mods:embed --kind ai2svelte --locale en --component <name>
```

- Slugs are lowercase letters, numbers and hyphens (e.g. `settler-map`). `en/page` is reserved for the embeddable homepage. Ask the user for a slug if they haven't given one.
- Add `--dry-run` to preview the files without writing them.
- If the command fails, read its error. It explains what's wrong and gives an example of the correct command.

After a **blank** embed is created:

1. In `pages/embeds/<locale>/<slug>/+page.svelte`, import the user's component and render it **inside the existing `GraphicBlock`**, replacing the `.embed-placeholder` div. Keep the `GraphicBlock` and its props: they come from the embed's entry in `locales/en/embeds.json`.
2. Give the user the entry to add to the `[embeds]` list in their embeds rngs.io doc, with the same `locale` and `slug`:

   ```
   [embeds]
   locale: en
   slug: <slug>
   title: ...
   description: ...
   notes: ...
   altText: ...
   width: normal
   []
   ```

   `width` and `textWidth` are optional and default to `normal`.

3. Tell the user that `src/statics/images/embeds/<locale>/<slug>.jpg` is a placeholder copy of the generic `reuters-graphics.jpg` and must be replaced with a real image of the graphic before publishing. Don't delete it: the build fails without a preview image.

### Embed metadata

Embed pages **must** include the `EmbedMetadata` component from `@reuters-graphics/graphics-components` — use it _instead of_ the `SEO` component, which is meant for full, standalone pages. `EmbedMetadata` renders the metadata an embed needs (a canonical link, an `og:image` and a `noindex, nofollow, noarchive` robots tag to prevent search indexing) and mounts the `PymChild` component for you to enable iframe resizing by the parent page — so you don't add `PymChild` or the robots tag separately.

```svelte
<script lang="ts">
  import { EmbedMetadata } from '@reuters-graphics/graphics-components';
  import { page } from '$app/state';
  import { asset } from '$app/paths';
</script>

<EmbedMetadata
  baseUrl={__BASE_URL__}
  pageUrl={page.url}
  previewImgPath={asset('/images/my-embed-preview.jpg')}
  polling={500}
/>
```

## Media assets for clients

Static files for media clients (JPG, EPS) go in `media-assets/` using the **same language-code/slug structure** as embeds:

```
media-assets/
  en/
    map/
      map-preview.jpg
      map.eps
```

When a `media-assets/en/map/` directory shares a language/slug with a `pages/embeds/en/map/` page, the publisher bundles them together into a single archive on the Sphinx graphics server.
