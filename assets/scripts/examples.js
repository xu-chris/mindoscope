/**
 * The example Mind Maps peeking in from the left edge.
 *
 * They are the two demos the app has always shipped with. Each card can be dragged
 * into the drop area like a file, or just clicked.
 */

const EXAMPLES = [
  { file: 'assets/examples/katzen.mm', name: 'Katzen', meta: '258 nodes' },
  { file: 'assets/examples/acm-ccs-2012.mm', name: 'ACM CCS 2012', meta: '2466 nodes' },
];

/** The MIME type the cards hand to the drop area, alongside a plain-text fallback. */
export const EXAMPLE_TYPE = 'application/x-mindoscope-example';

/** A small tilt, re-rolled on every load so the stack never looks laid out. */
function tilt(index) {
  const spread = 7;

  return (Math.random() * spread * 2 - spread) + (index % 2 === 0 ? -2 : 2);
}

/**
 * Fetches an example and hands back its contents.
 *
 * @param  {String} file The path to the .mm file
 * @return {Promise<{text: String, name: String}>} The example
 */
export async function loadExample(file) {
  const example = EXAMPLES.find((candidate) => candidate.file === file);

  if (!example) {
    throw new Error('Unknown example.');
  }

  const response = await fetch(example.file);

  if (!response.ok) {
    throw new Error(`Could not load the ${example.name} example.`);
  }

  return { text: await response.text(), name: example.name };
}

/**
 * Renders the example cards.
 *
 * @param {Object}   options
 * @param {Function} options.onPick Receives the path of a chosen example
 */
export function createExamples({ onPick }) {
  const section = document.getElementById('examples');

  EXAMPLES.forEach((example, index) => {
    const card = document.createElement('button');

    card.type = 'button';
    card.className = 'example';
    card.draggable = true;
    card.dataset.file = example.file;
    card.style.setProperty('--tilt', `${tilt(index).toFixed(2)}deg`);
    card.title = `Open the ${example.name} example`;

    const name = document.createElement('span');

    name.className = 'example-name';
    name.textContent = example.name;

    const meta = document.createElement('span');

    meta.className = 'example-meta';
    meta.textContent = example.meta;

    card.append(name, meta);

    card.addEventListener('dragstart', (event) => {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData(EXAMPLE_TYPE, example.file);
      // Safari only reliably carries the standard types, so repeat it as text.
      event.dataTransfer.setData('text/plain', example.file);
      card.classList.add('dragging');
    });

    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('click', () => onPick(example.file));

    section.append(card);
  });
}
