/* Tabbed record selections and exclusive audio playback. */
(() => {
  const countLabel = document.getElementById('examples-recording-count');
  if (countLabel) {
    const count = document.querySelectorAll('.examples-grid .example-card audio').length;
    countLabel.textContent = `${count} ${count === 1 ? 'recording' : 'recordings'}`;
  }

  const cards = document.querySelectorAll('.example-card--tabbed');
  cards.forEach((card) => {
    const tabs = Array.from(card.querySelectorAll('[role="tab"]'));
    const activate = (tab, focus = false) => {
      tabs.forEach((t) => {
        const selected = t === tab;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
        if (panel) {
          if (!selected) panel.querySelectorAll('audio').forEach((audio) => audio.pause());
          panel.hidden = !selected;
        }
      });
      if (focus) tab.focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', (event) => {
        let next;
        if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (i + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        activate(tabs[next], true);
      });
    });
  });
  // Media play events do not bubble. Capture both the start request and
  // the point playback actually begins (including native media controls).
  const pauseOtherExamples = (event) => {
    const player = event.target;
    if (!(player instanceof HTMLAudioElement) || player.paused) return;
    document.querySelectorAll('audio').forEach((other) => {
      if (other !== player && !other.paused) other.pause();
    });
  };
  document.addEventListener('play', pauseOtherExamples, true);
  document.addEventListener('playing', pauseOtherExamples, true);
})();
