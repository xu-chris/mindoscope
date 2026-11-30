/**
 * The drop area — the browser-side replacement for dropzone.js, which only existed to
 * POST the file to upload.php. Nothing is uploaded any more: the file is read with the
 * File API, parsed, and kept in local storage.
 *
 * It reuses the `hover` / `dropped` / `error` / `success` classes the stylesheet has
 * always driven its states from.
 */

import { EXAMPLE_TYPE } from './examples.js';

const MAX_BYTES = 20 * 1024 * 1024;

/**
 * Wires up drag-and-drop and click-to-pick on the drop area.
 *
 * @param  {Object}   options
 * @param  {Function} options.onFile    Receives `(text, name, meta)` for a file
 * @param  {Function} options.onExample Receives the path of a dropped example
 * @param  {Function} options.onError   Receives a message to display
 * @return {Object}                     A handle exposing `succeed()` and `reset()`
 */
export function createDropzone({ onFile, onExample, onError }) {
  const zone = document.getElementById('dropzone');
  const input = document.getElementById('fileInput');

  let depth = 0;

  /** Sets exactly one state class on the drop area. */
  function setState(state) {
    ['hover', 'dropped', 'error', 'success'].forEach((name) => {
      zone.classList.toggle(name, name === state);
    });
  }

  /** Shows an error on the drop area and reports it to the caller. */
  function fail(reason) {
    setState('error');
    zone.querySelector('.dz-error-message span').textContent = reason;
    onError(reason);
  }

  /** Reads one picked file and hands its contents over. */
  async function handle(file) {
    if (!file) {
      return;
    }

    if (!/\.(mm|xml)$/i.test(file.name)) {
      fail('That is not a Freemind .mm file.');

      return;
    }

    if (file.size > MAX_BYTES) {
      fail('That file is larger than 20 MB.');

      return;
    }

    setState('dropped');

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer, 0, Math.min(3, buffer.byteLength));
      const hasBom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

      await onFile(
        new TextDecoder().decode(buffer),
        file.name.replace(/\.(mm|xml)$/i, ''),
        { hasBom }
      );
    } catch (error) {
      fail(error.message || 'This file could not be read.');
    }
  }

  // Keep the browser from navigating away when a file lands next to the drop area.
  ['dragover', 'drop'].forEach((name) => {
    window.addEventListener(name, (event) => event.preventDefault());
  });

  // dragenter/dragleave fire for every child element, so they are counted rather
  // than toggled — otherwise the highlight flickers while dragging across the area.
  zone.addEventListener('dragenter', (event) => {
    event.preventDefault();
    depth += 1;
    setState('hover');
  });

  zone.addEventListener('dragover', (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });

  zone.addEventListener('dragleave', () => {
    depth -= 1;

    if (depth <= 0) {
      depth = 0;
      setState(null);
    }
  });

  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    depth = 0;

    const example = event.dataTransfer.getData(EXAMPLE_TYPE) ||
      event.dataTransfer.getData('text/plain');

    if (event.dataTransfer.files.length > 0) {
      handle(event.dataTransfer.files[0]);
    } else if (example) {
      setState('dropped');
      onExample(example);
    }
  });

  zone.addEventListener('click', (event) => {
    if (event.target !== input) {
      input.click();
    }
  });

  zone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      input.click();
    }
  });

  input.addEventListener('change', () => {
    handle(input.files[0]);
    input.value = '';
  });

  return {
    /** Plays the success state, which animates the drop area out. */
    succeed() {
      setState('success');
    },
    /** Returns the drop area to its resting state. */
    reset() {
      depth = 0;
      setState(null);
      zone.querySelector('.dz-error-message span').textContent = '';
    },
    /** Reports a problem without taking the drop area out of service. */
    fail,
  };
}
