/* Tab 7 - Signal flow graph examples (predict first, then reveal Mason's solution) */
(function (g) {
  'use strict';
  const CL = g.CL, { $ } = CL.ui;
  function init(root) {
    root.innerHTML = `
    <div class="section">
      <h2>Signal-flow-graph examples</h2>
      <p class="lead">Six graphs, from a single loop up to a three-path, five-loop stress test. For each one: <b>count the forward paths, loops and non-touching pairs yourself</b>, press Check, and only then read the full Mason solution. Open “Edit the graph” to change gains, or add a branch and see what happens.</p>
      <div class="sfgex"></div>
    </div>`;
    CL.ui.SFGLab($('.sfgex', root), { examples: CL.sfgExamples, initial: 'nontouch', quiz: true, editorTitle: 'Edit the graph or change the gains' });
  }
  CL.tabs.push({ id: 'sfg-examples', label: 'SFG examples', init });
})(typeof globalThis !== 'undefined' ? globalThis : this);
