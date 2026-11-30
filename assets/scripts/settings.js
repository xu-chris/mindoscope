/**
 * View settings — the replacement for the `?visited=&labels=&zoom=` query parameters
 * index.php used to read. The old code carried a TODO about this: settings belong to
 * the person looking at the Mind Map, not to the link they hand around, so they now
 * live in localStorage and the URL only ever carries the Mind Map id.
 */

const KEY = 'mind-o-scope:settings';

const defaults = {
  hideVisited: false,
  hideLabels: false,
  disableTooltip: false,
  zoomDuration: 750,
};

/** Touch devices have no hover, so a hover tooltip only ever gets in the way. */
function prefersNoTooltips() {
  return window.matchMedia('(hover: none), (pointer: coarse)').matches;
}

/**
 * Reads the stored settings, merged over the defaults.
 *
 * @return {Object} The current settings
 */
export function loadSettings() {
  let stored = {};

  try {
    stored = JSON.parse(window.localStorage.getItem(KEY)) ?? {};
  } catch {
    stored = {};
  }

  const settings = { ...defaults, ...stored };

  // Touch devices get tooltips off by default — a hover tooltip only gets in the way
  // there — but never override a choice the reader has actually made.
  if (!Object.hasOwn(stored, 'disableTooltip') && prefersNoTooltips()) {
    settings.disableTooltip = true;
  }

  settings.zoomDuration = Number(settings.zoomDuration);

  if (!Number.isFinite(settings.zoomDuration)) {
    settings.zoomDuration = defaults.zoomDuration;
  }

  return settings;
}

/**
 * Persists a single setting.
 *
 * @param  {String} name  The setting name
 * @param  {*}      value The new value
 * @return {Object}       The updated settings
 */
export function saveSetting(name, value) {
  const settings = { ...loadSettings(), [name]: value };

  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // A full or disabled store only costs us persistence, not the session.
  }

  return settings;
}
