/**
 * A minimal hover tooltip, replacing the d3-tip plugin (which never made the jump
 * past d3 v3). It keeps the `.d3-tip` class names so the existing styles still apply.
 */

const OFFSET = 10;

/**
 * Creates a tooltip bound to the document body.
 *
 * @return {Object} `show`, `hide` and `destroy` handles
 */
export function createTooltip() {
  const element = document.createElement('div');

  element.className = 'd3-tip';
  element.setAttribute('role', 'tooltip');
  element.style.position = 'absolute';
  element.style.pointerEvents = 'none';
  element.style.top = '-1000px';
  document.body.appendChild(element);

  let timer = null;

  /**
   * Shows the tooltip above the hovered element, after a short delay so that
   * sweeping the pointer across the diagram does not flash a trail of tooltips.
   *
   * @param {String} text   The label to show
   * @param {Element} target The element to point at
   */
  function show(text, target) {
    element.textContent = text;

    const box = target.getBoundingClientRect();
    const { width, height } = element.getBoundingClientRect();

    element.style.left = `${box.left + box.width / 2 - width / 2 + window.scrollX}px`;
    element.style.top = `${box.top - height - OFFSET + window.scrollY}px`;

    window.clearTimeout(timer);
    timer = window.setTimeout(() => element.classList.add('show'), 300);
  }

  /** Hides the tooltip and cancels a pending show. */
  function hide() {
    window.clearTimeout(timer);
    element.classList.remove('show');
    element.style.top = '-1000px';
  }

  /** Removes the tooltip from the document. */
  function destroy() {
    window.clearTimeout(timer);
    element.remove();
  }

  return { show, hide, destroy };
}
