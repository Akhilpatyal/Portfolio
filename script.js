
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
        if (!project.matches(':hover') && !project.contains(document.activeElement)) return;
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
      // The preview card is pointer-transparent on desktop so it cannot steal
      // hover from the row beneath it, so the row drives the preview.
      project.addEventListener('pointerenter', requestPagePreview);
      project.addEventListener('pointerleave', stopPagePreview);
      project.addEventListener('focusin', requestPagePreview);
      project.addEventListener('focusout', stopPagePreview);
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

  // Work index: the preview card tracks the pointer, clamped so it never
  // leaves the list. Keyboard focus parks it beside the focused row instead.
  // The transform is set here rather than in CSS because GSAP leaves an inline
  // transform on each row, which makes the row — not .work-index — the
  // containing block; measuring against the card's real offsetParent is
  // correct either way.
  const workIndex = document.querySelector('.work-index');
  if (workIndex) {
    const fine = window.matchMedia('(hover: hover) and (min-width: 1001px)');
    const place = (card, clientX, clientY) => {
      const parent = card.offsetParent || workIndex;
      const parentBox = parent.getBoundingClientRect();
      const indexBox = workIndex.getBoundingClientRect();
      const halfWidth = card.offsetWidth / 2;
      const halfHeight = card.offsetHeight / 2;
      const x = Math.min(
        Math.max(clientX, indexBox.left + halfWidth + 10),
        Math.max(indexBox.left + halfWidth + 10, indexBox.right - halfWidth - 10),
      );
      const y = Math.min(
        Math.max(clientY, indexBox.top + halfHeight + 10),
        Math.max(indexBox.top + halfHeight + 10, indexBox.bottom - halfHeight - 10),
      );
      card.style.transform = `translate3d(${x - parentBox.left - halfWidth}px, ${y - parentBox.top - halfHeight}px, 0)`;
    };
    workIndex.querySelectorAll('.project').forEach((row) => {
      const card = row.querySelector('.project__visual');
      if (!card) return;
      let frame = 0;
      let nextX = 0;
      let nextY = 0;
      let lastX = null;
      let settle = 0;
      // Swing the card into the direction of travel and let it fall back level
      // once the pointer stops, so it trails the cursor instead of pinning to it.
      const flush = () => {
        frame = 0;
        if (lastX !== null) {
          const swing = Math.max(-13, Math.min(13, (nextX - lastX) * 0.55));
          card.style.rotate = `${swing.toFixed(2)}deg`;
          window.clearTimeout(settle);
          settle = window.setTimeout(() => { card.style.rotate = '0deg'; }, 110);
        }
        lastX = nextX;
        place(card, nextX, nextY);
      };
      const queue = (clientX, clientY) => {
        if (!fine.matches) return;
        nextX = clientX;
        nextY = clientY;
        if (!frame) frame = window.requestAnimationFrame(flush);
      };
      row.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse') return;
        lastX = null;
        card.style.rotate = '0deg';
        place(card, event.clientX, event.clientY);
      });
      row.addEventListener('pointerleave', () => {
        window.clearTimeout(settle);
        lastX = null;
        card.style.rotate = '0deg';
      });
      row.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'mouse') queue(event.clientX, event.clientY);
      });
      row.addEventListener('focusin', () => {
        if (!fine.matches) return;
        const box = row.getBoundingClientRect();
        // Park it over the empty middle of the row, so it never covers the
        // link that just took focus.
        place(card, box.left + box.width * 0.5, box.top + box.height / 2);
      });
    });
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



