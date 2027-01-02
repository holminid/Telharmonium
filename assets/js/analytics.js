/* Aggregate site/audio metrics through GoatCounter's documented browser endpoint.
 * No tracker cookies, identifiers, query strings, media URLs, or external script.
 * The owner supplied this public collection endpoint; a blank value disables it. */
(() => {
  'use strict';
  const ENDPOINT = 'https://telharmonium.goatcounter.com/count';
  const PAGE = {
    '/': ['/', 'Product'],
    '/index.html': ['/', 'Product'],
    '/examples.html': ['/examples.html', 'Listening examples'],
    '/about.html': ['/about.html', 'About'],
  }[location.pathname];
  const HOSTS = new Set(['telharmonium.ca', 'www.telharmonium.ca']);
  const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.goatcounter\.com\/count$/.test(ENDPOINT) || !PAGE ||
      location.protocol !== 'https:' || !HOSTS.has(location.hostname) ||
      window.self !== window.top || navigator.webdriver || typeof window.Image !== 'function' ||
      navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || new URLSearchParams(location.search).get('analytics') === 'off') return;

  const CLICK_TITLES = {
    'inquiry-open': 'Discuss a project',
    'inquiry-email': 'Project inquiry email',
    'contact-email': 'Contact email',
    'demo-open': 'Interactive demo opened',
  };
  const DEMO_TITLES = Object.freeze({
    'demo-play-realtime': 'Interactive demo: real-time playback started',
    'demo-play-series': 'Interactive demo: time-series playback started',
    'demo-active-30s': 'Interactive demo: playback active 30 seconds',
    'demo-midi-export': 'Interactive demo: MIDI export requested',
  });
  const sent = new Set();
  const pendingPixels = new Set();
  const states = new Map();
  const FIRST_PLAY_SECONDS = 0.25;

  // Deliberately keep only HTTP(S) origin. Never send referrer path, query,
  // hash, username/password, non-web URL or same-site navigation.
  const externalReferrer = (() => {
    try {
      const url = new URL(document.referrer);
      if (!['http:', 'https:'].includes(url.protocol) || HOSTS.has(url.hostname) ||
          url.username || url.password || !url.hostname.includes('.') ||
          /\.(?:local|internal|test|invalid|example|onion)$/.test(url.hostname) ||
          /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) return '';
      return `${url.protocol}//${url.hostname}`;
    } catch (_) { return ''; }
  })();

  function count(path, title, event) {
    const key = `${event ? 'event' : 'page'}:${path}`;
    if (sent.has(key)) return;
    sent.add(key);
    // GoatCounter's /count browser endpoint supports these stable parameters.
    // rnd defeats caches, is random per request and ignored by the provider.
    const params = new URLSearchParams({p: path, t: title, rnd: Math.random().toString(36).slice(2, 10)});
    if (event) params.set('e', 'true');
    if (externalReferrer) params.set('r', externalReferrer);
    // GoatCounter's documented tracking pixel avoids incompatible fetch
    // transports. Anonymous CORS omits cross-origin credentials; explicit
    // no-referrer keeps the automatic HTTP Referer from bypassing sanitization.
    // Retain the unattached image until completion, without a fallback or retry
    // if the visitor's browser chooses to block it.
    let pixel;
    try {
      pixel = new window.Image();
      pixel.crossOrigin = 'anonymous';
      pixel.referrerPolicy = 'no-referrer';
      const finished = () => pendingPixels.delete(pixel);
      pixel.onload = finished;
      pixel.onerror = finished;
      pendingPixels.add(pixel);
      pixel.src = `${ENDPOINT}?${params}`;
    } catch (_) { if (pixel) pendingPixels.delete(pixel); }
  }

  // HTMLMediaElement.played is the browser's set of actually played time
  // ranges. Taking their union excludes seek gaps and repeated playback.
  function unionRanges(ranges, duration) {
    const valid = ranges.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
      .map(([a, b]) => [Math.max(0, Math.min(duration, a)), Math.max(0, Math.min(duration, b))])
      .filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const [a, b] of valid) {
      const last = out[out.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    }
    return out;
  }

  function observe(audio) {
    const id = audio.dataset.analyticsTrack;
    if (!id || !SLUG.test(id) || id.length > 80 || audio.seeking) return;
    const duration = audio.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    let state = states.get(id);
    if (!state) { state = {ranges: []}; states.set(id, state); }
    // Capture all ranges, including the final seconds of paused/ended audio.
    // Do not infer play from play events, duration, currentTime or preloads.
    const ranges = [];
    try {
      for (let i = 0; i < audio.played.length; i++) ranges.push([audio.played.start(i), audio.played.end(i)]);
    } catch (_) { return; }
    state.ranges = unionRanges(state.ranges.concat(ranges), duration);
    const seconds = state.ranges.reduce((sum, [a, b]) => sum + b - a, 0);
    if (seconds >= FIRST_PLAY_SECONDS) count(`audio-start-${id}`, `Audio started: ${id}`, true);
    if (seconds >= 30) count(`audio-30s-${id}`, `Audio 30 seconds covered: ${id}`, true);
    if (seconds >= 0.9 * duration) count(`audio-90pct-${id}`, `Audio 90% covered: ${id}`, true);
  }

  function inquiry(event) {
    // User-initiated clicks only, not scripts invoking click().
    if (!event.isTrusted || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target instanceof Element && event.target.closest('a[data-analytics-event],button[data-analytics-event]');
    if (!link) return;
    const id = link.dataset.analyticsEvent;
    if (id === 'demo-open' && (PAGE[0] !== '/' || event.type !== 'click' || link.getAttribute('aria-expanded') !== 'false')) return;
    if (Object.prototype.hasOwnProperty.call(CLICK_TITLES, id)) count(id, CLICK_TITLES[id], true);
  }

  let activated = false;
  function activate() {
    if (activated || document.prerendering || document.visibilityState === 'prerender' ||
        document.visibilityState === 'hidden') return;
    activated = true;
    count(PAGE[0], PAGE[1], false);
    // The identical named event on each page is deduplicated provider-side
    // across pages in its approximate visitor window. It is not a user ID.
    count('site-visit', 'Website visitor-window', true);
    document.addEventListener('click', inquiry, {capture: true, passive: true});
    document.addEventListener('auxclick', inquiry, {capture: true, passive: true});
    if (PAGE[0] === '/') document.addEventListener('telh-financial-activity', event => {
      const id = event.detail;
      if (document.visibilityState === 'visible' && Object.prototype.hasOwnProperty.call(DEMO_TITLES, id)) count(id, DEMO_TITLES[id], true);
    }, {passive: true});
    const players = Array.from(document.querySelectorAll('audio[data-analytics-track]'));
    for (const audio of players) {
      for (const type of ['playing', 'timeupdate', 'pause', 'ended', 'seeked', 'error']) {
        audio.addEventListener(type, () => observe(audio), {passive: true});
      }
      observe(audio);
    }
    window.addEventListener('pagehide', () => players.forEach(observe), {passive: true});
  }
  document.addEventListener('visibilitychange', activate, {passive: true});
  document.addEventListener('prerenderingchange', activate, {passive: true});
  activate();
})();
