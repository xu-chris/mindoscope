# animate.scss (vendored)

The SCSS animations this project uses, taken from
[geoffgraham/animate.scss](https://github.com/geoffgraham/animate.scss) (MIT, see
LICENSE) — a SCSS port of Daniel Eden's animate.css.

It used to be a git submodule. The upstream project has not been touched since 2015
and pinning it meant a fresh clone could not build the stylesheet at all, so the
handful of animation groups the app actually imports are vendored here instead.
Only the groups referenced from `../_animations.scss` are kept.
