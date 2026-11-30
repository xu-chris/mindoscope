/* eslint-env browser */

/**
 * A zoomable Circle packing layout for mindmap presentation with breadcrumb path and
 * sidebar.
 *
 * This project is based on following code:
 * GitHub Gist: https://gist.github.com/mbostock/7607535
 * Preview: http://bl.ocks.org/mbostock/7607535
 */

import { select } from 'd3-selection';
import { hierarchy, pack as packLayout } from 'd3-hierarchy';
import { scaleLinear, scaleOrdinal } from 'd3-scale';
import { hsl } from 'd3-color';
import { interpolateRgb, interpolateZoom } from 'd3-interpolate';
import { transition } from 'd3-transition';
import { curveStepBefore, line } from 'd3-shape';

import { createTooltip } from './tooltip.js';
import { saveSetting } from './settings.js';

const PLACEHOLDER = '===placeholder===';

/**
 * Builds the whole visualization for one stored Mind Map.
 *
 * @param  {Object}   options
 * @param  {Object}   options.record    The stored Mind Map record
 * @param  {Object}   options.settings  The current view settings
 * @param  {Function} options.onReset   Called when the user wants the upload screen back
 * @param  {Function} options.onDelete  Called when the user deletes this Mind Map
 * @return {Object}                     A handle exposing `destroy()`
 */
