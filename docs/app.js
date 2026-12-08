const products = {
  frog: {
    name: 'Yellow Croaking Frog',
    price: 1599,
    image: 'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-3.png',
  },
  seagull: {
    name: 'Seagull Clicker',
    price: 1490,
    image: 'https://cdn.bettamax.com/prod/2026-06-22/4dec21834615ae242c330bf2c47d901d280863c7-1000.avif',
  },
  lizard: {
    name: 'Croaking Lizard',
    price: 1599,
    image: 'https://cdn.bettamax.com/prod/2026-08-03/croakinglizardkeychain1.png',
  },
};

const cart = new Map();
const cartPanel = document.getElementById('cart-panel');
const cartItems = document.getElementById('cart-items');
const cartCount = document.getElementById('cart-count');
const cartTitleCount = document.getElementById('cart-title-count');
const cartEmpty = document.getElementById('cart-empty');
const cartFooter = document.getElementById('cart-footer');
const toast = document.getElementById('toast');
let toastTimer;

const money = (cents) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

function renderCart() {
  const count = [...cart.values()].reduce((sum, item) => sum + item.qty, 0);
  const subtotal = [...cart.values()].reduce((sum, item) => sum + item.qty * item.price, 0);
  cartCount.textContent = String(count);
  cartTitleCount.textContent = `(${count})`;
  cartEmpty.hidden = count > 0;
  cartFooter.hidden = count === 0;
  document.getElementById('cart-total').textContent = money(subtotal);
  cartItems.innerHTML = [...cart.entries()]
    .map(
      ([id, item]) => `
        <article class="cart-line">
          <img src="${item.image}" alt="" />
          <div>
            <h3>${item.name}</h3>
            <p>${money(item.price)}</p>
            <div class="qty-controls" aria-label="Quantity">
              <button type="button" data-action="decrease" data-id="${id}" aria-label="Decrease quantity">−</button>
              <span>${item.qty}</span>
              <button type="button" data-action="increase" data-id="${id}" aria-label="Increase quantity">+</button>
            </div>
          </div>
          <button class="remove-item" type="button" data-action="remove" data-id="${id}" aria-label="Remove ${item.name}">×</button>
        </article>
      `
    )
    .join('');
}

function openCart() {
  cartPanel.inert = false;
  cartPanel.classList.add('is-open');
  cartPanel.setAttribute('aria-hidden', 'false');
  document.querySelector('.scrim').hidden = false;
  document.body.classList.add('cart-open');
  cartPanel.querySelector('[data-close-cart]').focus();
}

function closeCart() {
  cartPanel.classList.remove('is-open');
  cartPanel.setAttribute('aria-hidden', 'true');
  cartPanel.inert = true;
  document.querySelector('.scrim').hidden = true;
  document.body.classList.remove('cart-open');
  document.querySelector('[data-open-cart]').focus();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.hasAttribute('data-add')) {
    const id = button.dataset.add;
    const product = products[id];
    if (!product) return;
    const current = cart.get(id);
    cart.set(id, { ...product, qty: (current?.qty || 0) + 1 });
    renderCart();
    showToast(`${product.name} added to your bag`);
    return;
  }

  if (button.hasAttribute('data-open-cart')) {
    openCart();
    return;
  }

  if (button.hasAttribute('data-close-cart')) {
    closeCart();
    return;
  }

  if (button.hasAttribute('data-checkout')) {
    document.getElementById('demo-dialog').showModal();
    return;
  }

  if (button.hasAttribute('data-close-dialog')) {
    document.getElementById('demo-dialog').close();
    return;
  }

  const { action, id } = button.dataset;
  if (!action || !id || !cart.has(id)) return;
  const item = cart.get(id);
  if (action === 'remove' || (action === 'decrease' && item.qty === 1)) {
    cart.delete(id);
  } else if (action === 'decrease') {
    cart.set(id, { ...item, qty: item.qty - 1 });
  } else if (action === 'increase') {
    cart.set(id, { ...item, qty: item.qty + 1 });
  }
  renderCart();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && cartPanel.classList.contains('is-open')) closeCart();
});

document.getElementById('year').textContent = String(new Date().getFullYear());
renderCart();
