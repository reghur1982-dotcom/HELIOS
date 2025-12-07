// ========== HELIOS SOLAR – SIMPLE STORE SCRIPT ==========

// Local-storage key
const STORAGE_KEY = 'heliosCart_v3';

// Global cart object
let cart = loadCart();

// ---------- INIT ----------
document.addEventListener('DOMContentLoaded', () => {
  cart = loadCart();
  recalcCart();
  updateCartCount();
  setupAddToCartButtons();
  setupCartPage();
  setupCheckoutPage();
  setupContactForm();
});

// ---------- CART STORAGE ----------
function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: [] };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.items)) return { items: [] };
    return parsed;
  } catch (e) {
    console.warn('Could not load cart, resetting', e);
    return { items: [] };
  }
}

function saveCart() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
}

// ---------- CART HELPERS ----------
function recalcCart() {
  const subtotal = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  cart.subtotal = subtotal;

  // Shipping: free over $50, otherwise 9.99
  cart.shipping = subtotal === 0 ? 0 : (subtotal >= 50 ? 0 : 9.99);

  // Tax: 8% of subtotal
  cart.tax = +(subtotal * 0.08).toFixed(2);

  // Discount: 10% if subtotal over $100
  cart.discount = subtotal >= 100 ? +(subtotal * 0.10).toFixed(2) : 0;

  cart.total = +(subtotal + cart.shipping + cart.tax - cart.discount).toFixed(2);
  cart.count = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  saveCart();
  updateCartCount();
  renderCartTable();
  updateCartSummaryUI();
  updateCheckoutButton();
}

function updateCartCount() {
  document.querySelectorAll('#cart-count').forEach(el => {
    el.textContent = `Cart (${cart.count || 0})`;
  });
}

// ---------- ADD / REMOVE ----------
function addToCart(product, quantity = 1) {
  const existing = cart.items.find(i => i.id === product.id);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.items.push({ ...product, quantity });
  }
  recalcCart();
  showNotification(`${product.name} added to cart!`, 'success');
}

function removeFromCart(productId) {
  cart.items = cart.items.filter(i => i.id !== productId);
  recalcCart();
  showNotification('Item removed from cart', 'success');
}

function changeQuantity(productId, delta) {
  const item = cart.items.find(i => i.id === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) {
    cart.items = cart.items.filter(i => i.id !== productId);
  }
  recalcCart();
}

function clearCart() {
  if (!confirm('Are you sure you want to clear your cart?')) return;
  cart.items = [];
  recalcCart();
  showNotification('Cart cleared', 'success');
}

// ---------- PAGE WIRING ----------
function setupAddToCartButtons() {
  document.querySelectorAll('.add-to-cart').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      if (!card) return;

      const id = card.dataset.productId || generateId();
      const name = card.querySelector('.product-title')?.textContent.trim() || 'Solar Light';
      const priceText = card.querySelector('.current-price')?.textContent.replace('$', '').trim() || '0';
      const price = parseFloat(priceText) || 0;
      const image = card.querySelector('img')?.getAttribute('src') || '';

      addToCart({ id, name, price, image });
    });
  });

  document.querySelectorAll('.buy-now').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      if (!card) return;

      const id = card.dataset.productId || generateId();
      const name = card.querySelector('.product-title')?.textContent.trim() || 'Solar Light';
      const priceText = card.querySelector('.current-price')?.textContent.replace('$', '').trim() || '0';
      const price = parseFloat(priceText) || 0;
      const image = card.querySelector('img')?.getAttribute('src') || '';

      addToCart({ id, name, price, image });
      // Go to cart
      setTimeout(() => { window.location.href = 'cart.html'; }, 600);
    });
  });
}

function setupCartPage() {
  // Only run on cart page
  const cartTable = document.getElementById('cart-items');
  if (!cartTable) return;

  // Clear cart button
  const clearBtn = document.getElementById('clear-cart');
  if (clearBtn) clearBtn.addEventListener('click', clearCart);

  renderCartTable();
  updateCartSummaryUI();
}

function setupCheckoutPage() {
  const checkoutForm = document.getElementById('checkout-form');
  if (!checkoutForm) return;

  updateCheckoutButton();

  checkoutForm.addEventListener('submit', (e) => {
    e.preventDefault();

    if (!cart.items || cart.items.length === 0) {
      showNotification('Your cart is empty.', 'error');
      return;
    }

    // Very light validation – just check required inputs
    const required = checkoutForm.querySelectorAll('[required]');
    for (const field of required) {
      if (!field.value.trim()) {
        field.focus();
        showNotification('Please fill in all required fields.', 'error');
        return;
      }
    }

    showNotification('Order placed successfully! Thank you for shopping with Helios Solar.', 'success');
    // Clear cart after successful order
    cart.items = [];
    recalcCart();
    checkoutForm.reset();
  });
}

