
(() => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shell = document.querySelector('.site-shell');
  const typewriter = document.querySelector('[data-typewriter]');
  const typewriterPhrases = ['Digital Experiences', 'Web Experiences', 'Scalable Products', 'Creative Interfaces'];
  let typewriterPhraseIndex = 0;
  let typewriterTimer = null;
  let typewriterStarted = false;

  // Keep project assets and destinations editable in each article's data attributes.
  document.querySelectorAll('.project[data-project]').forEach((project) => {
    const title = project.querySelector('h3');
    const description = project.querySelector('.project__description');
    const technologies = project.querySelector('.project__technologies');
    if (title) title.textContent = project.dataset.project;
    if (description && project.dataset.description) description.textContent = project.dataset.description;
    if (technologies && project.dataset.technologies) {
      technologies.textContent = project.dataset.technologies.split(',').map((technology) => technology.trim()).join(' · ');
    }
    let visual = project.querySelector('.project__visual');
    const liveUrl = project.dataset.liveUrl?.trim();
    if (visual && liveUrl) {
      const projectLink = document.createElement('a');
      projectLink.className = visual.className;
      projectLink.href = liveUrl;
      projectLink.target = '_blank';
      projectLink.rel = 'noreferrer';
      projectLink.setAttribute('aria-label', `Open ${project.dataset.project} live preview`);
      while (visual.firstChild) projectLink.append(visual.firstChild);
      visual.replaceWith(projectLink);
      visual = projectLink;
    }
    const imagePath = project.dataset.image?.trim();
    if (visual && imagePath) {
      const image = document.createElement('img');
      image.className = 'project-image';
      image.decoding = "async";
      image.alt = `${project.dataset.project} project preview`;
      image.loading = 'lazy';
      image.src = imagePath;
      visual.prepend(image);
      visual.classList.add('has-image');
      visual.setAttribute('aria-label', `${project.dataset.project} project preview`);
      visual.querySelector('.project-preview-fallback')?.remove();
    }

    if (visual?.classList.contains('project-site-preview')) {
      const startPagePreview = () => {
        if (!visual.matches(':hover') && !project.classList.contains('is-active')) return;
        const image = visual.querySelector('.project-image');
        if (!image?.naturalHeight) return;
        const travel = Math.max(0, image.getBoundingClientRect().height - visual.getBoundingClientRect().height);
        if (travel < 1) return;
        visual.style.setProperty('--preview-shift', `${-travel}px`);
        visual.style.setProperty('--preview-duration', `${Math.max(9, Math.min(28, travel / 105))}s`);
        visual.classList.add('is-scrolling');
      };
      const stopPagePreview = () => visual.classList.remove('is-scrolling');
      const requestPagePreview = () => {
        const image = visual.querySelector('.project-image');
        if (image?.complete) startPagePreview();
        else image?.addEventListener('load', startPagePreview, { once: true });
      };
      visual.addEventListener('pointerenter', requestPagePreview);
      visual.addEventListener('pointerleave', stopPagePreview);
      visual.addEventListener('focusin', requestPagePreview);
      visual.addEventListener('focusout', stopPagePreview);
      project.addEventListener('project:activate', requestPagePreview);
      project.addEventListener('project:deactivate', stopPagePreview);
    }

    const links = project.querySelector('.project__links');
    if (!links) return;
    links.replaceChildren();
    [
      ['data-case-study-url', 'Case study'],
      ['data-live-url', 'Live preview'],
    ].forEach(([field, label]) => {
      const url = project.dataset[field.replace('data-', '').replace(/-([a-z])/g, (_, char) => char.toUpperCase())]?.trim();
      if (!url) return;
      const item = document.createElement('a');
      item.href = url;
      item.target = '_blank';
      item.rel = 'noreferrer';
      item.innerHTML = `${label} <span aria-hidden="true">↗</span>`;
      links.append(item);
    });
    if (!links.children.length) links.remove();
  });

  // Work: a draggable 3D gallery. Points sit on a Fibonacci sphere; each frame
  // they are rotated, projected, and written to the tile as a flat translate +
  // scale, so tiles always face the viewer while the cloud spins behind them.
  const globe = document.querySelector('.work-globe');
  if (globe && !prefersReduced) {
    const tiles = [...globe.querySelectorAll('.project')]
      .map((article) => ({ article, visual: article.querySelector('.project__visual') }))
      .filter((tile) => tile.visual);
    const count = tiles.length;
    const GOLDEN = Math.PI * (1 + Math.sqrt(5));
    const points = tiles.map((_, i) => {
      const y = 1 - ((i + 0.5) * 2) / count;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = GOLDEN * i;
      return { x: Math.cos(theta) * ring, y, z: Math.sin(theta) * ring };
    });

    const IDLE_SPIN = 0.0024;
    let rotX = -0.12;
    let rotY = 0;
    let velX = 0;
    let velY = 0;
    let radius = 260;
    let perspective = 1000;
    let dragging = false;
    let paused = false;
    let lastX = 0;
    let lastY = 0;
    let travelled = 0;
    let aim = null;
    let running = false;

    const enabled = () => window.matchMedia('(min-width: 1024px)').matches;

    const READOUT = 168;
    let centreY = 0;
    let radiusX = 300;
    let radiusY = 200;
    // An ellipsoid rather than a sphere: the section is far wider than it is
    // tall, and a sphere sized to fit the height leaves the width empty.
    const measure = () => {
      const w = globe.clientWidth;
      const h = globe.clientHeight;
      const tileW = tiles[0].visual.offsetWidth || 210;
      const tileH = tiles[0].visual.offsetHeight || 150;
      centreY = (h - READOUT) / 2;
      // Room for half a tile at every extreme, so nothing clips out of the
      // section or slides under the fixed header.
      perspective = Math.max(900, w * 0.8);
      // Perspective magnifies the near side, so the radius that fits must be
      // solved against the largest scale it will produce, not against 1.
      // Three passes is plenty for this to settle.
      for (let pass = 0; pass < 3; pass += 1) {
        const peak = perspective / Math.max(1, perspective - (radiusX + radiusY) / 2);
        radiusX = Math.max(130, Math.min((w * 0.5) / peak - tileW * 0.55, 460));
        radiusY = Math.max(100, Math.min(centreY / peak - tileH * 0.55, 300));
      }
      radius = (radiusX + radiusY) / 2;
    };

    const render = () => {
      const cy = Math.cos(rotY);
      const sy = Math.sin(rotY);
      const cx = Math.cos(rotX);
      const sx = Math.sin(rotX);
      tiles.forEach((tile, i) => {
        const p = points[i];
        const x = p.x * cy + p.z * sy;
        const zy = p.z * cy - p.x * sy;
        const y = p.y * cx - zy * sx;
        const z = p.y * sx + zy * cx;
        const depth = z * radius;
        const scale = perspective / (perspective - depth);
        tile.visual.style.transform =
          `translate3d(${(x * radiusX * scale).toFixed(1)}px, ${(centreY + y * radiusY * scale).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        tile.visual.style.opacity = (0.32 + 0.68 * ((z + 1) / 2)).toFixed(3);
        tile.visual.style.zIndex = String(500 + Math.round(depth));
      });
    };

    const tick = () => {
      if (!running) return;
      if (aim) {
        rotY += (aim.y - rotY) * 0.12;
        rotX += (aim.x - rotX) * 0.12;
        if (Math.abs(aim.y - rotY) < 0.002 && Math.abs(aim.x - rotX) < 0.002) aim = null;
      } else if (!dragging) {
        rotY += velY + (paused ? 0 : IDLE_SPIN);
        rotX += velX;
        velY *= 0.94;
        velX *= 0.9;
      }
      rotX = Math.max(-0.62, Math.min(0.62, rotX));
      render();
      window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || !enabled()) return;
      running = true;
      measure();
      window.requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      tiles.forEach((tile) => {
        tile.visual.style.transform = '';
        tile.visual.style.opacity = '';
        tile.visual.style.zIndex = '';
      });
    };

    // Turn the sphere so a given tile faces the viewer (used by keyboard focus).
    const faceTile = (i) => {
      const p = points[i];
      const flat = Math.sqrt(p.x * p.x + p.z * p.z);
      aim = { y: -Math.atan2(p.x, p.z), x: Math.atan2(p.y, flat || 1e-6) };
    };

    const setActive = (tile) => {
      tiles.forEach((other) => {
        const on = other === tile;
        if (other.article.classList.contains('is-active') === on) return;
        other.article.classList.toggle('is-active', on);
        other.article.dispatchEvent(new CustomEvent(on ? 'project:activate' : 'project:deactivate'));
      });
      paused = Boolean(tile);
      globe.classList.toggle('has-active', Boolean(tile));
    };

    tiles.forEach((tile, i) => {
      tile.visual.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'mouse' && enabled()) setActive(tile);
      });
      tile.visual.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'mouse' && enabled()) setActive(null);
      });
      tile.visual.addEventListener('focusin', () => {
        if (!enabled()) return;
        setActive(tile);
        faceTile(i);
      });
      tile.visual.addEventListener('blur', () => { if (enabled()) setActive(null); }, true);
      // A drag that ends on a tile must not also open the project.
      tile.visual.addEventListener('click', (event) => {
        if (travelled > 9) { event.preventDefault(); event.stopPropagation(); }
      });
    });

    globe.addEventListener('pointerdown', (event) => {
      if (!enabled() || event.button) return;
      dragging = true;
      travelled = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      aim = null;
      globe.classList.add('is-dragging');
      globe.setPointerCapture?.(event.pointerId);
    });
    globe.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      travelled += Math.abs(dx) + Math.abs(dy);
      rotY += dx * 0.0052;
      rotX += dy * 0.0032;
      velY = dx * 0.0052;
      velX = dy * 0.0032;
    });
    const endDrag = (event) => {
      if (!dragging) return;
      dragging = false;
      globe.classList.remove('is-dragging');
      globe.releasePointerCapture?.(event.pointerId);
      window.setTimeout(() => { travelled = 0; }, 0);
    };
    globe.addEventListener('pointerup', endDrag);
    globe.addEventListener('pointercancel', endDrag);

    const sync = () => {
      if (enabled()) { measure(); start(); } else { stop(); }
    };
    window.addEventListener('resize', sync);
    sync();
  }

  function startTypewriter() {
    if (!typewriter || prefersReduced || typewriterStarted) return;
    typewriterStarted = true;

    const eraseCharacter = () => {
      typewriter.textContent = typewriter.textContent.slice(0, -1);
      if (typewriter.textContent.length > 0) {
        typewriterTimer = window.setTimeout(eraseCharacter, 48);
        return;
      }
      typewriterPhraseIndex = (typewriterPhraseIndex + 1) % typewriterPhrases.length;
      typewriterTimer = window.setTimeout(typeCharacter, 260);
    };

    const typeCharacter = () => {
      const phrase = typewriterPhrases[typewriterPhraseIndex];
      typewriter.textContent = phrase.slice(0, typewriter.textContent.length + 1);
      if (typewriter.textContent.length < phrase.length) {
        typewriterTimer = window.setTimeout(typeCharacter, 82);
        return;
      }
      typewriterTimer = window.setTimeout(eraseCharacter, 1450);
    };

    // The initial phrase is already in the HTML so it remains readable before JS runs.
    typewriterTimer = window.setTimeout(eraseCharacter, 1450);
  }

  const stopTypewriter = () => {
    window.clearTimeout(typewriterTimer);
    typewriterTimer = null;
    typewriterStarted = false;
  };
  window.addEventListener('pagehide', stopTypewriter);
  window.addEventListener('pageshow', () => {
    if (shell.classList.contains('is-visible')) startTypewriter();
  });

  function animateHero() {
    if (prefersReduced || !window.gsap) return;
    if (window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.to('.hero__title', { yPercent: 12, scale: .93, opacity: .28, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.utils.toArray('.section-kicker, .display-heading, .about__copy, .expertise-item, .project, .certificate-card, .certificates__intro, .timeline-item, .contact__main').forEach((el) => {
        gsap.from(el, { y: 28, opacity: 0, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      });
      // Hero sits flat against the top of the page; its bottom corners round
      // off as you scroll away from it. CSS keeps the full radius as the
      // default, so no-JS and reduced-motion visitors still get the shape.
      const heroEl = document.querySelector('.hero');
      if (heroEl) {
        const fullRadius = () => Math.min(120, Math.max(40, window.innerWidth * 0.07));
        const grow = { t: 0 };
        const paint = () => heroEl.style.setProperty('--hero-radius', (grow.t * fullRadius()).toFixed(1) + 'px');
        paint();
        gsap.to(grow, {
          t: 1,
          ease: 'none',
          onUpdate: paint,
          scrollTrigger: { trigger: '.hero', start: 'top top', end: '45% top', scrub: .5 },
        });
      }
      gsap.to('.timeline__line i', { height: '100%', ease: 'none', scrollTrigger: { trigger: '.timeline', start: 'top 72%', end: 'bottom 65%', scrub: true } });
      gsap.utils.toArray('.project__visual').forEach((visual) => {
        gsap.fromTo(visual, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)', duration: .9, ease: 'power3.out', scrollTrigger: { trigger: visual, start: 'top 88%', once: true } });
      });
    }
  }

  startTypewriter();

  // Native links work immediately, including while the motion bundle loads.
  if (!prefersReduced) {
    const intent = new AbortController();
    const enableMotion = async () => {
      intent.abort();
      const { gsap, ScrollTrigger, Lenis } = await import('./src/motion.js');
      Object.assign(window, { gsap, ScrollTrigger });
      animateHero();
      const lenis = new Lenis({ duration: 1.05, smoothWheel: true, wheelMultiplier: .9 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
      window.addEventListener('resize', () => ScrollTrigger.refresh());
      document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (event) => {
          const target = document.getElementById(link.hash.slice(1));
          if (!target || event.defaultPrevented) return;
          event.preventDefault();
          lenis.scrollTo(target, { offset: -65 });
        });
      });
    };
    for (const event of ['pointerdown', 'wheel', 'keydown', 'scroll']) {
      window.addEventListener(event, enableMotion, { passive: true, signal: intent.signal });
    }
  }

  const menuButton = document.querySelector('.menu-toggle');
  const mobileMenu = document.querySelector('.mobile-menu');
  const menuCloseButton = document.querySelector('.mobile-menu__close');
  const toggleMenu = (open) => {
    const wasOpen = menuButton?.getAttribute('aria-expanded') === 'true';
    menuButton?.setAttribute('aria-expanded', String(open));
    menuButton?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileMenu?.classList.toggle('is-open', open);
    mobileMenu?.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
    if (open && window.gsap && !prefersReduced) gsap.fromTo('.mobile-menu nav a', { x: -16, opacity: 0 }, { x: 0, opacity: 1, duration: .45, stagger: .07, delay: .18, ease: 'power3.out' });
    if (open) menuCloseButton?.focus({ preventScroll: true });
    else if (wasOpen) menuButton?.focus({ preventScroll: true });
  };
  menuButton?.addEventListener('click', () => toggleMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  menuCloseButton?.addEventListener('click', () => toggleMenu(false));
  mobileMenu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => toggleMenu(false)));
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') toggleMenu(false); });

  // Certificate viewer: gather light particles, then reveal the original file in place.
  const certificateViewer = document.querySelector('.certificate-viewer');
  const certificateContent = certificateViewer?.querySelector('.certificate-viewer__content');
  const certificateParticles = certificateViewer?.querySelector('.certificate-viewer__particles');
  const certificateCaption = certificateViewer?.querySelector('.certificate-viewer__caption');
  const certificateClose = certificateViewer?.querySelector('.certificate-viewer__close');
  let previousCertificateTrigger = null;
  let particleTween = null;
  const closeCertificate = () => {
    if (!certificateViewer?.classList.contains('is-open')) return;
    particleTween?.kill();
    certificateViewer.classList.remove('is-revealed');
    certificateViewer.classList.remove('is-open');
    certificateViewer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('certificate-open');
    window.setTimeout(() => { if (!certificateViewer.classList.contains('is-open')) certificateContent.replaceChildren(); }, 350);
    previousCertificateTrigger?.focus({ preventScroll: true });
  };
  document.querySelectorAll('[data-certificate]').forEach((card) => {
    card.addEventListener('click', (event) => {
      event.preventDefault();
      previousCertificateTrigger = card;
      const file = card.dataset.certificate;
      const title = card.querySelector('h3')?.textContent || 'Certificate';
      certificateContent.replaceChildren();
      if (file.toLowerCase().endsWith('.pdf')) {
        const frame = document.createElement('iframe');
        frame.src = `${card.href}#toolbar=0&navpanes=0&view=FitH`;
        frame.title = title;
        certificateContent.append(frame);
      } else {
        const image = document.createElement('img');
        image.src = card.href;
        image.alt = title;
        certificateContent.append(image);
      }
      certificateCaption.textContent = title;
      certificateViewer.classList.add('is-open');
      certificateViewer.classList.remove('is-revealed');
      certificateViewer.setAttribute('aria-hidden', 'false');
      document.body.classList.add('certificate-open');
      certificateClose.focus({ preventScroll: true });
      certificateParticles.replaceChildren();
      if (!prefersReduced && window.gsap) {
        const fragments = [];
        for (let i = 0; i < 48; i += 1) {
          const dot = document.createElement('i');
          const angle = Math.random() * Math.PI * 2;
          const radius = 100 + Math.random() * Math.max(window.innerWidth, window.innerHeight) * .55;
          dot.dataset.x = String(Math.cos(angle) * radius);
          dot.dataset.y = String(Math.sin(angle) * radius);
          certificateParticles.append(dot);
          fragments.push(dot);
        }
        particleTween?.kill();
        particleTween = gsap.to(fragments, { x: 0, y: 0, scale: 1.5, opacity: 1, duration: .72, stagger: .008, ease: 'power3.in', onComplete: () => {
          gsap.to(fragments, { opacity: 0, scale: 0, duration: .18, onComplete: () => certificateViewer.classList.add('is-revealed') });
        } });
        fragments.forEach((dot) => gsap.set(dot, { x: dot.dataset.x, y: dot.dataset.y, scale: .6 }));
      } else certificateViewer.classList.add('is-revealed');
    });
  });
  certificateClose?.addEventListener('click', closeCertificate);
  certificateViewer?.addEventListener('click', (event) => { if (event.target === certificateViewer) closeCertificate(); });
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeCertificate(); });

  const header = document.querySelector('.site-header');
  const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 20);
  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader();

  // Magnetic button response is desktop-only.
  if (!prefersReduced && matchMedia('(pointer:fine)').matches) {
    document.querySelectorAll('.magnetic').forEach((button) => {
      button.addEventListener('pointermove', (event) => {
        const rect = button.getBoundingClientRect();
        const dx = event.clientX - rect.left - rect.width / 2;
        const dy = event.clientY - rect.top - rect.height / 2;
        button.style.transform = `translate(${dx * .08}px, ${dy * .12}px)`;
      });
      button.addEventListener('pointerleave', () => { button.style.transform = ''; });
    });
    const cursor = document.querySelector('.custom-cursor');
    window.addEventListener('pointermove', (event) => {
      if (!cursor) return;
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
    }, { passive: true });
    document.querySelectorAll('.project__visual[href]').forEach((visual) => {
      visual.addEventListener('pointerenter', () => cursor?.classList.add('is-active'));
      visual.addEventListener('pointerleave', () => cursor?.classList.remove('is-active'));
    });
  }

  // Give the contact profile tiles a restrained pointer-follow tilt.
  const profileCards = document.querySelectorAll('[data-profile-card]');
  if (window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
    profileCards.forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
        card.style.setProperty('--card-rotate-y', `${(x - .5) * 10}deg`);
        card.style.setProperty('--card-rotate-x', `${(.5 - y) * 8}deg`);
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--card-rotate-x', '0deg');
        card.style.setProperty('--card-rotate-y', '0deg');
      });
    });
  }

  window.addEventListener('load', () => {
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }, { once: true });
})();



