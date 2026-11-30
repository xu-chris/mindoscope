/**
 * The local library — the list of Mind Maps this browser has stored.
 *
 * The old version leaned on the server: a Mind Map lived under /<hash> and the share
 * link was how you found your way back to it. Storage is local now, so the app has to
 * offer that list itself, otherwise a stored Mind Map would be unreachable the moment
 * its link was lost.
 */

import { listMindmaps } from './storage.js';

/** Formats a timestamp the way a file listing would. */
function formatDate(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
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

  hint.textContent = 'Stored in this browser only';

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

      // Same safeguard as the Delete button in the sidebar: this is the only copy.
      let armed = null;

      remove.addEventListener('click', () => {
        if (armed === null) {
          remove.classList.add('armed');
          remove.dataset.confirm = 'Really delete? Click again';
          remove.title = '';
          armed = window.setTimeout(() => {
            armed = null;
            remove.classList.remove('armed');
            delete remove.dataset.confirm;
            remove.title = `Delete ${map.name}`;
          }, 4000);

          return;
        }

        window.clearTimeout(armed);
        onDelete(map.id);
      });

      item.append(open, remove);
      list.append(item);
    });
  }

  return { refresh };
}