function setupContactForm() {
  const contactFormSection = document.getElementById('contact-form');
  if (!contactFormSection) return;

  const form = contactFormSection.querySelector('form');
  if (!form) return;

  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = form.querySelector('#name')?.value.trim();
    const email = form.querySelector('#email')?.value.trim();
    const message = form.querySelector('#message')?.value.trim();

    if (!name || !email || !message) {
      showNotification('Please fill in all required fields.', 'error');
      return;
    }

    // Very basic email check
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showNotification('Please enter a valid email address.', 'error');
      return;
    }

    showNotification('Thank you! Your message has been sent.', 'success');

    if (submitBtn) {
      submitBtn.textContent = 'Sent';
      submitBtn.disabled = true;
    }

    form.reset();
  });
}

// ---------- RENDER CART TABLE & SUMMARY ----------
function renderCartTable() {
  const tbody = document.getElementById('cart-items');
  const emptyMsg = document.getElementById('cart-empty');
  const wrapper = document.getElementById('cart-table-wrapper');

  if (!tbody) return;

  tbody.innerHTML = '';

  if (!cart.items || cart.items.length === 0) {
    if (emptyMsg) emptyMsg.style.display = 'block';
    if (wrapper) wrapper.style.display = 'none';
    return;
  }

  if (emptyMsg) emptyMsg.style.display = 'none';
  if (wrapper) wrapper.style.display = 'block';

  cart.items.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div style="display:flex;align-items:center;gap:1rem;">
          <img src="${item.image}" alt="${item.name}" class="cart-item-image">
          <div>
            <strong>${item.name}</strong>
            <div style="font-size:0.85rem;color:#666;">$${item.price.toFixed(2)} each</div>
          </div>
        </div>
      </td>
      <td style="text-align:center;">
        <div class="cart-quantity-controls">
          <button type="button" data-action="dec">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-action="inc">+</button>
        </div>
      </td>
      <td style="text-align:right;">$${item.price.toFixed(2)}</td>
      <td style="text-align:right;">$${(item.price * item.quantity).toFixed(2)}</td>
      <td style="text-align:center;">
        <button type="button" class="remove-btn">Remove</button>
      </td>
    `;

    tr.querySelector('[data-action="dec"]').addEventListener('click', () => changeQuantity(item.id, -1));
    tr.querySelector('[data-action="inc"]').addEventListener('click', () => changeQuantity(item.id, 1));
    tr.querySelector('.remove-btn').addEventListener('click', () => removeFromCart(item.id));

    tbody.appendChild(tr);
  });
}

function updateCartSummaryUI() {
  const subtotalEl = document.getElementById('cart-subtotal');
  const shippingEl = document.getElementById('cart-shipping');
  const taxEl = document.getElementById('cart-tax');
  const discountEl = document.getElementById('cart-discount');
  const totalEl = document.getElementById('cart-total');

  if (subtotalEl) subtotalEl.textContent = `$${(cart.subtotal || 0).toFixed(2)}`;
  if (shippingEl) shippingEl.textContent = cart.shipping === 0 && cart.subtotal !== 0 ? 'FREE' : `$${(cart.shipping || 0).toFixed(2)}`;
  if (taxEl) taxEl.textContent = `$${(cart.tax || 0).toFixed(2)}`;
  if (discountEl) discountEl.textContent = `-$${(cart.discount || 0).toFixed(2)}`;
  if (totalEl) totalEl.textContent = `$${(cart.total || 0).toFixed(2)}`;
}

function updateCheckoutButton() {
  const checkoutButton = document.querySelector('#checkout-form .btn-primary');
  if (!checkoutButton) return;
  const amount = cart.total || 0;
  checkoutButton.textContent = `Complete Order • $${amount.toFixed(2)}`;
}

// ---------- UTILITIES ----------
function generateId() {
  return 'prod-' + Math.random().toString(36).slice(2, 10);
}

// Simple notification toast
function showNotification(message, type = 'success') {
  const existing = document.querySelector('.helios-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'helios-toast';
  toast.textContent = message;
  toast.style.position = 'fixed';
  toast.style.right = '1.5rem';
  toast.style.bottom = '1.5rem';
  toast.style.zIndex = '9999';
  toast.style.padding = '0.75rem 1.25rem';
  toast.style.borderRadius = '999px';
  toast.style.color = '#fff';
  toast.style.fontSize = '0.95rem';
  toast.style.boxShadow = '0 8px 20px rgba(0,0,0,0.15)';
  toast.style.background = type === 'error' ? '#dc3545' : '#0d3b2a';
  toast.style.opacity = '0';
  toast.style.transform = 'translateY(10px)';
  toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';

  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 200);
  }, 2600);
}
