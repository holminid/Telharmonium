/* Scoped conceptual model. Selection does not start playback or mutate a project. */
(() => {
  'use strict';
  const concepts = {
  "top-down": {
    "name": "Top-down",
    "description": "An intention, a constraint or a sense of the larger form guides local choices. A planned late arrival, for instance, can lead the composer to leave an earlier phrase unresolved."
  },
  "bottom-up": {
    "name": "Bottom-up",
    "description": "Something discovered in the material or heard in performance can change how the larger piece is conceived. A small figure might become the idea that holds a section together, or suggest a different place for that arrival."
  },
  "purpose": {
    "name": "Purpose and context",
    "description": "What the music is for and the circumstances in which it will be experienced. Purpose can establish requirements without prescribing a particular compositional intention."
  },
  "intention": {
    "name": "Compositional intention",
    "description": "What the composer seeks to accomplish musically. An intention can guide formal and technical decisions or emerge through discoveries made during composition. It can change as the work develops."
  },
  "gestalt": {
    "name": "Gestalt and form",
    "description": "The conception of the work as a musical whole, including its proportions, continuity, contrasts and perceived organisation. Local developments can change this conception, and formal requirements can guide local decisions."
  },
  "idea": {
    "name": "Musical idea",
    "description": "The evolving musical conception of a work. An idea can arise through exploration, formal decisions or listening at any point in the process. It is not a required starting point."
  },
  "knowledge": {
    "name": "Musical knowledge",
    "description": "Musical theory, historical practice and living traditions offer concepts, techniques, methods and approaches. They can help develop the material already at hand or suggest what to introduce next."
  },
  "technical": {
    "name": "Technical formulation",
    "description": "The compositional decisions through which musical relationships are established and developed, including harmony, counterpoint, rhythm, instrumentation and expression. Technical and phrase-level constraints may be an entry point before a musical idea or intention has been established."
  },
  "performance": {
    "name": "Performance and listening",
    "description": "What becomes apparent when the work is heard or performed can change its material, form or intention. Listening can include machine listening, and performance can involve software agents that act and respond to one another. Both can inform further composition."
  },
  "score": {
    "name": "Score and realization - The emerging Musical Solution Space",
    "description": "The score is the result of the compositional process: an editable, symbolic work that can be performed as written or realized in different ways. A realization can also reveal something worth revising."
  },
  "memory": {
    "name": "Musical memory",
    "description": "What has already been heard or established in the music shapes how a return is recognised and what is expected next. Memory connects recurrence, transformation and foreshadowing across passages."
  },
  "problem-space": {
    "name": "Problem Space",
    "description": "What are the constraints of the brief? The purpose, setting and available performers can set requirements before an idea emerges. For example, the music might need to reach a cadence at a scene change, while the melody and instrumentation leading up to it are still open."
  },
  "opportunity-space": {
    "name": "Opportunity Space",
    "description": "Existing musical knowledge and the work’s developing material displays viable relationships, alternatives and developments. Listening can reveal a possibility that changes what needs to be held fixed or left open. This is a way to focus on musical possibilities worth trying, without prescribing where to start."
  },
  "world-model": {
    "name": "Musical World Model",
    "description": "The model relates musical knowledge to the material at hand, the setting and how the music is heard and felt. It helps reason about what can change while retaining the music’s identity."
  }
};
  document.querySelectorAll('[data-thc-model]').forEach((root, index) => {
    if (root.dataset.thcReady === 'true') return;
    const buttons = Array.from(root.querySelectorAll('[data-thc-node]'));
    const panel = root.querySelector('[data-thc-detail]');
    const title = root.querySelector('[data-thc-name]');
    const description = root.querySelector('[data-thc-description]');
    const map = root.querySelector('[data-thc-map]');
    const hint = root.querySelector('[data-thc-hint]') ||
      (root.previousElementSibling?.matches('[data-thc-hint]') ? root.previousElementSibling : null);
    const fallback = root.querySelector('[data-thc-fallback]');
    const lenses = root.querySelector('[data-thc-lenses]');
    if (!panel || !title || !description || !map || !hint || !fallback || !lenses) return;
    if (buttons.length !== Object.keys(concepts).length ||
        new Set(buttons.map(button => button.dataset.thcNode)).size !== buttons.length ||
        buttons.some(button => !Object.prototype.hasOwnProperty.call(concepts, button.dataset.thcNode))) return;
    // Per-instance IDs avoid collisions when the component is reused.
    const prefix = 'thc-model-' + (index + 1);
    panel.id = prefix + '-detail';
    root.querySelectorAll('[data-thc-marker]').forEach(marker => {
      marker.id = prefix + '-' + marker.dataset.thcMarker;
    });
    const traces = {};
    let traceAnimations = [];
    root.querySelectorAll('[data-thc-arrow]').forEach(path => {
      const direction = path.dataset.thcArrow;
      path.setAttribute('marker-end', 'url(#' + prefix + '-' + direction + ')');
      const trace = map.querySelector('[data-thc-trace="' + direction + '"]');
      if (trace) {
        trace.setAttribute('d', path.getAttribute('d'));
        traces[direction === 'td' ? 'top-down' : 'bottom-up'] = {trace, path};
      }
    });
    function animateDirection(key) {
      traceAnimations.forEach(animation => animation.cancel());
      traceAnimations = [];
      const direction = traces[key];
      if (document.body.dataset.demoOpen === 'true' || !direction?.trace.animate || window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;
      const {trace, path} = direction;
      const timing = {duration: 1200, easing: 'linear'};
      traceAnimations = [trace.animate([
        {opacity: 0, strokeDashoffset: '0px'},
        {opacity: 1, strokeDashoffset: '-8px', offset: 0.125},
        {opacity: 1, strokeDashoffset: '-48px', offset: 0.75},
        {opacity: 0, strokeDashoffset: '-64px'}
      ], timing), path.animate([
        {opacity: 1}, {opacity: 0.32, offset: 0.125},
        {opacity: 0.32, offset: 0.75}, {opacity: 1}
      ], timing)];
    }
    function select(key) {
      if (!Object.prototype.hasOwnProperty.call(concepts, key)) return;
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.thcNode === key));
      }
      animateDirection(key);
      title.textContent = concepts[key].name;
      description.textContent = concepts[key].description;
      // Do not move focus, start audio, navigate, or mutate the musical project.
    }
    for (const button of buttons) {
      button.setAttribute('aria-controls', panel.id);
      // Native buttons support Enter, Space, touch and pointer input.
      button.addEventListener('click', () => select(button.dataset.thcNode));
    }
    // Size the grid to the longest explanation at the current width without exposing extra content.
    const measures = document.createDocumentFragment();
    for (const concept of Object.values(concepts)) {
      const measurement = document.createElement('div');
      measurement.className = 'thc-detail-measure';
      measurement.setAttribute('aria-hidden', 'true');
      const heading = document.createElement('h3');
      const copy = document.createElement('p');
      heading.textContent = concept.name;
      copy.textContent = concept.description;
      measurement.append(heading, copy);
      measures.append(measurement);
    }
    panel.append(measures);
    select('idea');
    fallback.hidden = true;
    map.hidden = hint.hidden = panel.hidden = lenses.hidden = false;
    root.dataset.thcReady = 'true';
  });
})();
