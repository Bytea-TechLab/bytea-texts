(function () {
  'use strict';

  const root = document.documentElement;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Menu mobile
  const menuToggle = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');

  function setMenuOpen(open) {
    if (!menuToggle || !mobileNav) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    mobileNav.hidden = !open;
  }

  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', () => {
      setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  // 2. Troca interativa de telas na seção de recursos
  const tabs = document.querySelectorAll('.feature-tab');
  const showcaseImage = document.getElementById('showcase-image');
  const showcaseCaption = document.getElementById('showcase-caption');

  if (tabs.length > 0 && showcaseImage && showcaseCaption) {
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        if (tab.classList.contains('is-active')) return;

        tabs.forEach((item) => {
          item.classList.remove('is-active');
          item.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected', 'true');

        const nextSrc = tab.getAttribute('data-screen');
        const nextAlt = tab.getAttribute('data-alt') || '';
        const nextCaption = tab.getAttribute('data-caption') || '';

        if (!nextSrc) return;

        if (prefersReducedMotion) {
          showcaseImage.src = nextSrc;
          showcaseImage.alt = nextAlt;
          showcaseCaption.textContent = nextCaption;
          return;
        }

        showcaseImage.classList.add('is-fading');
        setTimeout(() => {
          showcaseImage.src = nextSrc;
          showcaseImage.alt = nextAlt;
          showcaseCaption.textContent = nextCaption;
          showcaseImage.classList.remove('is-fading');
        }, 150);
      });
    });
  }

  // 3. Toast + Copiar SHA-256
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }

  const copyBtn = document.getElementById('copy-sha256');
  const copyLabel = document.getElementById('copy-sha256-label');

  if (copyBtn && copyLabel) {
    let resetTimer = null;
    copyBtn.addEventListener('click', async () => {
      const value = copyBtn.getAttribute('data-copy') || '';
      try {
        const ok = await copyText(value);
        if (ok) {
          copyBtn.classList.add('copied');
          copyLabel.textContent = 'Copiado!';
          showToast('Hash SHA-256 copiado.');
          if (resetTimer) clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            copyBtn.classList.remove('copied');
            copyLabel.textContent = 'Copiar SHA-256';
          }, 2200);
        } else {
          showToast('Não foi possível copiar automaticamente.');
        }
      } catch {
        showToast('Não foi possível copiar automaticamente.');
      }
    });
  }

  // 4. Animações discretas respeitando prefers-reduced-motion
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    root.classList.add('js-enabled');
    const items = document.querySelectorAll('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    items.forEach((el) => observer.observe(el));
  }
})();
