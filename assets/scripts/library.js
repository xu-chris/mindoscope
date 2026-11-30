/**
 * The local library — the list of Mind Maps this browser has stored.
 *
 * The old version leaned on the server: a Mind Map lived under /<hash> and the share
 * link was how you found your way back to it. Storage is local now, so the app has to
 * offer that list itself, otherwise a stored Mind Map would be unreachable the moment
 * its link was lost.
 */

import { listMindmaps, storageEstimate } from './storage.js';

/** Formats a timestamp the way a file listing would. */
function formatDate(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

/** Formats a byte count for the storage hint. */
function formatBytes(bytes) {
  const units = ['B', 'kB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  return `${value < 10 && unit > 0 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/**
 * Renders the library and keeps it in sync.
 *
 * @param  {Object}   options
 * @param  {Function} options.onOpen   Receives the id of a Mind Map to open
 * @param  {Function} options.onDelete Receives the id of a Mind Map to remove
 * @return {Object}                    A handle exposing `refresh()`
 */
export function createLibrary({ onOpen, onDelete }) {
  const section = document.getElementById('library');
  const list = section.querySelector('.library-list');
  const hint = section.querySelector('.library-hint');

  /** Re-reads local storage and rebuilds the list. */
  async function refresh() {
    const maps = await listMindmaps();

    list.replaceChildren();
    section.hidden = maps.length === 0;

    maps.forEach((map) => {
      const item = document.createElement('li');
      const open = document.createElement('button');

      open.type = 'button';
      open.className = 'library-open';
      open.addEventListener('click', () => onOpen(map.id));

      const name = document.createElement('span');

      name.className = 'library-name';
      name.textContent = map.name;

      const meta = document.createElement('span');

      meta.className = 'library-meta';
      meta.textContent = `${map.nodes} nodes · ${formatDate(map.updatedAt)}`;

      open.append(name, meta);

      const remove = document.createElement('button');

      remove.type = 'button';
      remove.className = 'library-delete icon-times';
      remove.title = `Delete ${map.name}`;
      remove.setAttribute('aria-label', `Delete ${map.name}`);
      remove.addEventListener('click', () => onDelete(map.id));

      item.append(open, remove);
      list.append(item);
    });

    const estimate = await storageEstimate();

    if (estimate && estimate.quota > 0) {
      hint.textContent =
        `Stored in this browser only · ${formatBytes(estimate.usage)} of ` +
        `${formatBytes(estimate.quota)} used`;
    } else {
      hint.textContent = 'Stored in this browser only';
    }
  }

  return { refresh };
}
