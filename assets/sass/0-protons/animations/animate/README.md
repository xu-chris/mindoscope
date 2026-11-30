# animate.scss (vendored)

The SCSS animations this project uses, taken from
[geoffgraham/animate.scss](https://github.com/geoffgraham/animate.scss) (MIT, see
LICENSE) — a SCSS port of Daniel Eden's animate.css.

It used to be a git submodule. The upstream project has not been touched since 2015
and pinning it meant a fresh clone could not build the stylesheet at all.

Only the five animations `../_animations.scss` imports are kept. Upstream groups its
animations by family and a family emits every keyframe it contains, so importing the
five families these belong to put 36 unused animations into the stylesheet — about
half of its bytes.

Each file's leading `@use '../properties' as *;` is removed: `_animations.scss`
imports `properties` globally, and keeping both made Sass see `$countDefault` and its
siblings defined twice.
