/**
 * Freemind (.mm) parsing — the browser-side replacement for the old upload.php.
 *
 * A Freemind file is plain XML: a <map> that holds a single root <node>, and every
 * <node> may hold further <node> children plus decoration elements (<font>, <icon>,
 * <edge>, <richcontent>, …). We only care about the label and the child nodes, so the
 * result is the same `{name, children}` shape the visualization has always consumed.
 */

/** Freemind wraps rich text in XHTML; strip it down to the text the node displays. */
function richContentText(node) {
  const rich = Array.from(node.children).find(
    (child) => child.nodeName.toLowerCase() === 'richcontent'
  );

  if (!rich) {
    return '';
  }

  return rich.textContent.replace(/\s+/g, ' ').trim();
}

/**
 * Reads the label of a node. Freemind writes `TEXT`, some exporters write `text`,
 * and nodes with formatting carry their label in a <richcontent> child instead.
 */
function nodeName(node) {
  const text = node.getAttribute('TEXT') ?? node.getAttribute('text');

  if (text !== null && text.trim() !== '') {
    return text;
  }

  return richContentText(node) || '';
}

/** Direct <node> children, ignoring the decoration elements Freemind mixes in. */
function childNodes(node) {
  return Array.from(node.children).filter(
    (child) => child.nodeName.toLowerCase() === 'node'
  );
}

/**
 * Converts a Freemind <node> element into the plain tree the layout uses.
 * Leaves get no `children` key at all, which is what d3.hierarchy expects.
 */
function toTree(node) {
  const children = childNodes(node);
  const branch = { name: nodeName(node) };

  if (children.length > 0) {
    branch.children = children.map(toTree);
  }

  return branch;
}

/**
 * Reads the encoding out of an XML declaration, so a file that is not UTF-8 is
 * decoded as what it says it is rather than turned into replacement characters.
 *
 * The declaration is ASCII-compatible in every encoding Freemind writes, so the
 * first bytes can be read as Latin-1 to find it.
 *
 * @param  {Uint8Array} bytes The raw file
 * @return {String}           An encoding label for TextDecoder
 */
function declaredEncoding(bytes) {
  const start = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  const prolog = String.fromCharCode(...bytes.slice(start, start + 120));
  // Anchored: a declaration is only a declaration at the very start of the
  // document. Unanchored, a comment quoting one would pick the decoder.
  const match = /^<\?xml[^>]*\bencoding\s*=\s*["']([\w-]+)["']/i.exec(prolog);

  return match ? match[1] : 'utf-8';
}

/**
 * Decodes a .mm file to text, honouring the encoding it declares.
 *
 * @param  {ArrayBuffer} buffer The raw file
 * @return {String}             The file as text
 */
export function decodeFreemind(buffer) {
  const bytes = new Uint8Array(buffer);
  const encoding = declaredEncoding(bytes);

  try {
    return new TextDecoder(encoding).decode(buffer);
  } catch {
    return new TextDecoder().decode(buffer);
  }
}

/**
 * Parses the contents of a .mm file into a tree.
 *
 * @param  {String} xml The raw file contents
 * @return {Object}     The root node, as `{name, children}`
 * @throws {Error}      When the file is not parseable Freemind XML
 */
export function parseFreemind(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');

  // DOMParser reports failures as a <parsererror> element instead of throwing.
  if (doc.querySelector('parsererror')) {
    throw new Error('This file is not valid XML.');
  }

  const root = doc.querySelector('map > node') ?? doc.querySelector('node');

  if (!root) {
    throw new Error('No Mind Map node found — is this a Freemind .mm file?');
  }

  return toTree(root);
}

/**
 * Counts every node in a tree, used to show the size of a stored Mind Map.
 *
 * @param  {Object} tree The root node
 * @return {Number}      Total node count, including the root
 */
export function countNodes(tree) {
  if (!tree.children) {
    return 1;
  }

  return tree.children.reduce((total, child) => total + countNodes(child), 1);
}
