# An alternative Mind Map visualization - inspired by Microscopes

![The Mind-o-scope User Interface](mind-o-scope-v0.7.png "The Mind-o-scope User Interface")

This is a Web-App that converts a Mind Map Freemind-file into a zoomable Venn-diagram visualization with features like search, a better zooming experience and much more.

**It runs entirely in your browser.** Mind Maps are parsed, stored and read back on your own machine — there is no server, no upload, and no PHP. Open the page, drop a `.mm` file on it, and it works; works offline, too, once the page is loaded.

## Interaction

Simply select the node in which you want to zoom in. Alternatively you can also select the parent node in the path heading or a node in the hierarchy tree list.

## Where your Mind Maps live

Dropping a `.mm` file parses it in the browser and stores it in **IndexedDB**, keyed by a hash of the file contents. Browsers that block IndexedDB fall back to `localStorage`.

A few things follow from that:

- The link in the sidebar (`…/#a3b0b845`) reopens the Mind Map **in this browser only**. It is a bookmark, not a share link.
- To give a Mind Map to someone else, use **Download** — it hands back the original `.mm` file byte for byte, whatever encoding it used.
- Dropping the same file again reuses the same entry and the same link, because the id comes from the contents.
- **Delete** is final. The copy in your browser is the only one, so the button asks for a second click.
- Clearing site data for this page removes every stored Mind Map.
- View settings (hidden labels, zoom duration, …) are kept in `localStorage` instead of in the URL.

## Running it

Any static file server will do — there is no backend.

```sh
npm install
npm run dev      # builds, watches and serves on http://localhost:8080
```

To produce the deployable files:

```sh
npm run build    # writes assets/dist/{base.css,app.js,app.css}
```

Then serve `index.html` together with `assets/dist`, `assets/fonts` and `assets/img`. That is exactly what the Pages workflow publishes.

> Opening `index.html` straight off the filesystem (`file://`) is not supported — browsers restrict storage and module loading on that scheme. Use the dev server or any static host.

## The implementation

It's mainly based on the awesome [d3.js](https://d3js.org) framework (v7, as individual `d3-*` modules). This helps me a lot to visualize the Mind Map. The introductions is made with [intro.js](https://introjs.com).

Freemind XML is parsed with `DOMParser`, files are read with the File API, Mind Map ids come from `crypto.subtle` (with a plain string hash where no secure context is available), and the downloads are built from a `Blob`. The drag-and-drop area and the tooltip are plain DOM — dropzone.js and d3-tip are no longer needed.

The build is deliberately small: [esbuild](https://esbuild.github.io) for the bundle and [Dart Sass](https://sass-lang.com) for the stylesheet. Two dev dependencies, no plugins.

## Contributing

Commits follow [Conventional Commits](https://www.conventionalcommits.org/), and
[release-please](https://github.com/googleapis/release-please) turns them into
versions, tags and `CHANGELOG.md` automatically.

## The story behind

I made and used monster-sized, careful crafted and structured Mind Maps for my Bachelor study and liked the way how it helps me to visually structure everything I know (and I have to know). It helps me a lot to remember very special term by deriving its association to more meta-like topics and terms.

But monster Mind Maps always have one issue: nobody but me wants to read them because they're not good enough to explore them easily. Also it was kind of hard to share the PDF or some kind of Freemind-file. A more scientific reason is that monster-sized Mind Maps are demotivating people to read and explore them. So this is a try to do it a different way.
