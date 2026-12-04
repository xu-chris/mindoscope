# Changelog

## [0.8.1](https://github.com/xu-chris/mindoscope/compare/v0.8.0...v0.8.1) (2026-12-04)


### Bug Fixes

* fit the upload screen to a phone ([4aa9baa](https://github.com/xu-chris/mindoscope/commit/4aa9baa306f4e343fefa0c8480b38eb571d6ee06))
* keep a Mind Map's original bytes ([4f6b9f9](https://github.com/xu-chris/mindoscope/commit/4f6b9f904655806bc4295245dce2d8dcabce1932))
* keep Mind Maps stored before the bytes were kept downloadable ([9a46b2d](https://github.com/xu-chris/mindoscope/commit/9a46b2df2a18adb0b404547752866fce898507d6))

## [0.8.0](https://github.com/xu-chris/mindoscope/compare/v0.7.2...v0.8.0) (2026-11-30)


### ⚠ BREAKING CHANGES

* the app is now a static site and no longer runs on PHP. Mind Maps stored server-side under /<hash> are not migrated; deploy the built files to any static host and re-open the .mm files to restore them.

### Features

* add a home button to the top left of a Mind Map ([52c13f4](https://github.com/xu-chris/mindoscope/commit/52c13f4937af69874ad44baae2c96a54c57448b2))
* draw the examples as sheets of paper ([2c50643](https://github.com/xu-chris/mindoscope/commit/2c5064365f59b72e0a78dc345014d8253dbea2de))
* offer the Katzen and ACM CCS 2012 demos as draggable examples ([7fc285c](https://github.com/xu-chris/mindoscope/commit/7fc285cdc4943bef710e0f8f9c107da228753030))
* store Mind Maps in the browser instead of uploading them ([0759c27](https://github.com/xu-chris/mindoscope/commit/0759c27ad2bd9939a2fc7d50cdfd7599b2e3ceb2))


### Bug Fixes

* bring an example card fully into view on hover ([ed3843d](https://github.com/xu-chris/mindoscope/commit/ed3843dc73e6a30763b500eef5f43c510642f285))
* repair the drop area, the button group and the sidebar icons ([303c7b3](https://github.com/xu-chris/mindoscope/commit/303c7b3ed920510c26b1504617ea55a4be116d10))
* resolve review findings in storage, routing and the library ([1474ce5](https://github.com/xu-chris/mindoscope/commit/1474ce56c387b4aa86013afeaf70129749c15adb))
* restore the pre-order traversal the visualization depends on ([6ca0d5f](https://github.com/xu-chris/mindoscope/commit/6ca0d5f28849d2586504f2671c17102d47f0af42))
* say why the library's delete needs a second click ([d0db50c](https://github.com/xu-chris/mindoscope/commit/d0db50c0c93bbe9e7a7521a61907d0e1d9a4b7a2))
* stop the example cards drifting upwards on hover ([73645bf](https://github.com/xu-chris/mindoscope/commit/73645bfbdc6f8f3060d7d7b051aeede3e1a77751))


### Performance

* ship only the animations the app uses ([90fe4ff](https://github.com/xu-chris/mindoscope/commit/90fe4ffa3efd46bab7c27c904022a5f8e6d6c201))


### Refactoring

* let the names carry what the comments were saying ([be1499d](https://github.com/xu-chris/mindoscope/commit/be1499d5b8c838698fb26433cd423a8e089b9b58))
* simplify the example cards ([595952e](https://github.com/xu-chris/mindoscope/commit/595952ed6660a76bb95b93338aef2d782710ab3d))


### Build System

* replace git submodules and Bourbon with npm dependencies ([e4e99ee](https://github.com/xu-chris/mindoscope/commit/e4e99ee02d33abf2803837f9daacbb57c2100f8e))
* run the dev watchers without a shell ([7b0ad5c](https://github.com/xu-chris/mindoscope/commit/7b0ad5cd5d16f0b1d096c7ea786f53cd37a4fdf4))


### Documentation

* describe the browser-only app and where Mind Maps live ([c4f38e0](https://github.com/xu-chris/mindoscope/commit/c4f38e0372950aeff989e4010af9f23a628cb6da))
