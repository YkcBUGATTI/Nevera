/* ==========================================================================
   Rimac Nevera & Nevera R · Main Experience Controller
   Polarity Header, Stage Switchers, GPU Parallax, Counters, Carousel & Specs
   ========================================================================== */
(function () {
  'use strict';

  var isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. Preloader quick dismiss */
  var preloader = document.getElementById('preloader');
  function hidePreloader() {
    if (preloader) preloader.classList.add('is-done');
  }
  window.addEventListener('load', function () { setTimeout(hidePreloader, 120); });
  setTimeout(hidePreloader, 480);

  /* 2. Fullscreen Index Overlay */
  var menuBtn = document.getElementById('menuBtn');
  var closeMenuBtn = document.getElementById('closeMenuBtn');
  var indexOverlay = document.getElementById('indexOverlay');

  function openMenu() {
    if (!indexOverlay) return;
    indexOverlay.hidden = false;
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
  }

  function closeMenu() {
    if (!indexOverlay) return;
    indexOverlay.hidden = true;
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }

  if (menuBtn) menuBtn.addEventListener('click', openMenu);
  if (closeMenuBtn) closeMenuBtn.addEventListener('click', closeMenu);
  if (indexOverlay) {
    indexOverlay.querySelectorAll('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });
  }

  /* 3. Polarity-Aware Fixed Header + Scroll Progress */
  var header = document.getElementById('siteHeader');
  var headerSecLabel = document.getElementById('headerSecLabel');
  var progressBar = document.getElementById('headerProgressBar');
  var sections = Array.from(document.querySelectorAll('main > section[id]'));

  var SECTION_NAMES = isEn
    ? {
        hero: '00 · PROLOGUE',
        manifesto: '01 · MANIFESTO',
        design: '02 · DESIGN',
        'torque-lab': '03 · R-AWTV LAB',
        records: '04 · 23 RECORDS',
        'nevera-r': '05 · NEVERA R',
        craft: '06 · CROATIA',
        specs: '07 · SPECS'
      }
    : {
        hero: '00 · 序幕',
        manifesto: '01 · 车库源起',
        design: '02 · 气动造型',
        'torque-lab': '03 · 四电机实验台',
        records: '04 · 帕彭堡纪录',
        'nevera-r': '05 · NEVERA R',
        craft: '06 · 克罗地亚制造',
        specs: '07 · 技术规格'
      };

  var parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));
  var scrollTicking = false;

  function onScrollFrame() {
    scrollTicking = false;
    var scrollY = window.scrollY || window.pageYOffset;
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var pct = Math.min(100, Math.max(0, (scrollY / docH) * 100));

    if (progressBar) progressBar.style.width = pct.toFixed(2) + '%';

    if (header) {
      var heroEl = document.getElementById('hero');
      var heroH = heroEl ? heroEl.offsetHeight : 560;
      header.classList.toggle('is-hero', scrollY < heroH * 0.72);
      header.classList.toggle('is-scrolled', scrollY >= heroH * 0.72);
    }

    var probeY = 34;
    var activeSec = sections[0];
    for (var i = 0; i < sections.length; i++) {
      var r = sections[i].getBoundingClientRect();
      if (r.top <= probeY && r.bottom >= probeY) {
        activeSec = sections[i];
        break;
      }
    }

    if (activeSec) {
      if (header) {
        header.classList.toggle('is-light', activeSec.getAttribute('data-polarity') === 'light');
      }
      if (headerSecLabel && SECTION_NAMES[activeSec.id]) {
        headerSecLabel.textContent = SECTION_NAMES[activeSec.id];
      }
    }

    /* Clamped GPU Parallax [-14px, +14px] */
    if (!reducedMotion) {
      var vh = window.innerHeight || 800;
      for (var j = 0; j < parallaxEls.length; j++) {
        var el = parallaxEls[j];
        var box = el.parentElement ? el.parentElement.getBoundingClientRect() : el.getBoundingClientRect();
        if (box.bottom < -60 || box.top > vh + 60) continue;
        var norm = ((box.top + box.height * 0.5) / vh) - 0.5;
        var py = Math.max(-14, Math.min(14, -norm * 24));
        el.style.setProperty('--px-y', py.toFixed(2) + 'px');
      }
    }
  }

  window.addEventListener('scroll', function () {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });
  onScrollFrame();

  /* 4. Interactive Lineage Cards in Manifesto */
  var lineageItems = document.querySelectorAll('.lineage-item');
  lineageItems.forEach(function (card) {
    card.addEventListener('click', function () {
      lineageItems.forEach(function (c) { c.classList.remove('is-active'); });
      card.classList.add('is-active');
    });
  });

  /* 5. Multi-Layer Interactive Stages ([data-stage]) + Comfortable Auto-Paging */
  document.querySelectorAll('[data-stage]').forEach(function (stageWrap) {
    var container = stageWrap.closest('section') || stageWrap;
    var tabs = Array.from(container.querySelectorAll('.stage-tab[data-target], .tab-btn[data-target]'));
    var layers = stageWrap.querySelectorAll('[data-layer]');
    var titleEl = container.querySelector('[data-stage-title]');
    var copyEl = container.querySelector('[data-stage-copy]');
    var tabBar = container.querySelector('.stage-tabs, .tab-group');
    var autoMs = parseInt(stageWrap.dataset.autoplay || '0', 10);
    var activeIdx = Math.max(0, tabs.findIndex(function (t) { return t.classList.contains('is-active'); }));
    var timer = null;
    var inView = false;
    var paused = false;

    function activateTab(idx) {
      if (!tabs.length) return;
      activeIdx = (idx + tabs.length) % tabs.length;
      var tab = tabs[activeIdx];
      var target = tab.dataset.target;
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      layers.forEach(function (layer) {
        var isMatch = layer.dataset.layer === target;
        layer.classList.toggle('is-active', isMatch);
        var vid = layer.querySelector('video');
        if (vid) {
          if (isMatch) vid.play().catch(function () {});
          else vid.pause();
        }
      });
      if (titleEl && tab.dataset.title) titleEl.textContent = tab.dataset.title;
      if (copyEl && tab.dataset.copy) copyEl.textContent = tab.dataset.copy;
    }

    function stopAuto() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function startAuto() {
      stopAuto();
      if (!autoMs || tabs.length < 2 || !inView || paused || document.hidden) return;
      timer = setInterval(function () {
        activateTab(activeIdx + 1);
      }, autoMs);
    }

    tabs.forEach(function (tab, idx) {
      tab.addEventListener('click', function () {
        activateTab(idx);
        startAuto();
      });
    });

    if (autoMs > 0 && 'IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          inView = entry.isIntersecting;
          if (inView) startAuto();
          else stopAuto();
        });
      }, { threshold: 0.08 });
      obs.observe(stageWrap);

      if (tabBar) {
        tabBar.addEventListener('mouseenter', function () { paused = true; stopAuto(); });
        tabBar.addEventListener('mouseleave', function () { paused = false; startAuto(); });
      }
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stopAuto();
        else startAuto();
      });
    }
  });

  /* 6. Viewport-Gated Ambient Video Play/Pause */
  var ambientVideos = document.querySelectorAll('video');
  if ('IntersectionObserver' in window) {
    var vidObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var v = entry.target;
        var parentLayer = v.closest('[data-layer]');
        var layerHidden = parentLayer && !parentLayer.classList.contains('is-active');
        if (entry.isIntersecting && !layerHidden) {
          v.play().catch(function () {});
        } else {
          v.pause();
        }
      });
    }, { threshold: 0.12 });
    ambientVideos.forEach(function (v) { vidObserver.observe(v); });
  }

  /* 7. Scroll Reveal & Static-Safe Numeric Count-Up */
  var revealEls = document.querySelectorAll('.reveal-fade');
  if ('IntersectionObserver' in window) {
    var revObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    revealEls.forEach(function (el) { revObs.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  var countEls = document.querySelectorAll('[data-count]');
  function formatCountVal(val, decimals, useComma, suffix) {
    var str = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
    if (useComma) {
      var parts = str.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      str = parts.join('.');
    }
    return str + (suffix || '');
  }

  if (!reducedMotion && 'IntersectionObserver' in window) {
    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        countObs.unobserve(el);
        var target = parseFloat(el.dataset.count);
        if (isNaN(target)) return;
        var decimals = parseInt(el.dataset.decimals || '0', 10);
        var useComma = el.dataset.comma === 'true';
        var suffix = el.dataset.suffix || '';
        var dur = 950;
        var startTs = null;
        function step(ts) {
          if (!startTs) startTs = ts;
          var p = Math.min(1, (ts - startTs) / dur);
          var ease = 1 - Math.pow(1 - p, 3);
          el.innerHTML = formatCountVal(target * ease, decimals, useComma, suffix);
          if (p < 1) window.requestAnimationFrame(step);
          else el.innerHTML = formatCountVal(target, decimals, useComma, suffix);
        }
        window.requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    countEls.forEach(function (el) { countObs.observe(el); });
  }

  /* 8. IMAX Continuous Constant-Velocity Craft Filmstrip + Lightbox */
  var craftWrap = document.querySelector('.craft-carousel-wrap');
  var track = document.getElementById('craftTrack');
  var prevBtn = document.getElementById('craftPrevBtn');
  var nextBtn = document.getElementById('craftNextBtn');
  var playBtn = document.getElementById('craftPlayBtn');
  var counterEl = document.getElementById('craftCounter');
  var progEl = document.getElementById('craftProgressBar');
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxCap = document.getElementById('lightboxCap');
  var lightboxClose = document.getElementById('lightboxClose');
  var lightboxBackdrop = lightbox ? lightbox.querySelector('.lightbox__backdrop') : null;

  function openLightbox(src, alt, cap) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = alt || '';
    if (lightboxCap) lightboxCap.textContent = cap || alt || '';
    lightbox.hidden = false;
    lightbox.classList.add('is-open');
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    lightbox.hidden = true;
    if (lightboxImg) lightboxImg.removeAttribute('src');
  }

  if (track) {
    var origSlides = Array.prototype.slice.call(track.querySelectorAll('.imax-slide'));
    var craftReducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    if (origSlides.length) {
      var origCount = origSlides.length;
      var reel = document.createElement('div');
      reel.className = 'imax-reel';

      origSlides.forEach(function (s) {
        reel.appendChild(s);
      });
      origSlides.forEach(function (s) {
        var clone = s.cloneNode(true);
        clone.classList.add('is-clone');
        clone.setAttribute('aria-hidden', 'true');
        clone.setAttribute('tabindex', '-1');
        var cImg = clone.querySelector('img');
        if (cImg) cImg.loading = 'eager';
        reel.appendChild(clone);
      });
      track.appendChild(reel);

      var firstClone = reel.children[origCount] || null;
      var loopWidth = 0;
      var offset = 0;
      var currentSpeed = 0;
      var nudgeDelta = 0;
      var inView = !('IntersectionObserver' in window);
      var isDragging = false;
      var userPaused = false;
      var lastTs = 0;
      var rafId = null;

      function pad2(n) {
        return n < 10 ? '0' + n : String(n);
      }

      function isReducedMotion() {
        return !!(craftReducedQuery && craftReducedQuery.matches);
      }

      function isLightboxOpen() {
        return !!(lightbox && (lightbox.classList.contains('is-open') || !lightbox.hasAttribute('hidden')));
      }

      function getBaseSpeed() {
        return window.innerWidth <= 640 ? 36 : 56;
      }

      function wrapOffset(v) {
        if (loopWidth <= 0) return 0;
        var r = v % loopWidth;
        return r < 0 ? r + loopWidth : r;
      }

      function applyVisual() {
        if (loopWidth <= 0) return;
        reel.style.transform = 'translate3d(' + (-offset).toFixed(2) + 'px, 0, 0)';
        if (progEl) {
          progEl.style.setProperty('--prog', (offset / loopWidth).toFixed(4));
        }
        if (counterEl) {
          var stepW = loopWidth / origCount;
          if (stepW > 0) {
            var activeIdx = Math.floor(wrapOffset(offset + stepW * 0.35) / stepW) % origCount;
            counterEl.textContent = pad2(activeIdx + 1) + ' / ' + pad2(origCount);
          }
        }
      }

      function measureLoop() {
        var prevLoop = loopWidth;
        var nextLoop = 0;
        if (firstClone && origSlides[0]) {
          nextLoop = firstClone.offsetLeft - origSlides[0].offsetLeft;
        }
        if (nextLoop > 10) {
          if (prevLoop > 10 && Math.abs(prevLoop - nextLoop) > 1) {
            offset = wrapOffset(offset * (nextLoop / prevLoop));
          }
          loopWidth = nextLoop;
          applyVisual();
        }
      }

      function shouldCruise() {
        return (
          origCount > 1 &&
          inView &&
          !document.hidden &&
          !userPaused &&
          !isDragging &&
          !isLightboxOpen() &&
          !isReducedMotion()
        );
      }

      function wakeLoop() {
        if (rafId === null) {
          lastTs = performance.now();
          rafId = requestAnimationFrame(onFrame);
        }
      }

      function onFrame(now) {
        rafId = null;
        if (loopWidth <= 0) measureLoop();
        if (!lastTs) lastTs = now;
        var dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;

        var targetSpeed = shouldCruise() ? getBaseSpeed() : 0;
        currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 10);
        if (Math.abs(currentSpeed - targetSpeed) < 0.25) {
          currentSpeed = targetSpeed;
        }

        if (Math.abs(nudgeDelta) > 0.3) {
          var nudgeStep = nudgeDelta * Math.min(1, dt * 8);
          offset = wrapOffset(offset + nudgeStep);
          nudgeDelta -= nudgeStep;
        } else if (nudgeDelta !== 0) {
          offset = wrapOffset(offset + nudgeDelta);
          nudgeDelta = 0;
        }

        if (currentSpeed > 0) {
          offset = wrapOffset(offset + currentSpeed * dt);
        }

        applyVisual();

        if (shouldCruise() || currentSpeed > 0.25 || Math.abs(nudgeDelta) > 0.3) {
          rafId = requestAnimationFrame(onFrame);
        }
      }

      function syncState() {
        var cruising = shouldCruise();
        if (craftWrap) {
          craftWrap.classList.toggle('is-paused', !cruising);
        }
        if (playBtn) {
          playBtn.classList.toggle('is-paused', userPaused);
          playBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
          var lbl = userPaused
            ? (playBtn.getAttribute('data-lbl-play') || 'Resume gallery autoplay')
            : (playBtn.getAttribute('data-lbl-pause') || 'Pause gallery autoplay');
          playBtn.setAttribute('aria-label', lbl);
        }
        if (cruising || currentSpeed > 0.25 || Math.abs(nudgeDelta) > 0.3) {
          wakeLoop();
        }
      }

      function nudgeBy(dir) {
        measureLoop();
        if (loopWidth <= 0) return;
        var stepW = loopWidth / origCount;
        if (isReducedMotion()) {
          offset = wrapOffset(offset + dir * stepW);
          applyVisual();
          return;
        }
        nudgeDelta += dir * stepW;
        wakeLoop();
      }

      if (prevBtn) {
        prevBtn.addEventListener('click', function () {
          nudgeBy(-1);
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          nudgeBy(1);
        });
      }

      if (playBtn) {
        playBtn.addEventListener('click', function () {
          userPaused = !userPaused;
          syncState();
        });
      }

      if (craftWrap) {
        craftWrap.addEventListener('keydown', function (e) {
          if (isLightboxOpen()) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            nudgeBy(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            nudgeBy(-1);
          }
        });
      }

      var dragLastX = 0;
      var dragMoved = 0;
      var capturedDrag = false;
      var suppressClickUntil = 0;

      track.addEventListener('dragstart', function (e) {
        e.preventDefault();
      });

      track.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        isDragging = true;
        dragLastX = e.clientX;
        dragMoved = 0;
        capturedDrag = false;
        nudgeDelta = 0;
        currentSpeed = 0;
        track.classList.add('is-dragging');
        syncState();
      });

      window.addEventListener('pointermove', function (e) {
        if (!isDragging) return;
        var dx = e.clientX - dragLastX;
        dragLastX = e.clientX;
        dragMoved += Math.abs(dx);
        if (!capturedDrag && dragMoved > 6 && track.setPointerCapture) {
          capturedDrag = true;
          try { track.setPointerCapture(e.pointerId); } catch (_) {}
        }
        offset = wrapOffset(offset - dx);
        applyVisual();
      }, { passive: true });

      function endDrag(e) {
        if (!isDragging) return;
        isDragging = false;
        track.classList.remove('is-dragging');
        if (capturedDrag && track.releasePointerCapture && e && e.pointerId !== undefined) {
          try { track.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        capturedDrag = false;
        if (dragMoved > 8) {
          suppressClickUntil = performance.now() + 240;
        }
        syncState();
      }

      window.addEventListener('pointerup', endDrag, { passive: true });
      window.addEventListener('pointercancel', endDrag, { passive: true });

      track.addEventListener('click', function (e) {
        if (performance.now() < suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);

      track.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          e.preventDefault();
          nudgeDelta = 0;
          offset = wrapOffset(offset + e.deltaX);
          applyVisual();
        }
      }, { passive: false });

      reel.addEventListener('click', function (e) {
        var slide = e.target.closest ? e.target.closest('.imax-slide') : null;
        if (!slide) return;
        var img = slide.querySelector('img');
        var title = slide.querySelector('h3');
        var desc = slide.querySelector('p');
        var cap = (title ? title.textContent : '') + (desc ? ' — ' + desc.textContent : '');
        if (img) openLightbox(img.src, img.alt, cap);
      });

      if ('IntersectionObserver' in window) {
        var obsTarget = craftWrap || track;
        var trackObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting !== inView) {
              inView = entry.isIntersecting;
              if (inView) measureLoop();
              syncState();
            }
          });
        }, { threshold: 0.08 });
        trackObserver.observe(obsTarget);
      }

      if ('ResizeObserver' in window) {
        var reelObserver = new ResizeObserver(measureLoop);
        reelObserver.observe(reel);
      }
      window.addEventListener('resize', measureLoop);

      if (lightbox && 'MutationObserver' in window) {
        var lbObserver = new MutationObserver(syncState);
        lbObserver.observe(lightbox, { attributes: true, attributeFilter: ['class', 'hidden'] });
      }

      document.addEventListener('visibilitychange', syncState);
      if (craftReducedQuery && craftReducedQuery.addEventListener) {
        craftReducedQuery.addEventListener('change', syncState);
      }

      measureLoop();
      syncState();
    }
  }

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxBackdrop) lightboxBackdrop.addEventListener('click', closeLightbox);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeMenu();
      closeLightbox();
    }
  });

  /* 9. Dual-Filter Technical Specification Ledger */
  var specModelBtns = document.querySelectorAll('[data-spec-model]');
  var specCatBtns = document.querySelectorAll('[data-spec-cat]');
  var specItems = document.querySelectorAll('#specsGrid .ledger-item');
  var activeModel = 'nevera';
  var activeCat = 'all';

  function applySpecFilter() {
    specItems.forEach(function (item) {
      var m = item.dataset.model || 'both';
      var c = item.dataset.cat || 'all';
      var modelMatch = m === 'both' || m === activeModel;
      var catMatch = activeCat === 'all' || c === activeCat;
      item.hidden = !(modelMatch && catMatch);
    });
  }

  specModelBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeModel = btn.dataset.specModel;
      specModelBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      applySpecFilter();
    });
  });

  specCatBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeCat = btn.dataset.specCat;
      specCatBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      applySpecFilter();
    });
  });

  applySpecFilter();
})();
