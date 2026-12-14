(() => {
  const preferenceKey = 'datavyx-clarity-consent';
  const banner = document.querySelector('#analytics-banner');
  const preferences = document.querySelector('#analytics-preferences');
  const allow = document.querySelector('#analytics-allow');
  const decline = document.querySelector('#analytics-decline');
  const status = document.querySelector('#analytics-status');
  if (!banner || !preferences || !allow || !decline || !status) return;

  const isPublicSite = ['datavyx.com', 'www.datavyx.com'].includes(location.hostname);
  let consent = null;
  let loaded = false;
  let stopSectionTracking;
  let returnFocus = document.getElementById(banner.dataset.initialReturnFocus) || preferences;
  try { consent = localStorage.getItem(preferenceKey); } catch { /* Ask on each visit if storage is unavailable. */ }

  const recordEvent = (name) => {
    if (consent !== 'granted') return;
    if (isPublicSite) window.clarity('event', name);
    else console.info(`Datavyx analytics preview: ${name}`);
  };

  const trackHomeSections = () => {
    if (!document.body.classList.contains('homepage')) return;
    const sectionIds = ['top', 'capabilities', 'how-it-works', 'examples', 'memory', 'connect', 'pricing', 'questions'];
    const sections = sectionIds.map((id) => ({
      id: id === 'top' ? 'hero' : id.replaceAll('-', '_'),
      element: document.querySelector(`main > section#${id}`),
      visibleSince: null,
      viewed: false,
      reachedEnd: false,
    }));
    if (sections.some(({ element }) => !element)) return;

    const dwellTime = 2000;
    const listeners = new AbortController();
    let allViewed = false;
    let frame;
    let timer;

    const measure = () => {
      frame = undefined;
      clearTimeout(timer);
      if (document.hidden) {
        for (const section of sections) section.visibleSince = null;
        return;
      }

      const now = performance.now();
      const viewportHeight = window.innerHeight;
      let nextCheck = Infinity;
      for (const section of sections) {
        const { top, bottom, height } = section.element.getBoundingClientRect();
        const visibleHeight = Math.min(bottom, viewportHeight) - Math.max(top, 0);
        const sufficientlyVisible = height > 0 && visibleHeight >= Math.min(height, viewportHeight) / 2;
        if (!section.viewed) {
          section.visibleSince = sufficientlyVisible ? section.visibleSince ?? now : null;
          if (section.visibleSince !== null) {
            const remaining = dwellTime - (now - section.visibleSince);
            if (remaining <= 0) {
              section.viewed = true;
              recordEvent(`home_${section.id}_viewed`);
            } else {
              nextCheck = Math.min(nextCheck, remaining);
            }
          }
        }
        if (section.viewed && !section.reachedEnd && bottom > 0 && bottom <= viewportHeight) {
          section.reachedEnd = true;
          recordEvent(`home_${section.id}_end_reached`);
        }
      }

      if (!allViewed && sections.every(({ viewed }) => viewed)) {
        allViewed = true;
        recordEvent('home_all_sections_viewed');
      }
      if (Number.isFinite(nextCheck)) timer = setTimeout(schedule, nextCheck);
    };

    const schedule = () => {
      if (frame === undefined) frame = requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', schedule, { passive: true, signal: listeners.signal });
    window.addEventListener('resize', schedule, { signal: listeners.signal });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearTimeout(timer);
        for (const section of sections) section.visibleSince = null;
      } else {
        schedule();
      }
    }, { signal: listeners.signal });
    const layout = new ResizeObserver(schedule);
    for (const { element } of sections) layout.observe(element);
    schedule();

    return () => {
      listeners.abort();
      layout.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  };

  const start = () => {
    if (loaded || stopSectionTracking) return;
    if (!isPublicSite) {
      stopSectionTracking = trackHomeSections();
      return;
    }
    loaded = true;
    // Queue the consent signal before loading the official project tag.
    window.clarity = window.clarity || function () {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    window.clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.clarity.ms/tag/zhvsyh2koe';
    tag.onerror = () => {
      stopSectionTracking?.();
      status.textContent = 'Analytics could not load. You can continue using the website.';
      console.warn('Datavyx: Clarity could not load.');
    };
    document.head.appendChild(tag);
    stopSectionTracking = trackHomeSections();
  };

  const choose = (value) => {
    consent = value;
    try { localStorage.setItem(preferenceKey, value); } catch { /* The choice still applies to this page. */ }
    banner.hidden = true;
    returnFocus.focus({ preventScroll: true });
    if (value === 'granted') {
      start();
      return;
    }
    stopSectionTracking?.();
    stopSectionTracking = undefined;
    if (loaded) {
      window.clarity('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
      // Clear Clarity's first-party cookies, then unload the running recorder.
      ['_clck', '_clsk'].forEach((name) => {
        const expired = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
        document.cookie = expired;
        document.cookie = `${expired}; Domain=${location.hostname}`;
        if (location.hostname.endsWith('.datavyx.com')) document.cookie = `${expired}; Domain=datavyx.com`;
      });
      location.reload();
    }
  };

  preferences.hidden = false;
  preferences.addEventListener('click', () => {
    returnFocus = preferences;
    banner.hidden = false;
    allow.focus();
  });
  allow.addEventListener('click', () => choose('granted'));
  decline.addEventListener('click', () => choose('denied'));
  banner.querySelector('a').addEventListener('click', () => {
    banner.hidden = true;
  });
  document.addEventListener('click', (event) => {
    if (consent !== 'granted') return;
    const target = event.target.closest('a, button');
    if (!target) return;
    let name;
    if (target.id === 'copy-mcp') name = 'copy_mcp_clicked';
    else if (target.matches('a[href="#connect"]')) name = 'connection_guide_clicked';
    else if (target.matches('.home-connect a[href="support.html"], .cta-action a[href^="mailto:"]')) name = 'connection_help_clicked';
    if (name) recordEvent(name);
  });

  if (consent === 'granted') start();
  else if (consent !== 'denied') banner.hidden = false;
})();
