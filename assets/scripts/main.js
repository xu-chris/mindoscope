/**
 * Mind-o-scope — application entry point.
 *
 * Everything happens in the browser: a dropped .mm file is parsed here, stored here,
 * and read back from here. There is no server, no upload and nothing to install.
 */

import introJs from 'intro.js';

import { parseFreemind, countNodes } from './freemind.js';
import {
  contentId,
  deleteMindmap,
  loadMindmap,
  saveMindmap,
  touchMindmap,
} from './storage.js';
import { loadSettings, saveSetting } from './settings.js';
import { createDropzone } from './dropzone.js';
import { createExamples, loadExample } from './examples.js';
import { createLibrary } from './library.js';
import { buildMindmap } from './mindmap.js';

import 'intro.js/introjs.css';

/** The visualization currently on screen, if any. */
let current = null;

/** Bumped per navigation, so a slower route cannot overwrite a newer one. */
let routeToken = 0;

const settings = loadSettings();

/** Puts the stored settings into the settings pane before anything reads them back. */
function applySettings() {
  document.getElementById('hideVisited').checked = settings.hideVisited;
  document.getElementById('hideLabels').checked = settings.hideLabels;
  document.getElementById('disableTooltip').checked = settings.disableTooltip;
  document.getElementById('zoomDuration').value = settings.zoomDuration;
  document.getElementById('zoomDurationOutput').textContent = settings.zoomDuration;

  document.body.classList.toggle('hide-visited', settings.hideVisited);
  document.body.classList.toggle('hide-labels', settings.hideLabels);
  document.body.classList.toggle('hide-tooltip', settings.disableTooltip);
}

/** Shows a message in the drop area's error slot. */
function notify(text) {
  document.querySelector('#dropzone .dz-error-message span').textContent = text ?? '';
}

const library = createLibrary({
  onOpen: (id) => {
    window.location.hash = id;
  },
  onDelete: async (id) => {
    await deleteMindmap(id);
    await library.refresh();
  },
});

/**
 * Parses, stores and opens a Mind Map. Shared by the drop area and the examples.
 *
 * @param {String} text          The file contents
 * @param {String} fallbackName  Used when the root node has no label
 * @param {Object} [meta]        `bytes` is the untouched file, kept for the download
 */
async function importMindmap(text, fallbackName, meta = {}) {
  const tree = parseFreemind(text);
  const id = await contentId(text);
  const existing = await loadMindmap(id);
  const now = Date.now();

  await saveMindmap({
    id,
    name: tree.name || fallbackName,
    nodes: countNodes(tree),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
    bytes: meta.bytes ?? new TextEncoder().encode(text),
    tree,
  });

  dropzone.succeed();
  notify(null);

  // Let the drop area finish its animation before swapping screens.
  window.setTimeout(() => {
    window.location.hash = id;
  }, 600);
}

const dropzone = createDropzone({
  onFile: importMindmap,
  onExample: (file) => openExample(file),
  onError: notify,
});

/** Loads one of the bundled example Mind Maps. */
async function openExample(file) {
  try {
    const { text, name } = await loadExample(file);

    await importMindmap(text, name);
  } catch (error) {
    dropzone.fail(error.message || 'That example could not be loaded.');
  }
}

createExamples({ onPick: openExample });

/** Tears down the open Mind Map and returns to the upload screen. */
async function showUpload() {
  if (current) {
    current.destroy();
    current = null;
  }

  document.getElementById('mindmap').style.display = 'none';
  document.getElementById('upload').style.display = 'block';
  document.body.style.position = 'relative';

  dropzone.reset();
  await library.refresh();
}

/** Opens a stored Mind Map, or falls back to the upload screen when it is gone. */
async function showMindmap(id) {
  const token = routeToken;
  const record = await loadMindmap(id);

  if (token !== routeToken) {
    return;
  }

  if (!record) {
    window.history.replaceState(null, '', window.location.pathname);
    await showUpload();
    notify('That Mind Map is not stored in this browser.');

    return;
  }

  if (current) {
    current.destroy();
    current = null;
  }

  await touchMindmap(id);

  if (token !== routeToken) {
    return;
  }

  current = buildMindmap({
    record,
    settings: loadSettings(),
    onReset: () => {
      window.location.hash = '';
    },
    onDelete: async (deletedId) => {
      await deleteMindmap(deletedId);
      window.location.hash = '';
    },
  });
}

