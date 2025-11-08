
const API_BASE = 'https://fakestoreapi.com';
const PRODUCTS_URL = `${API_BASE}/products`;
const LOGIN_URL = `${API_BASE}/auth/login`;

const fmt = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

function customDescription(product) {
  const tag = product.category?.toLowerCase() || 'producto';
  const shortTitle = product.title.length > 60 ? product.title.slice(0, 57) + '…' : product.title;

  const perksByCat = {
    "men's clothing": ['tela suave', 'ajuste cómodo', 'fácil de combinar'],
    "women's clothing": ['corte favorecedor', 'acabado premium', 'listo para el día a día'],
    "jewelery": ['detalle elegante', 'brillo sutil', 'ideal para regalar'],
    "electronics": ['rendimiento confiable', 'uso diario', 'garantía de satisfacción']
  };

  const perks = perksByCat[tag] || ['calidad comprobada', 'diseño cuidado', 'listo para usar'];
  return `${shortTitle} — ${perks[0]}, ${perks[1]} y ${perks[2]}. Pensado para quienes buscan ${tag} con buena relación calidad/precio.`;
}

const tokenStore = {
  key: 'demo-token',
  get() { return localStorage.getItem(this.key); },
  set(t) { localStorage.setItem(this.key, t); },
  clear() { localStorage.removeItem(this.key); }
};

const cartStore = {
  key: 'demo-cart',
  load() {
    try { return JSON.parse(localStorage.getItem(this.key)) || []; }
    catch { return []; }
  },
  save(items) {
    localStorage.setItem(this.key, JSON.stringify(items));
  },
  clear() { localStorage.removeItem(this.key); }
}
const elCatalogo = document.getElementById('catalogo-productos');
const elCatalogoEmpty = document.getElementById('catalogo-empty');
const elCarrito = document.getElementById('carrito');
const elTotal = document.getElementById('carrito-total');
const elVaciar = document.getElementById('btn-vaciar');
const elLoginForm = document.getElementById('login-form');
const elBtnDemo = document.getElementById('btn-demo');
const elLoginMsg = document.getElementById('login-message');
const elLoginSection = document.getElementById('login');
const elAuthStatus = document.getElementById('auth-status');
const elLogout = document.getElementById('btn-logout');

let PRODUCTS_CACHE = [];

const carrito = {
  items: cartStore.load(), 

  agregarItem(producto) {
    const found = this.items.find(i => i.id === producto.id);
    if (found) {
      found.qty += 1;
    } else {
      this.items.push({
        id: producto.id,
        title: producto.title,
        price: producto.price,
        image: producto.image,
        qty: 1,
        descCustom: customDescription(producto)
      });
    }
    this._commit();
  },

  cambiarCantidad(id, delta) {
    const idx = this.items.findIndex(i => i.id === id);
    if (idx === -1) return;
    this.items[idx].qty += delta;
    if (this.items[idx].qty <= 0) this.items.splice(idx, 1);
    this._commit();
  },

  eliminar(id) {
    this.items = this.items.filter(i => i.id !== id);
    this._commit();
  },

  vaciar() {
    this.items = [];
    this._commit();
  },

  calcularTotal() {
    return this.items.reduce((acc, it) => acc + it.price * it.qty, 0);
  },

  renderizarCarrito() {
    elCarrito.innerHTML = '';
    if (this.items.length === 0) {
      elCarrito.innerHTML = `<p class="muted">Tu carrito está vacío.</p>`;
      elTotal.textContent = fmt(0);
      elVaciar.disabled = true;
      return;
    }

    this.items.forEach(item => {
      const row = document.createElement('div');
      row.className = 'carrito-item';

      row.innerHTML = `
        <img src="${item.image}" alt="${item.title}" />
        <div>
          <p class="item-title">${item.title}</p>
          <p class="muted" style="margin:.15rem 0 .35rem">${item.descCustom}</p>
          <div class="qty">
            <button class="btn btn-secondary btn-dec" aria-label="Disminuir">-</button>
            <span aria-live="polite">${item.qty}</span>
            <button class="btn btn-secondary btn-inc" aria-label="Aumentar">+</button>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; align-items:end; gap:8px;">
          <div class="item-price">${fmt(item.price * item.qty)}</div>
          <button class="btn remove" title="Eliminar">Eliminar</button>
        </div>
      `;

      row.querySelector('.btn-inc').addEventListener('click', () => this.cambiarCantidad(item.id, +1));
      row.querySelector('.btn-dec').addEventListener('click', () => this.cambiarCantidad(item.id, -1));
      row.querySelector('.remove').addEventListener('click', () => this.eliminar(item.id));

      elCarrito.appendChild(row);
    });

    elTotal.textContent = fmt(this.calcularTotal());
    elVaciar.disabled = this.items.length === 0;
  },

  _commit() {
    cartStore.save(this.items);
    this.renderizarCarrito();
  }
};

