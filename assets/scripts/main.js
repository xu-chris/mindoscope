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
import { createLibrary } from './library.js';
import { buildMindmap } from './mindmap.js';

import 'intro.js/introjs.css';

/** The visualization currently on screen, if any. */
let current = null;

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

const dropzone = createDropzone({
  onFile: async (text, file) => {
    const tree = parseFreemind(text);
    const id = await contentId(text);
    const existing = await loadMindmap(id);
    const now = Date.now();

    await saveMindmap({
      id,
      name: tree.name || file.name.replace(/\.(mm|xml)$/i, ''),
      nodes: countNodes(tree),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
      xml: text,
      tree,
    });

    dropzone.succeed();
    notify(null);

    // Let the drop area finish its animation before swapping screens.
    window.setTimeout(() => {
      window.location.hash = id;
    }, 600);
  },
  onError: notify,
});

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
  const record = await loadMindmap(id);

  if (!record) {
    notify('That Mind Map is not stored in this browser.');
    window.history.replaceState(null, '', window.location.pathname);
    await showUpload();

    return;
  }

  if (current) {
    current.destroy();
    current = null;
  }

  await touchMindmap(id);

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
  const id = window.location.hash.replace(/^#\/?/, '').trim();

  if (id) {
    await showMindmap(id);
  } else {
    await showUpload();
  }
}

/** Starts the guided tour. */
function startIntro() {
  introJs().setOptions({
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
  }).start();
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
