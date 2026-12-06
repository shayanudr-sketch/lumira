(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const faNumber = new Intl.NumberFormat('fa-IR');

  // Sticky header state.
  const header = $('[data-header]');
  if (header) {
    const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 14);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
  }

  // Mobile navigation.
  const menuToggle = $('[data-menu-toggle]');
  const mobileMenu = $('[data-mobile-menu]');
  const menuBackdrop = $('[data-menu-backdrop]');
  const setMenu = (open) => {
    if (!menuToggle || !mobileMenu) return;
    document.body.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
    mobileMenu.setAttribute('aria-hidden', String(!open));
  };
  if (menuToggle) menuToggle.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  if (menuBackdrop) menuBackdrop.addEventListener('click', () => setMenu(false));
  $$('.mobile-nav a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

  // Section reveals.
  const revealItems = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -45px' });
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('is-in'));
  }

  // Draggable, auto-rotating 3D product carousel.
  const carousel = $('[data-carousel]');
  if (carousel) {
    const track = $('[data-carousel-track]', carousel);
    const slides = $$('[data-carousel-item]', carousel);
    const currentLabel = $('[data-carousel-current]');
    const status = $('[data-carousel-status]');
    const prevButton = $('[data-carousel-prev]');
    const nextButton = $('[data-carousel-next]');
    const step = 360 / slides.length;
    let current = 0;
    let angle = 0;
    let autoTimer = null;
    let dragging = false;
    let startX = 0;
    let startAngle = 0;

    const paint = () => {
      if (track) track.style.setProperty('--spin', `${angle}deg`);
      slides.forEach((slide, index) => slide.classList.toggle('is-front', index === current));
      if (currentLabel) currentLabel.textContent = faNumber.format(current + 1);
      if (status) status.textContent = `محصول ${faNumber.format(current + 1)} از ${faNumber.format(slides.length)}: ${slides[current]?.querySelector('figcaption span')?.textContent || ''}`;
    };

    const stopAuto = () => {
      if (!autoTimer) return;
      clearInterval(autoTimer);
      autoTimer = null;
    };

    const startAuto = () => {
      stopAuto();
      if (reduceMotion) return;
      autoTimer = window.setInterval(() => {
        current = (current + 1) % slides.length;
        angle = -current * step;
        paint();
      }, 4600);
    };

    const goTo = (next, restart = true) => {
      current = ((next % slides.length) + slides.length) % slides.length;
      angle = -current * step;
      paint();
      if (restart) startAuto();
    };

    if (prevButton) prevButton.addEventListener('click', () => goTo(current - 1));
    if (nextButton) nextButton.addEventListener('click', () => goTo(current + 1));

    carousel.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(current + 1);
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goTo(current - 1);
      }
    });

    carousel.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      dragging = true;
      startX = event.clientX;
      startAngle = angle;
      stopAuto();
      carousel.classList.add('is-dragging');
      carousel.setPointerCapture?.(event.pointerId);
    });

    carousel.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const delta = event.clientX - startX;
      angle = startAngle + delta * 0.28;
      if (track) track.style.setProperty('--spin', `${angle}deg`);
    });

    const finishDrag = (event) => {
      if (!dragging) return;
      dragging = false;
      carousel.classList.remove('is-dragging');
      carousel.releasePointerCapture?.(event.pointerId);
      goTo(Math.round(-angle / step));
    };

    carousel.addEventListener('pointerup', finishDrag);
    carousel.addEventListener('pointercancel', finishDrag);
    carousel.addEventListener('pointerenter', () => {
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) stopAuto();
    });
    carousel.addEventListener('pointerleave', () => {
      if (!dragging) startAuto();
    });
    carousel.addEventListener('focusin', stopAuto);
    carousel.addEventListener('focusout', (event) => {
      if (!carousel.contains(event.relatedTarget) && !dragging) startAuto();
    });

    paint();
    startAuto();
  }

  // Subtle 3D tilt on cards and the shop hero fan.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduceMotion) {
    $$('[data-tilt]').forEach((target) => {
      let frame;
      target.addEventListener('pointermove', (event) => {
        if (frame) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const rect = target.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width - 0.5;
          const y = (event.clientY - rect.top) / rect.height - 0.5;
          target.style.setProperty('--ry', `${(x * 5).toFixed(2)}deg`);
          target.style.setProperty('--rx', `${(y * -4).toFixed(2)}deg`);
        });
      });
      target.addEventListener('pointerleave', () => {
        target.style.setProperty('--ry', '0deg');
        target.style.setProperty('--rx', '0deg');
      });
    });
  }

  // Product filters on the shop page.
  const filterButtons = $$('[data-filter]');
  const shopCards = $$('[data-product-card]');
  const visibleCount = $('[data-visible-count]');
  if (filterButtons.length) {
    filterButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const filter = button.dataset.filter;
        filterButtons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        let count = 0;
        shopCards.forEach((card) => {
          const show = filter === 'all' || card.dataset.category === filter;
          card.hidden = !show;
          if (show) count += 1;
        });
        if (visibleCount) visibleCount.textContent = faNumber.format(count);
      });
    });
  }

  // Quick view on the shop page.
  const productDialog = $('[data-product-dialog]');
  if (productDialog && typeof productDialog.showModal === 'function') {
    const dialogImage = $('[data-dialog-image]', productDialog);
    const dialogName = $('[data-dialog-name]', productDialog);
    const dialogType = $('[data-dialog-type]', productDialog);
    const dialogDesc = $('[data-dialog-desc]', productDialog);
    const dialogPrice = $('[data-dialog-price]', productDialog);
    const dialogAdd = $('[data-dialog-add]', productDialog);
    let dialogAddTarget = null;

    $$('[data-quick-view]').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        const card = trigger.closest('[data-product-card]');
        if (!card) return;
        const addButton = $('[data-add-to-bag]', card);
        if (!addButton) return;
        dialogAddTarget = addButton;
        if (dialogImage) {
          dialogImage.src = addButton.dataset.image;
          dialogImage.alt = addButton.dataset.product;
        }
        if (dialogName) dialogName.textContent = addButton.dataset.product;
        if (dialogType) dialogType.textContent = $('.product-heading span', card)?.textContent || 'THE COLLECTION';
        if (dialogDesc) dialogDesc.textContent = $('.product-desc', card)?.textContent || '';
        if (dialogPrice) dialogPrice.textContent = `${faNumber.format(Number(addButton.dataset.price))} تومان`;
        productDialog.showModal();
      });
    });

    $$('[data-dialog-close]', productDialog).forEach((button) => button.addEventListener('click', () => productDialog.close()));
    productDialog.addEventListener('click', (event) => {
      if (event.target === productDialog) productDialog.close();
    });
    if (dialogAdd) {
      dialogAdd.addEventListener('click', () => {
        if (dialogAddTarget) dialogAddTarget.click();
        productDialog.close();
      });
    }
  }

  // Lightweight cart UI, persisted locally. This is a storefront prototype.
  const CART_KEY = 'lumiraCartV1';
  const bagButton = $('[data-bag-button]');
  const cartDrawer = $('[data-cart-drawer]');
  const cartBackdrop = $('[data-cart-backdrop]');
  const cartCloseButtons = $$('[data-cart-close]');
  const cartList = $('[data-cart-list]');
  const cartEmpty = $('[data-cart-empty]');
  const cartFoot = $('[data-cart-foot]');
  const cartTotal = $('[data-cart-total]');
  const checkoutButton = $('[data-checkout]');
  let toastTimer;

  const readCart = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((item) => item && item.id && item.qty > 0) : [];
    } catch {
      return [];
    }
  };
  let cart = readCart();

  const showToast = (message) => {
    const toast = $('[data-toast]');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  };

  const saveCart = () => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage can be unavailable */ }
  };

  const updateCount = () => {
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    $$('[data-cart-count]').forEach((node) => { node.textContent = faNumber.format(count); });
    if (bagButton) bagButton.setAttribute('aria-label', `سبد خرید، ${faNumber.format(count)} قلم`);
  };

  const renderCart = () => {
    updateCount();
    if (!cartList) return;
    cartList.replaceChildren();
    const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    if (cartTotal) cartTotal.textContent = `${faNumber.format(total)} تومان`;
    if (cartEmpty) cartEmpty.hidden = cart.length > 0;
    if (cartFoot) cartFoot.hidden = cart.length === 0;

    cart.forEach((item) => {
      const article = document.createElement('article');
      article.className = 'cart-item';

      const imageWrap = document.createElement('div');
      imageWrap.className = 'cart-item-image';
      const image = document.createElement('img');
      image.src = item.image;
      image.alt = item.name;
      image.width = 67;
      image.height = 80;
      imageWrap.append(image);

      const info = document.createElement('div');
      info.className = 'cart-item-info';
      const title = document.createElement('h3');
      title.textContent = item.name;
      const price = document.createElement('p');
      price.textContent = `${faNumber.format(item.price)} تومان`;
      const quantity = document.createElement('div');
      quantity.className = 'qty-control';
      const minus = document.createElement('button');
      minus.type = 'button';
      minus.textContent = '−';
      minus.dataset.qty = '-1';
      minus.dataset.id = item.id;
      minus.setAttribute('aria-label', `کم کردن تعداد ${item.name}`);
      const qty = document.createElement('span');
      qty.textContent = faNumber.format(item.qty);
      const plus = document.createElement('button');
      plus.type = 'button';
      plus.textContent = '+';
      plus.dataset.qty = '1';
      plus.dataset.id = item.id;
      plus.setAttribute('aria-label', `افزودن تعداد ${item.name}`);
      quantity.append(minus, qty, plus);
      info.append(title, price, quantity);

      const remove = document.createElement('button');
      remove.className = 'cart-remove';
      remove.type = 'button';
      remove.textContent = 'حذف';
      remove.dataset.remove = item.id;

      article.append(imageWrap, info, remove);
      cartList.append(article);
    });
  };

  const openCart = () => {
    if (!cartDrawer) return;
    setMenu(false);
    document.body.classList.add('cart-open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    if (bagButton) bagButton.setAttribute('aria-expanded', 'true');
  };
  const closeCart = () => {
    if (!cartDrawer) return;
    document.body.classList.remove('cart-open');
    cartDrawer.setAttribute('aria-hidden', 'true');
    if (bagButton) bagButton.setAttribute('aria-expanded', 'false');
  };

  if (bagButton) bagButton.addEventListener('click', openCart);
  cartCloseButtons.forEach((button) => button.addEventListener('click', closeCart));
  if (cartBackdrop) cartBackdrop.addEventListener('click', closeCart);

  if (cartList) {
    cartList.addEventListener('click', (event) => {
      const qtyButton = event.target.closest('[data-qty]');
      if (qtyButton) {
        const id = qtyButton.dataset.id;
        const delta = Number(qtyButton.dataset.qty);
        const item = cart.find((entry) => entry.id === id);
        if (!item) return;
        item.qty = Math.max(0, item.qty + delta);
        cart = cart.filter((entry) => entry.qty > 0);
        saveCart();
        renderCart();
      }
      const removeButton = event.target.closest('[data-remove]');
      if (removeButton) {
        cart = cart.filter((entry) => entry.id !== removeButton.dataset.remove);
        saveCart();
        renderCart();
        showToast('محصول از سبد حذف شد');
      }
    });
  }

  $$('[data-add-to-bag]').forEach((button) => {
    button.addEventListener('click', () => {
      const { product, price, image, id } = button.dataset;
      if (!id || !product || !price) return;
      const existing = cart.find((item) => item.id === id);
      if (existing) existing.qty += 1;
      else cart.push({ id, name: product, price: Number(price), image, qty: 1 });
      saveCart();
      renderCart();
      showToast(`${product} به سبد اضافه شد`);
      button.classList.add('is-added');
      const label = $('[data-add-label]', button);
      const previous = label ? label.textContent : '';
      if (label) label.textContent = 'اضافه شد ✓';
      setTimeout(() => {
        button.classList.remove('is-added');
        if (label) label.textContent = previous;
      }, 1600);
    });
  });

  if (checkoutButton) {
    checkoutButton.addEventListener('click', () => showToast('این نسخه نمایشی است؛ پرداخت واقعی در آن فعال نیست.'));
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    setMenu(false);
    closeCart();
  });

  renderCart();

  // The cart starts hidden even when a browser restores component state.
  if (cartDrawer) cartDrawer.setAttribute('aria-hidden', 'true');
})();
