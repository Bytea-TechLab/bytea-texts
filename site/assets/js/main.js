(function () {
  'use strict';

  const root = document.documentElement;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Tema claro / escuro com persistência local
  const themeToggle = document.getElementById('theme-toggle');
  const savedTheme = (() => {
    try {
      return localStorage.getItem('bytea_site_theme');
    } catch {
      return null;
    }
  })();

  if (savedTheme === 'light' || savedTheme === 'dark') {
    root.setAttribute('data-theme', savedTheme);
  }

  function updateThemeColorMeta(theme) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#F8FAFC' : '#0D1117');
    }
  }

  updateThemeColorMeta(root.getAttribute('data-theme') || 'dark');

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const current = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      updateThemeColorMeta(next);
      try {
        localStorage.setItem('bytea_site_theme', next);
      } catch {
        // Ignora indisponibilidade de localStorage
      }
    });
  }

  // 2. Menu mobile acessível
  const menuToggle = document.getElementById('menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  function setMenuOpen(open) {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
    mobileMenu.hidden = !open;
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => {
      const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isOpen);
    });

    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  // 3. Feedback toast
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

  // 4. Botão de copiar SHA-256 com fallback seguro
  const copyBtn = document.getElementById('copy-sha256');
  const copyLabel = document.getElementById('copy-sha256-label');

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  }

  if (copyBtn && copyLabel) {
    let resetCopyTimer = null;
    copyBtn.addEventListener('click', async () => {
      const value = copyBtn.getAttribute('data-copy') || '';
      try {
        const ok = await copyText(value);
        if (ok) {
          copyBtn.classList.add('copied');
          copyLabel.textContent = 'Copiado!';
          showToast('Hash SHA-256 copiado para a área de transferência.');
          if (resetCopyTimer) clearTimeout(resetCopyTimer);
          resetCopyTimer = setTimeout(() => {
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

  // 5. Animações discretas de entrada respeitando prefers-reduced-motion
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    root.classList.add('js-enabled');
    const revealItems = document.querySelectorAll('[data-reveal]');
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

    revealItems.forEach((el) => observer.observe(el));
  }

  // 6. Destaque da seção ativa na navegação desktop
  const navLinks = Array.from(document.querySelectorAll('.nav-desktop a[href^="#"]'));
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length > 0) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
          });
        });
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );

    sections.forEach((sec) => sectionObserver.observe(sec));
  }
})();