export function buildMindmap({ record, settings, onReset, onDelete }) {
  /**
   * Options to set (or to calculate)
   */

  /* Values and sizes */
  const margin = 35;
  const circlePadding = 1.5;
  const nodePow = 3;
    // The standard size of a node. Will be used to calc the node size

  /* IDs and classes */
  const container = 'content';
    // The container ID name which holds the graphics
  const sidebar = '#sidebar';
  const menubutton = '#menubutton';
  const overviewButton = '#toRoot';

  const treelist = '#treelist';

  const settingsElement = '#settings';
  const settingsButton = '#openSettings';

  const hoverClass = 'hover';
  const activeClass = 'active';
  const visitedClass = 'visited';

  const showClass = 'show';
  const hideClass = 'hide';

  const evenClass = 'even';
  const oddClass = 'odd';

  const nodeClass = 'node';
  const leafClass = 'leaf';
  const rootClass = 'root';

  const treelistItemClass = 'item';

  /* Some other options */
  const siteTitle = 'Mind-o-scope';
  let title = siteTitle;

  let zoomDuration = settings.zoomDuration;

  /**
   * UI Elements and areas
   */

  const $upload = select('#upload');

  const $mindmap = select('#mindmap');
  const $container = select('#' + container);
  const $menubutton = select(menubutton);
    // The menubutton to show the sidebar
  const $overviewButton = select(overviewButton);
    // The button to show the overview
  const $searchterm = select('#searchterm');

  /* Sidebar */
  const $sb = select(sidebar);
    // The sidebar for additional content or interactions
  const $settingsElement = $sb.select(settingsElement);
  const $settingsButton = $sb.select(settingsButton);
  const $sbSearchfield = $sb.select('#search');
  const $sbTreelist = $sb.select(treelist);

  /* Settings elements */
  const $hideVisited = select('#hideVisited');
  const $hideLabels = select('#hideLabels');
  const $disableTooltips = select('#disableTooltip');
  const $zoomDuration = select('#zoomDuration');

  const $downloadButton = select('#download');
  const $newButton = select('#new');
  const $deleteButton = select('#delete');

  /**
   * Dynamically declared variables
   */

  let width = window.innerWidth;
  let height = window.innerHeight;
  let diameter = getDiameter();
    // The diameter is the minimum available screen size for the graphics.

  /**
   * Colors
   */

  /**
   * Color palette by http://tools.medialab.sciences-po.fr/iwanthue/
   * H: 0 - 291
   * C: 1.380 - 2.33
   * L: 0.81 - 1.22
   */
  const color = scaleOrdinal()
    .range(
      ['#EF721F',
       '#4E9CEE',
       '#36D63D',
       '#DEC815',
       '#E076E7',
       '#75AE29',
       '#E8A117',
       '#39CD68',
       '#A886F2',
       '#C985D6',
       '#CA8025',
       '#ABA414',
       '#F46841',
       '#A0CB1C',
       '#50AB46',
       '#75CE2F',
       '#8E94E8',
       '#33B22E',
       '#61D350',
       '#E58222']);

  // Grey colors for the sidebar
  const colorgrey = scaleLinear()
    .domain([0, 8])
    .range(['#FCFCFC', '#D4D4D4'])
    .interpolate(interpolateRgb);

  /**
   * Lightens a palette color, used for the odd hierarchy levels and the tree list.
   * @param  {Number} key The color domain key
   * @return {Object}     A d3 HSL color
   */
  function lighten(key) {
    const base = hsl(color(key));

    return hsl(
      'hsl(' + base.h + ',' +
      (base.s * 100 * 1.09) + '%,' +
      (base.l * 100 * 1.2) + '%)'
    );
  }

  /**
   * Specifying the packing algorithm
   */

  const pack = packLayout()
    .padding(circlePadding) // set the node padding
    .size([diameter - margin, diameter - margin]); // set the visual size

  /**
   * Building the Environment
   */

  const svg = $container.append('svg')
    .append('g');

  const tip = createTooltip();

  /**
   * CALCULATION FUNCTIONS
   */

  /**
   * Calculates the diameter
   * @return {int} the diameter
   */
  function getDiameter() {
    return (window.innerWidth > window.innerHeight
      ? (window.innerHeight - 50)
      : window.innerWidth);
  }

  /**
   * Flattens a hierarchy depth-first, parents before children.
   *
   * `descendants()` walks breadth-first, which would group the list by level and feed
   * the colour counter every top-level branch before any of their children. The old
   * d3 v3 layouts handed back pre-order, and the visualization depends on it.
   *
   * @param  {Object} root The hierarchy root
   * @return {Array}       Every node, in pre-order
   */
  function preorder(root) {
    const nodes = [];

    root.eachBefore((node) => nodes.push(node));

    return nodes;
  }

  /**
   * Calculates the depth recursively
   * @param  {root} obj The current object (it's recursive!)
   * @return {int}      The depth
   */
  function getDepth(obj) {
    let depth = 0;

    if (obj.children) {
      obj.children.forEach(function (d) {
        const tmpDepth = getDepth(d);

        if (tmpDepth > depth) {
          depth = tmpDepth;
        }
      });
    }

    return 1 + depth;
  }

  /**
   * One child node handler functions
   * Found on:
   * http://stackoverflow.com/questions/22307486/d3-js-packed-circle-layout-how-to-adjust-child-radius
   */

  /**
   * Adds a placeholder sibling to every single-child node, so the parent circle stays
   * visibly larger than the child it contains.
   * @param {Object} node The raw data node
   */
  function addPlaceholders(node) {
    if (!node.children) {
      return;
    }

    node.children.forEach(addPlaceholders);

    if (node.children.length === 1) {
      node.children.push({
        name: PLACEHOLDER,
        children: [{
          name: PLACEHOLDER,
        }],
      });
    }
  }

  /**
   * Drops the placeholders back out of the laid-out hierarchy, leaving the extra
   * breathing room they bought in the parent radius.
   * @param {Object} root The packed hierarchy root
   */
  function removePlaceholders(root) {
    // `eachBefore` reads `node.children` right after visiting a node, so pruning here
    // keeps the traversal from ever descending into a placeholder.
    root.eachBefore(function (node) {
      if (node.children) {
        node.children = node.children.filter(
          (child) => child.data.name !== PLACEHOLDER
        );
      }
    });
  }

  /**
   * Centers every single children node by repositioning them
   * @param  {Array} nodes The laid-out nodes
   */
  function centerNodes(nodes) {
    nodes.forEach(function (node) {
      if (node.children && node.children.length === 1) {
        const offset = node.x - node.children[0].x;

        node.children[0].x += offset;
        reposition(node.children[0], offset);
      }
    });
  }

  /**
   * Repositions a node by a giving offset
   * @param  {Object} node   The selected data node
   * @param  {Number} offset The horizontal offset
   */
  function reposition(node, offset) {
    if (node.children) {
      node.children.forEach(function (child) {
        child.x += offset;
        reposition(child, offset);
      });
    }
  }

  /**
   * Updates the address bar with the Mind Map permalink and the share field with the
   * full URL. `replaceState` is deliberate: changing `location.hash` directly would
   * bounce straight back into the router.
   */
  function updateURL() {
    const url = window.location.origin + window.location.pathname + '#' + record.id;

    window.history.replaceState(null, '', '#' + record.id);

    document.getElementById('shareURL').value = url;
    // set the title of the document (for browser history)
    document.title = title;
  }

  /**
   * End of CALCULATION FUNCTIONS
   */

  /**
   * DRAWING FUNCTIONS
   */

  /**
   * Draws circles and attach every class on it
   * @param  {Array} nodes The nodes data
   * @return {Object}      Selection of every circle
   */
  function drawCircle(nodes) {
    return svg.selectAll('circle')
      .data(nodes) // getting the data for every node
        .enter() // this is the D3 foreach loop
          .append('circle') // building the circle for each data node
            .attr('class', function (d) {
              // set class to node and to leaf (for endpoints) or to root (for stem)
              let output = nodeClass +
                (d.parent ? d.children ? '' : ' ' + leafClass : ' ' + rootClass);

              // set class to even or to odd, based on its level;
              output += ((d.depth % 2) === 0 ? ' ' + evenClass : ' ' + oddClass);

              return output;
            })
            .attr('r', (d) => d.r)
            .style('fill', function (d) {
              // Setting the color based on the hierarchy
              const key = branchKey.get(d.data) ?? 0;

              if (d.children || d.depth === 1) {
                return (d.depth % 2) === 0 ? color(key) : lighten(key);
              }

              return null;
            });
  }

  /**
   * Draws the labels that are belonging to the circles.
   * @param  {Array}  nodes The data container
   * @param  {Object} root  The hierarchy root
   * @return {Object}       Selection of every built text element
   */
  function drawLabels(nodes, root) {
    const labels = svg.selectAll('g.label')
      .data(nodes)
        .enter() // this is the D3 foreach loop
          .append('g')
            .attr('class', 'label')
            .style('opacity', (d) => (d.parent === root ? 1 : 0))
            .style('display', (d) => (d.parent === root ? 'inline' : 'none'))
            .attr('transform', 'translate(0,' + height + ')');

    // Using the SVG foreignObject to use the wrapping functionality of HTML elements.
    // The xhtml: prefixes matter: inside an <svg> d3 would otherwise create the
    // elements in the SVG namespace, where they do not render at all.
    labels.append('foreignObject')
      .attr('width', 120)
      .attr('x', -120 / 2)
      .attr('height', 200)
      .attr('y', -200 / 2)
      .append('xhtml:div')
        .classed('labelContainer', true)
        .append('xhtml:div')
          .append('xhtml:span')
            .text((d) => d.data.name);

    return labels;
  }

  /**
   * Draws the node elements
   * Treelist logic based on http://bl.ocks.org/thehogfather/0e48ec486abbd5be17d7
   * @param  {Object} listRoot The hierarchy for the list (without placeholders)
   * @return {Object}          Selection of every built item element
   */
  function drawNodeList(listRoot) {
    // Options
    const indent = 12;

    // Dynamic variables
    const ul = $sbTreelist.append('ul');
    const nodes = preorder(listRoot);

    // list nodes
    const items = ul.selectAll('li.' + treelistItemClass)
      .data(nodes)
      .enter()
        .append('li')
          .attr('class', function (d) {
            // set class to node and to leaf (for endpoints) or to root (for stem)
            let output = treelistItemClass +
              (d.parent ? d.children ? '' : ' ' + leafClass : ' ' + rootClass);

            // set class to even or to odd, based on its level;
            output += ((d.depth % 2) === 0 ? ' ' + evenClass : ' ' + oddClass);

            return output;
          })
          .style('opacity', 1)
          .style('background-color', (d) => colorgrey(d.depth));

    const values = items.append('span').attr('class', 'value')
      .style('padding-left', (d) => 30 + d.depth * indent + 'px')
      .text((d) => d.data.name);

    // Read every row position in one pass. Measuring inside the loop would force a
    // layout per node, which a few thousand nodes turn into a visible freeze.
    const rows = items.nodes().map((element) => element.getBoundingClientRect().top);
    const rootTop = rows[0];

    // Calculating variables
    nodes.forEach(function (d, i) {
      d.x = rows[i] - rootTop;
      d.y = d.depth * indent;
      d.value = branchKey.get(d.data) ?? 0;
    });

    values
      .append('span')
        .attr('class', function (d) {
          return 'point' +
            (d.parent ? d.children ? '' : ' ' + leafClass : ' ' + rootClass);
        })
        .style('padding-left', (d) => d.depth * indent + 'px')
        .style('color', (d) => lighten(d.value));

    // tree link nodes
    const listWidth = $sbTreelist.node().getBoundingClientRect().width;
    const listHeight = $sbTreelist.node().getBoundingClientRect().height;
    const listMargin = { top: 16, right: 10, bottom: 10, left: 14 };

    // Interpolation function
    const diagonal = line()
      .x((d) => d.x)
      .y((d) => d.y)
      .curve(curveStepBefore);

    $sbTreelist
      .append('svg')
        .attr('width', listWidth - listMargin.left - listMargin.right + 'px')
        .attr('height', listHeight + 'px')
        .append('g')
          .attr('transform', 'translate(' + listMargin.left + ',' + listMargin.top + ')')
          .selectAll('path.link')
            .data(listRoot.links())
              .enter()
                .insert('path', ':first-child')
                .attr('class', 'link')
                .attr('stroke', (d) => lighten(d.target.value))
                .attr('d', function (d) {
                  return diagonal([{
                    y: d.source.x,
                    x: d.source.y,
                  }, {
                    y: d.target.x,
                    x: d.target.y,
                  }]);
                });

    return items;
  }

  /**
   * End of DRAWING FUNCTIONS
   */

  /**
   * INTERACTION ACTION FUNCTIONS
   */

  /* Dynamic Variables */
  let isSidebarOpen = false;

  /**
   * Translates the zoom from current focused node to node d
   * @param  {Object} event The originating event, or null
   * @param  {Object} d     The target node
   */
  function zoom(event, d) {
    const focus0 = focus;

    focus = d;

    setPath(d);

    // Do nothing when the old is the new focus
    if (focus === focus0) {
      return;
    }

    if (d.parent == null) {
      $overviewButton.attr('disabled', 'true');
    } else {
      $overviewButton.attr('disabled', null);
    }

    // interpolates the Zoom from current focused node to target node d
    const zoomTransition = transition()
      .duration(event && event.altKey ? zoomDuration * 10 : zoomDuration)
      .tween('zoom', function () {
        const i = interpolateZoom(view, [focus.x, focus.y, focus.r * 2]);

        return function (t) {
          zoomTo(i(t));
        };
      });

    // Arranges which labels are shown
    zoomTransition.selectAll('g.label')
      .filter(function (label) {
        return label.parent === focus || this.style.display === 'inline';
      })
      .style('opacity', (label) => (label.parent === focus ? 1 : 0))
      .on('start', function (label) {
        if (label.parent === focus) {
          this.style.display = 'inline';
        }
      })
      .on('end', function (label) {
        if (label.parent !== focus) {
          this.style.display = 'none';
        }
      });
  }

  /**
   * Calculates the transformation and the size for each single node
   * @param  {Array} v The Array with the x and y position
   */
  function zoomTo(v) {
    const k = diameter / v[2];

    view = v;

    // The list and the diagram are two hierarchies over the same data, so they are
    // matched on the shared datum rather than on node identity.
    const focused = focus ? focus.data : null;

    // Set the active node element in the list by attaching the class 'active'
    nodelist
      .classed(activeClass, false)
      .filter((d) => d.data === focused)
      .classed(activeClass, true);

    // Set the active node by attaching the class 'active'
    node
      .classed(activeClass, false)
      .filter((d) => d.data === focused)
      .classed(activeClass, true);

    node.attr('transform', function (d) {
      return 'translate(' + (d.x - v[0]) * k + ',' + (d.y - v[1]) * k + ')';
    });

    circle.attr('r', (d) => d.r * k);
  }

  /**
   * Shows and hides the sidebar and handles the focus on the #search input field
   */
  function toggleSidebar() {
    $sb.classed(showClass, !$sb.classed(showClass));

    if (isSidebarOpen === false) {
      setSidebarContentHeight();
      $menubutton.classed('active', true);
      isSidebarOpen = true;
      window.setTimeout(function () {
        $sbSearchfield.node().focus();
      }, 300);
    } else {
      $menubutton.classed('active', false);
      isSidebarOpen = false;
      closeSettings();
      $sbSearchfield.node().blur();
    }
  }

  /**
   * Closes immediately the sidebar
   */
  function closeSidebar() {
    $menubutton.classed('active', false);
    $sb.classed(showClass, false);
    isSidebarOpen = false;
    $sbSearchfield.node().blur();
    closeSettings();
  }

  /**
   * Shows and hides the settings pane
   */
  function toggleSettings() {
    $settingsElement.classed(showClass, !$settingsElement.classed(showClass));
    $settingsButton.classed(activeClass, !$settingsButton.classed(activeClass));
    $sb.classed('visibleSettings', !$sb.classed('visibleSettings'));
  }

  /**
   * Closes the settings pane
   */
  function closeSettings() {
    $settingsElement.classed(showClass, false);
    $settingsButton.classed(activeClass, false);
  }

  /**
   * Handles the search input by giving a direct feedback. For this we have to handle every
   * single Element in the UI to visualize the feedback.
   * @param  {String} searchterm The string that holds the search term
   */
  function handleSearchInput(searchterm) {
    const needle = searchterm.toLowerCase();

    closeSettings();

    // First we have to filter the node list
    nodelist
      .classed(hideClass, true)
      .filter((d) => d.data.name.toLowerCase().indexOf(needle) > -1)
      .classed(hideClass, false);

    // Then we have to filter the nodes itself
    node
      .classed(hideClass, true)
      .filter((d) => d.data.name.toLowerCase().indexOf(needle) > -1)
      .classed(hideClass, false);

    // Handle the searchterm if it's not empty
    if (searchterm !== '') {
      $sbTreelist.select('svg')
        .style('display', 'none');
      // attach the searchterm to the searchterm element in the UI
      $searchterm
        .text(searchterm)
        .classed(showClass, true)
        .on('click', function () {
          $searchterm.classed(showClass, false);
          document.getElementById('search').value = '';
          nodelist.classed(hideClass, false);
          node.classed(hideClass, false);
          $sbTreelist.select('svg')
            .style('display', null);
        });
    } else { // hide the searchterm element (that enables fast deleting of the searchterm)
      $searchterm
        .classed(showClass, false);
      $sbTreelist.select('svg')
        .style('display', null);
    }
  }

  /**
   * Sets the zoom duration
   * @param  {int} duration The duration
   */
  function optionSetZoomDuration(duration) {
    zoomDuration = Number(duration);
    saveSetting('zoomDuration', zoomDuration);
  }

  /**
   * Hides or shows the visited nodes
   * @param  {boolean} hide Boolean that toggles the hiding option
   */
  function optionHideVisited(hide) {
    saveSetting('hideVisited', hide);
    select('body').classed('hide-visited', hide);
  }

  /**
   * Hides or shows the node labels
   * @param  {boolean} hide Boolean to hide or show the labels
   */
  function optionHideLabels(hide) {
    saveSetting('hideLabels', hide);
    select('body').classed('hide-labels', hide);
  }

  /**
   * Hides or shows the tooltips on mouseover, shows by default.
   * @param  {boolean} hide Boolean to hide or show the labels
   */
  function optionHideTooltips(hide) {
    saveSetting('disableTooltip', hide);
    select('body').classed('hide-tooltip', hide);

    if (hide) {
      tip.hide();
    }
  }

  /**
   * Action when user clicks on "Download"-button.
   * The original file was kept alongside the parsed tree, so this hands back exactly
   * what was dropped in — no server round trip.
   */
  function optionDownload() {
    // TextDecoder drops a leading byte order mark; restore it so the file that
    // comes back out is the one that went in.
    const xml = record.hasBom ? `\ufeff${record.xml}` : record.xml;
    const blob = new Blob([xml], { type: 'application/x-freemind' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = (record.name || 'mindmap') + '.mm';
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * Action when user clicks on "New"-Button
   */
  function optionNew() {
    onReset();
  }

  /**
   * Action when user clicks on "Delete"-Button.
   * Deleting is now irreversible — the Mind Map only exists in this browser — so the
   * button asks for a second click instead of removing it straight away.
   */
  let deleteArmed = null;

  function optionDelete() {
    if (deleteArmed === null) {
      $deleteButton.classed('armed', true).text('Really delete?');
      deleteArmed = window.setTimeout(disarmDelete, 4000);

      return;
    }

    disarmDelete();
    onDelete(record.id);
  }

  /** Puts the delete button back into its resting state. */
  function disarmDelete() {
    window.clearTimeout(deleteArmed);
    deleteArmed = null;
    $deleteButton.classed('armed', false).text('Delete');
  }

  /**
   * Registers every interaction by binding them on events.
   * @param  {Object} root All nodes (namely the root)
   */
  function registerInteractions(root) {
    /**
     * Window Arrangements
     */

    // Resizing the window
    select(window).on('resize.mindmap', function () {
      setSize();
      setSidebarContentHeight();

      // Rescale straight away instead of waiting for the next zoom.
      if (view) {
        zoomTo(view);
      }
    });

    /**
     * Basic Visualization interactions
     */

    // Zoom out when user clicks on container
    select('#' + container)
      .on('click', function (event) {
        zoom(event, root);
        closeSidebar();
      });

    // Zoom back to the overview
    $overviewButton
      .on('click', function (event) {
        zoom(event, root);
      });

    // Mouse Events on circles
    circle
      .on('click', function (event, d) {
        tip.hide();
        select(this).classed(visitedClass, true);

        if (focus !== d) {
          closeSidebar();
          zoom(event, d);
          event.stopPropagation();
        } else if (d.parent != null) {
          zoom(event, d.parent);
          event.stopPropagation();
        }
      })
      .on('mouseover', function (event, d) {
        tip.show(d.data.name, this);
      })
      .on('mouseout', function () {
        tip.hide();
      });

    /**
     * Sidebar interactions
     */

    // Open the sidebar
    $menubutton
      .on('click', function () {
        toggleSidebar();
      });

    // Mouse events on nodelist elements
    nodelist
      .on('click', function (event, d) {
        if (d.children) {
          const target = byData(d);

          if (target && focus !== target) {
            zoom(event, target);
            event.stopPropagation();
          }
        } else {
          const target = d.parent ? byData(d.parent) : null;

          if (target && focus !== target) {
            zoom(event, target);
            event.stopPropagation();
          }
        }
      })
      .on('mouseover', function (event, d) {
        node
          .filter((d2) => d2.data === d.data)
          .classed(hoverClass, true);
      })
      .on('mouseout', function (event, d) {
        node
          .filter((d2) => d2.data === d.data)
          .classed(hoverClass, false);
      });

    // Open the settings pane
    $settingsButton
      .on('click', function () {
        toggleSettings();
      });

    // Handle search inputs
    $sbSearchfield
      .on('input', function (event) {
        // First zoom out
        zoom(event, root);

        // then: handle the search input and its following actions
        handleSearchInput(this.value);
      });

    /**
     * Options
     */

    // Option: hide visited nodes
    $hideVisited
      .on('change', function () {
        optionHideVisited(this.checked);
      });

    // Option: hide labels
    $hideLabels
      .on('change', function () {
        optionHideLabels(this.checked);
      });

    // Option: hide tooltips
    $disableTooltips
      .on('change', function () {
        optionHideTooltips(this.checked);
      });

    // Option: set zoom duration
    $zoomDuration
      .on('input', function () {
        select('#zoomDurationOutput').text(this.value);
      })
      .on('change', function () {
        optionSetZoomDuration(this.value);
      });

    // Handling Download-button clicks
    $downloadButton
      .on('click', function () {
        optionDownload();
      });

    // Handling New-button clicks
    $newButton
      .on('click', function () {
        optionNew();
      });

    // Handling delete-button clicks
    $deleteButton
      .on('click', function () {
        optionDelete();
      });

    // Copying the permalink
    select('#shareURL')
      .on('focus', function () {
        this.setSelectionRange(0, this.value.length);
      });

    /**
     * Keyboard interactions
     */

    select('body').on('keydown.mindmap', function (event) {
      const typing = event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement;

      if (event.key === 'Escape') {
        event.preventDefault();

        if (isSidebarOpen) {
          closeSidebar();
        }
      } else if (event.key === 'f' && !typing && !isSidebarOpen) {
        // f key opens the sidebar and focuses the search input field
        event.preventDefault();
        toggleSidebar();
      }
    });
  }

  /**
   * Finds the diagram node that shows the same data as a tree list node.
   * @param  {Object} listNode The node from the tree list hierarchy
   * @return {Object|null}     The matching diagram node
   */
  function byData(listNode) {
    return nodesByData.get(listNode.data) ?? null;
  }

  /**
   * End of INTERACTION ACTION FUNCTIONS
   */

  /**
   * ARRANGEMENT FUNCTIONS
   */

  /**
   * Sets the size of the visualization and of every single UI element
   */
  function setSize() {
    // Disable overflow scrolling (hack)
    select('body').style('position', 'relative');
    // update variables
    width = document.getElementById(container).offsetWidth;
    height = document.getElementById(container).offsetHeight;
    diameter = getDiameter();

    // reset the sizes
    select('#' + container)
      .select('svg')
        .style('width', width + 'px')
        .style('height', height + 'px')
        .select('g')
          .attr('transform', 'translate(' + (width / 2) + ',' + ((height / 2) + (margin / 2)) + ')'); // centering

    // Apply overflow scrolling hack for iOS
    select('body').style('position', 'fixed');

    setSidebarContentHeight();
  }

  /**
   * Sets recursive the node path by using getParentPath function
   * @param {Object} d: the actual node
   */
  function setPath(d) {
    const pathContainer = select('#path .content');

    pathContainer.html('');
    pathContainer.append('span')
      .attr('class', activeClass)
      .text(d.data.name);

    // start the recursive call
    getParentPath(d, pathContainer);

    /**
     * gets recursively a clickable breadcrumb path from actual node to the root
     * @param  {Object} node:      the actual viewed node (depends on recursion state)
     * @param  {Object} container: the container element that holds the path.
     * @return {String}            exits the function call if no parent node was found
     *                             (that means it's the root).
     */
    function getParentPath(node_, container_) {
      if (node_.parent == null) {
        return;
      }

      const parent = node_.parent;

      container_.insert('span', ':first-child')
        .attr('class', 'divider');

      const label = ((parent.depth + 2) > focus.depth || parent.depth < 2)
        ? parent.data.name
        : '···';

      const button = container_.insert('button', ':first-child')
        .text(label)
        .on('click', function (event) {
          closeSidebar();
          zoom(event, parent);
        })
        .on('mouseover', function () {
          if (label === '···') {
            select(this).classed('show-tip', true);
          }

          circle
            .filter((d2) => d2 === parent)
            .classed(hoverClass, true);
        })
        .on('mouseout', function () {
          if (label === '···') {
            select(this).classed('show-tip', false);
          }

          circle
            .filter((d2) => d2 === parent)
            .classed(hoverClass, false);
        });

      button.append('span')
        .text(parent.data.name)
        .classed('path-tip', true)
        .attr('style', function () {
          return 'margin-left: -' +
            select(this).node().getBoundingClientRect().width / 2 + 'px';
        });

      getParentPath(parent, container_);
    }
  }

  /**
   * Sets the sidebar content height
   */
  function setSidebarContentHeight() {
    // Set nodelist height
    const listheight = (
      height -
        ($sb.select('header').node().getBoundingClientRect().height) -
        ($sb.select('.searchbar').node().getBoundingClientRect().height) -
        ($sb.select('footer').node().getBoundingClientRect().height)
    );

    $sb.select('.content').style('height', listheight + 'px');
    $sb.select('.scrollmask').style('height', listheight + 'px');
  }

  /**
   * End of ARRANGEMENT FUNCTIONS
   */

  /**
   * READ DATA AND BUILD VISUALIZATION
   */

  /* Variables */
  let focus;
  let view;
  let circle;
  let nodelist;
  let node;
  let nodesByData;
  let branchKey;

  /**
   * This is the init function. It brings the whole thing to life by calling every single needed function
   * in this too long script.
   *
   * Here's what it does:
   * 1) Building two hierarchies over the same data: one for the list, one for the diagram.
   * 2) Arrange the whole UI.
   * 3) Drawing the nodelist before focus will be drawn. This is needed because of the placeholders.
   * 4) Drawing the whole scene.
   * 5) Register interactions
   * 6) Zoom to root node
   * 7) Set option toggles and URL
   */
  function init() {
    // Work on a copy: the placeholders below must never reach the stored Mind Map.
    const data = structuredClone(record.tree);

    // The list hierarchy is captured first, so it never sees the placeholders. Both
    // hierarchies still point at the same data objects, which is how the two views
    // recognise each other's nodes.
    const listRoot = hierarchy(data);

    // One palette key per top-level branch, taken from the order in the file. Both
    // views read it from here: deriving it by counting during a traversal gave the
    // sidebar and the diagram different colours, because the diagram sorts its
    // children by size and the sidebar does not.
    branchKey = new Map([[listRoot.data, 0]]);
    (listRoot.children ?? []).forEach(function (child, index) {
      child.eachBefore((n) => branchKey.set(n.data, index + 1));
    });

    addPlaceholders(data);

    const root = hierarchy(data);

    // Node size by depth, summed into the parents — the d3 v3 layout did this via its
    // own value accessor. The root is given 0 instead of 1/0 to keep the sum finite.
    root.eachAfter(function (n) {
      const own = n.depth === 0 ? 0 : Math.pow(1 / n.depth, nodePow);

      n.value = own + (n.children
        ? n.children.reduce((sum, child) => sum + child.value, 0)
        : 0);
    });

    // Changing Sort
    // Source: http://stackoverflow.com/questions/20736876/controlling-order-of-circles-in-d3-circle-pack-layout-algorithm
    root.sort((a, b) => b.value - a.value);

    // Set sizes of the UI
    setSize();

    nodelist = drawNodeList(listRoot);

    /* Initialize the data */

    pack.size([diameter - margin, diameter - margin]);
    pack(root); // Packing every node into a circle packing layout

    // Set the maximum color domain dimension by recursively calculate it
    // This is needed to set the maximum level of interpolations
    colorgrey.domain([0, getDepth(record.tree)]);

    // Removing the placeholders
    removePlaceholders(root);

    const nodes = preorder(root);

    // Centering the one child nodes
    centerNodes(nodes);

    nodesByData = new Map(nodes.map((n) => [n.data, n]));

    focus = root; // Set the focus to the root node
    setPath(root);

    /* Building the visuals */

    circle = drawCircle(nodes);

    drawLabels(nodes, root);

    /* Initialize Interactions */

    // Register the nodes
    node = svg.selectAll('circle,g.label');

    registerInteractions(root);

    // Set initial zoom to root
    zoomTo([root.x, root.y, root.r * 2 + margin]);

    // Set options
    optionHideVisited($hideVisited.node().checked);
    optionHideLabels($hideLabels.node().checked);
    optionHideTooltips($disableTooltips.node().checked);

    // set the URL to the Mind Map permalink
    title = root.data.name + ' | ' + siteTitle;
    updateURL();
  }

  /**
   * End of READ DATA AND BUILD VISUALIZATION
   */

  /**
   * Tears the visualization down again, so another Mind Map can take its place.
   */
  function destroy() {
    disarmDelete();
    tip.destroy();

    select(window).on('resize.mindmap', null);
    select('body').on('keydown.mindmap', null);

    closeSidebar();

    $container.select('svg').remove();
    $sbTreelist.select('ul').remove();
    $sbTreelist.select('svg').remove();
    select('#path .content').html('');

    $sbSearchfield.node().value = '';
    $searchterm.classed(showClass, false);

    select('body').style('position', 'relative');
    document.title = siteTitle;
  }

  // First: Showing mindmap site by hiding upload site
  $upload.style('display', 'none');
  $mindmap.style('display', 'block');

  // Initialize everything
  init();

  /**
   * End of document
   */

  return { destroy };
}