/** Routes on the URL fragment, which is the permalink to a stored Mind Map. */
async function route() {
  routeToken += 1;

  const id = window.location.hash.replace(/^#\/?/, '').trim();

  if (id) {
    await showMindmap(id);
  } else {
    await showUpload();
  }
}

/**
 * Opens or closes the sidebar so a tour step can actually point at its target.
 * The sidebar sits off-canvas until `.show` is set, which left the steps about the
 * tree list, the search field and the link highlighting nothing and pushing their
 * tooltip off the edge of the window.
 *
 * @param {Boolean} open Whether the sidebar should be open
 */
function setSidebar(open) {
  const sidebar = document.getElementById('sidebar');
  const menubutton = document.getElementById('menubutton');

  sidebar.classList.toggle('show', open);
  menubutton.classList.toggle('active', open);
}

/** Starts the guided tour. */
function startIntro() {
  const tour = introJs.tour().setOptions({
    tooltipPosition: 'auto',
    positionPrecedence: ['left', 'right', 'bottom', 'top'],
    steps: [
      {
        intro: 'Thanks for using Mind-o-scope. Here are a few steps to help you exploring the Mind Map.',
      },
      {
        element: document.querySelector('#content'),
        intro: 'This is your Mind Map, visualized as a Venn-diagram.',
      },
      {
        element: document.querySelector('#content'),
        intro: 'You can zoom into it by selecting the circle you want to explore.',
      },
      {
        element: document.querySelector('#content'),
        intro: 'You can zoom out by selecting the same circle you\'re exploring or neighbour circles.',
      },
      {
        element: document.querySelector('#toRoot'),
        intro: 'Just click this button to get back to the root node.',
      },
      {
        element: document.querySelector('#path'),
        intro: 'This is the current path of your exploration. It goes from the root to the current node you\'ve selected.<br /><br />You\'re now in the root node, so there\'s no other node to display here.',
      },
      {
        element: document.querySelector('#sidebar .content'),
        intro: 'This is the hiearchical tree view. You can also select the node you want to zoom to.',
      },
      {
        element: document.querySelector('.searchbar'),
        intro: 'You can search words or even some chars to find the right node - or find some similarities.',
      },
      {
        element: document.querySelector('#shareURL'),
        intro: 'This link brings you straight back to this Mind Map. It works in this browser only — your Mind Maps never leave your machine. To pass one on, use Download and send the file.',
        position: 'top',
      },
      {
        element: document.querySelector('#openSettings'),
        intro: 'If you\'re not happy with the zoom speed or anything else, here\'s where you can find some options.',
      },
      {
        element: document.querySelector('#openSettings'),
        intro: 'You will also find some actions to delete or download your Mind Map or upload a new one.',
      },
      {
        element: document.querySelector('#menubutton'),
        intro: 'You can find the sidebar behind this little button.',
      },
      {
        element: document.querySelector('#tourbutton'),
        intro: 'Allright. Have fun. And if you\'re lost in hyperspace, here\'s where you can restart the help tour <span class="icon-smile-o"></span>.',
      },
    ],
  });

  // The sidebar has to be open for the steps that live inside it, and the settings
  // pane for the two that describe it.
  tour.onBeforeChange(function (element) {
    const inSidebar = Boolean(element && document.getElementById('sidebar').contains(element));

    setSidebar(inSidebar || element === document.getElementById('menubutton'));

    const settings = document.getElementById('settings');
    const wantsSettings = element === document.getElementById('openSettings');

    settings.classList.toggle('show', wantsSettings);
    document.getElementById('openSettings').classList.toggle('active', wantsSettings);
  });

  tour.onExit(() => setSidebar(false));
  tour.onComplete(() => setSidebar(false));

  tour.start();
}

document.getElementById('tourbutton').addEventListener('click', startIntro);

// Keep the settings pane usable on the upload screen too, where no Mind Map is open
// to own the change handlers.
['hideVisited', 'hideLabels', 'disableTooltip'].forEach((name) => {
  document.getElementById(name).addEventListener('change', (event) => {
    saveSetting(name, event.target.checked);
  });
});

window.addEventListener('hashchange', route);

applySettings();
route();