function renderizarCatalogo(productos) {
  elCatalogo.innerHTML = '';

  productos.forEach((p) => {
    const card = document.createElement('article');
    card.className = 'product-card card';

    const desc = customDescription(p);

    card.innerHTML = `
      <div class="img-wrap">
        <img alt="${p.title}" src="${p.image}">
      </div>
      <h3>${p.title}</h3>
      <div class="price">${fmt(p.price)}</div>
      <p>${desc}</p>
      <div class="card-actions">
        <button class="btn btn-primary">Añadir al carrito</button>
      </div>
    `;

    const btnAdd = card.querySelector('.btn-primary');
    const btnApi = card.querySelector('.btn-secondary');

    btnAdd.addEventListener('click', () => carrito.agregarItem(p));
    elCatalogo.appendChild(card);
  });

  elCatalogoEmpty.hidden = true;
}

async function cargarProductos() {
  elCatalogoEmpty.hidden = false;
  elCatalogoEmpty.textContent = 'Cargando productos…';

  try {
    const res = await fetch(PRODUCTS_URL);
    if (!res.ok) throw new Error(`Error HTTP ${res.status}`);
    const data = await res.json();
    PRODUCTS_CACHE = data;
    renderizarCatalogo(PRODUCTS_CACHE);
  } catch (err) {
    console.error(err);
    elCatalogoEmpty.hidden = false;
    elCatalogoEmpty.textContent = 'No se pudieron cargar los productos. Intenta más tarde.';
  }
}

function setLoggedInUI(token) {
  if (token) {
    elLoginSection.hidden = true;
    elAuthStatus.textContent = 'Sesión iniciada';
    elLogout.hidden = false;
  } else {
    elLoginSection.hidden = false;
    elAuthStatus.textContent = 'No has iniciado sesión';
    elLogout.hidden = true;
  }
}

async function login(username, password) {
  elLoginMsg.textContent = 'Verificando…';
  elLoginMsg.className = 'feedback';

  try {
    const res = await fetch(LOGIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    })
    if (!res.ok) {
      throw new Error(`Error de autenticación (${res.status})`);
    }
    const data = await res.json();

    if (data && data.token) {
      tokenStore.set(data.token);
      elLoginMsg.textContent = '¡Login exitoso!';
      elLoginMsg.className = 'feedback ok';
      setLoggedInUI(data.token);
      // Cargar catálogo únicamente si hay login
      cargarProductos();
    } else {
      throw new Error('Respuesta inesperada de la API.');
    }
  } catch (err) {
    elLoginMsg.textContent = 'Credenciales inválidas o API no disponible.';
    elLoginMsg.className = 'feedback error';
    console.error(err);
  }
}

elLoginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = /** @type {HTMLInputElement} */ (document.getElementById('username')).value.trim();
  const password = /** @type {HTMLInputElement} */ (document.getElementById('password')).value.trim();
  login(username, password);
});

elBtnDemo.addEventListener('click', () => {
  // Usuario: mor_2314 | Contraseña: 83r5^_
  document.getElementById('username').value = 'mor_2314';
  document.getElementById('password').value = '83r5^_';
});

elLogout.addEventListener('click', () => {
  tokenStore.clear();
  setLoggedInUI(null);
  elCatalogo.innerHTML = '';
  elCatalogoEmpty.hidden = false;
  elCatalogoEmpty.textContent = 'Inicia sesión para ver el catálogo.';
});

elVaciar.addEventListener('click', () => carrito.vaciar());

window.addEventListener('DOMContentLoaded', () => {
  // Restaurar estado de sesión
  const token = tokenStore.get();
  setLoggedInUI(token);

  carrito.renderizarCarrito();

  if (token) cargarProductos();
  else elCatalogoEmpty.hidden = false, elCatalogoEmpty.textContent = 'Inicia sesión para ver el catálogo.';
});
