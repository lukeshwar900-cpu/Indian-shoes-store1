// app.js — products, cart, checkout, orders, admin (localStorage-based)
// ---------- Storage keys ----------
const PROD_KEY = 'shoes_products_demo';
const ORD_KEY = 'shoes_orders_demo';
const CART_KEY = 'shoes_cart_demo';
const ADMIN_SESSION = 'shoes_admin_demo';

// ---------- Utility ----------
function uid(prefix='id'){ return prefix + '_' + Date.now() + '_' + Math.floor(Math.random()*900+100); }

// ---------- Products module ----------
const ProductStore = {
  load(){ return JSON.parse(localStorage.getItem(PROD_KEY) || '[]'); },
  save(arr){ localStorage.setItem(PROD_KEY, JSON.stringify(arr)); },
  add(p){ const a = this.load(); a.unshift(p); this.save(a); },
  update(updated){ let a = this.load(); a = a.map(x=> x.id===updated.id ? updated : x); this.save(a); },
  remove(id){ let a = this.load(); a = a.filter(x=>x.id!==id); this.save(a); },
  all(){ return this.load(); },
  get(id){ return this.load().find(x=>x.id===id); }
};

// ---------- Orders module ----------
const OrderStore = {
  load(){ return JSON.parse(localStorage.getItem(ORD_KEY) || '[]'); },
  save(a){ localStorage.setItem(ORD_KEY, JSON.stringify(a)); },
  add(order){ const a = this.load(); a.unshift(order); this.save(a); },
  all(){ return this.load(); }
};

// ---------- Cart helpers ----------
function getCart(){ return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); }
function saveCart(cart){ localStorage.setItem(CART_KEY, JSON.stringify(cart)); renderCart(); updateCartCount(); }
function addToCart(id){
  const cart = getCart();
  const it = cart.find(i=>i.id===id);
  if(it) it.qty++;
  else cart.push({id, qty:1});
  saveCart(cart);
  // small visual feedback
  const cbtn = document.getElementById('view-cart-btn') || document.getElementById('cartToggle');
  if(cbtn) cbtn.classList.add('pulse');
  setTimeout(()=> cbtn && cbtn.classList.remove('pulse'), 400);
}
function changeQty(id,delta){
  const cart = getCart();
  const it = cart.find(i=>i.id===id);
  if(!it) return;
  it.qty += delta;
  if(it.qty<=0) cart.splice(cart.indexOf(it),1);
  saveCart(cart);
}
function updateCartCount(){
  const cnt = getCart().reduce((s,i)=>s+i.qty,0);
  document.querySelectorAll('#cart-count').forEach(e=>e.textContent = cnt);
  // also update other cart-count anchors if any
  document.querySelectorAll('.cartCountLocal').forEach(e=>e.textContent = cnt);
}

// ---------- Render products on index.html ----------
function renderProducts(filter='', sort='featured'){
  const wrap = document.getElementById('products');
  if(!wrap) return;
  let all = ProductStore.all();

  if(filter) all = all.filter(p => p.name.toLowerCase().includes(filter.toLowerCase()) || (p.description||'').toLowerCase().includes(filter.toLowerCase()));
  if(sort === 'price-asc') all = all.sort((a,b)=>a.price - b.price);
  if(sort === 'price-desc') all = all.sort((a,b)=>b.price - a.price);

  if(all.length===0){ wrap.innerHTML = '<div class="card">No products yet. Admin se product add karein.</div>'; return; }

  wrap.innerHTML = all.map(p=>`
    <div class="card">
      <img src="${p.image||'https://via.placeholder.com/400x300?text=No+Image'}" alt="${p.name}" loading="lazy" />
      <h4 style="margin:8px 0 4px">${p.name}</h4>
      <div>
        <span class="price">₹${p.price}</span>
        ${p.oldPrice ? `<span class="price-old">₹${p.oldPrice}</span>` : ''}
        ${p.badge ? `<span class="badge" style="margin-left:8px">${p.badge}</span>` : ''}
      </div>
      <div class="small" style="margin-top:6px">${(p.description||'')}</div>
      <div style="margin-top:10px;display:flex;gap:8px;">
        <button class="btn" onclick="addToCart('${p.id}')">Add</button>
        <button class="btn" onclick="viewProduct('${p.id}')" style="background:#6b7280">View</button>
      </div>
    </div>
  `).join('');
}

// optional product view (simple)
function viewProduct(id){
  const p = ProductStore.get(id);
  if(!p){ alert('Product not found'); return; }
  const s = `Product: ${p.name}\nPrice: ₹${p.price}\n\n${p.description||''}`;
  alert(s);
}

// ---------- Render cart & checkout sidebar ----------
function renderCart(){
  const el = document.getElementById('cart-items');
  if(!el) return;
  const cart = getCart();
  if(cart.length===0){ el.innerHTML = '<div class="small">Cart khaali hai.</div>'; document.getElementById('cart-total').textContent='Total: ₹0'; return; }
  let html = '';
  let total = 0;
  cart.forEach(ci=>{
    const p = ProductStore.get(ci.id);
    if(!p) return;
    const subtotal = p.price * ci.qty;
    total += subtotal;
    html += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div style="max-width:60%"><strong>${p.name}</strong><div class="small">₹${p.price} x ${ci.qty} = ₹${subtotal}</div></div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
        <div><button onclick="changeQty('${ci.id}',-1)" style="margin-right:6px">-</button><button onclick="changeQty('${ci.id}',1)">+</button></div>
        <div><button onclick="removeFromCart('${ci.id}')">Remove</button></div>
      </div>
    </div>`;
  });
  el.innerHTML = html;
  document.getElementById('cart-total').textContent = 'Total: ₹' + total;
}
function removeFromCart(id){
  let cart = getCart();
  cart = cart.filter(x=>x.id!==id);
  saveCart(cart);
}

// ---------- Checkout handling (COD) ----------
document.addEventListener('submit', function(e){
  if(e.target && e.target.id === 'checkout-form'){
    e.preventDefault();
    const form = e.target;
    const cart = getCart();
    if(!cart || cart.length===0){ alert('Cart khaali hai.'); return; }
    const name = form.name.value.trim();
    const phone = form.phone.value.trim();
    const district = form.district.value.trim();
    const pincode = form.pincode.value.trim();
    const address = form.address.value.trim();
    const payment = 'COD';

    if(!name || !phone || !district || !pincode || !address){ alert('Saare fields bharein.'); return; }

    // Build order item detail
    const items = cart.map(ci => {
      const p = ProductStore.get(ci.id) || {};
      return { id:ci.id, qty:ci.qty, name: p.name || 'Unknown', price: p.price || 0 };
    });
    const total = items.reduce((s,it)=> s + it.price * it.qty, 0);

    const order = {
      id: uid('ord'),
      name, phone, district, pincode, address,
      items, total, payment, paymentStatus: 'Pending', status:'Pending',
      date: new Date().toISOString()
    };

    OrderStore.add(order);
    localStorage.removeItem(CART_KEY);
    renderCart();
    updateCartCount();
    document.getElementById('checkout-msg').textContent = 'Order placed. Order ID: ' + order.id;
    form.reset();
    alert('Order placed. Order ID: ' + order.id);
    // refresh admin panel counts if open
    try{ refreshAdminPanel(); }catch(e){}
  }
});

// ---------- Admin logic (login, add product, orders) ----------
document.addEventListener('DOMContentLoaded', function(){
  updateCartCount();
  renderProducts();

  // Search & sort
  const search = document.getElementById('search');
  const sort = document.getElementById('sort');
  if(search){
    search.addEventListener('input', function(){ renderProducts(this.value, sort?.value || 'featured'); });
  }
  if(sort){
    sort.addEventListener('change', function(){ renderProducts(search?.value || '', this.value); });
  }

  // If on admin page, wire admin UI
  const loginForm = document.getElementById('admin-login-form');
  if(loginForm){
    loginForm.addEventListener('submit', function(e){
      e.preventDefault();
      const user = (document.getElementById('admin-username').value||'').trim();
      const pass = (document.getElementById('admin-password').value||'').trim();
      // credentials: lukeshwar sahu / lukeshwar@1234#
      if(user === 'lukeshwar sahu' && pass === 'lukeshwar@1234#'){
        localStorage.setItem(ADMIN_SESSION,'1');
        document.getElementById('login-card').style.display='none';
        document.getElementById('panel').style.display='block';
        refreshAdminPanel();
      } else {
        alert('Invalid credentials');
      }
    });
  }

  // Logout
  const logoutBtn = document.getElementById('logout-btn');
  if(logoutBtn){
    logoutBtn.addEventListener('click', function(){
      localStorage.removeItem(ADMIN_SESSION);
      location.reload();
    });
  }

  // Pre-show panel if already logged in
  if(document.getElementById('panel') && localStorage.getItem(ADMIN_SESSION) === '1'){
    document.getElementById('login-card').style.display='none';
    document.getElementById('panel').style.display='block';
    refreshAdminPanel();
  }

  // Image preview for admin add product
  const imgInput = document.getElementById('product-image');
  if(imgInput){
    imgInput.addEventListener('change', function(){
      const f = this.files[0];
      const preview = document.getElementById('image-preview');
      if(!f){ preview.innerHTML=''; preview.dataset.data=''; return; }
      const reader = new FileReader();
      reader.onload = function(ev){
        preview.innerHTML = `<img src="${ev.target.result}" class="thumb">`;
        preview.dataset.data = ev.target.result; // store base64
      };
      reader.readAsDataURL(f);
    });
  }

  // Add product form
  const productForm = document.getElementById('product-form');
  if(productForm){
    productForm.addEventListener('submit', function(e){
      e.preventDefault();
      const name = this.name.value.trim();
      const price = Number(this.price.value);
      const desc = this.description.value.trim();
      const image = (document.getElementById('image-preview')?.dataset?.data) || '';
      if(!name || !price){ alert('Name and price required'); return; }
      const product = { id: uid('p'), name, price, description: desc, image, date: new Date().toISOString() };
      ProductStore.add(product);
      this.reset();
      document.getElementById('image-preview').innerHTML = '';
      refreshAdminPanel();
      renderProducts();
      alert('Product added');
    });
  }

  // initial dummy data if no products
  if(ProductStore.all().length === 0){
    seedDummy();
    renderProducts();
  }

  // render cart on load
  renderCart();
});

// ---------- Admin panel refresh ----------
function refreshAdminPanel(){
  // products
  const prodList = document.getElementById('product-list');
  const prods = ProductStore.all();
  const pc = document.getElementById('prod-count');
  if(pc) pc.textContent = prods.length;
  if(prodList){
    if(prods.length===0) prodList.innerHTML = '<div class="small">No products yet.</div>';
    else prodList.innerHTML = prods.map(p=>`
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-bottom:1px solid #eee">
        <div style="display:flex;align-items:center;gap:10px">
          <img src="${p.image||'https://via.placeholder.com/400x300?text=No+Image'}" class="thumb" />
          <div><strong>${p.name}</strong><div class="small">₹${p.price}</div></div>
        </div>
        <div>
          <button onclick="adminEditProduct('${p.id}')">Edit</button>
          <button onclick="adminDeleteProduct('${p.id}')">Delete</button>
        </div>
      </div>
    `).join('');
  }

  // orders
  const orders = OrderStore.all();
  const ordList = document.getElementById('orders-list');
  const oc = document.getElementById('order-count');
  if(oc) oc.textContent = orders.length;
  if(ordList){
    if(orders.length===0) ordList.innerHTML = '<div class="small">No orders yet.</div>';
    else ordList.innerHTML = orders.map(o=>{
      return `<div style="padding:10px;border:1px solid #eee;border-radius:8px;margin-bottom:8px">
        <div><strong>Order:</strong> ${o.id} — <small>${new Date(o.date).toLocaleString()}</small></div>
        <div><strong>${o.name}</strong> — ${o.phone}</div>
        <div>${o.address}, ${o.district} (${o.pincode})</div>
        <div><strong>Payment:</strong> ${o.payment} | Status: ${o.status || 'Pending'}</div>
        <div style="margin-top:6px"><strong>Items:</strong>${o.items.map(it=>`<div>${it.name} x ${it.qty} — ₹${it.price*it.qty}</div>`).join('')}</div>
        <div style="margin-top:8px"><strong>Total:</strong> ₹${o.total}</div>
      </div>`;
    }).join('');
  }
}

// ---------- Admin actions ----------
function adminDeleteProduct(id){
  if(!confirm('Delete product?')) return;
  ProductStore.remove(id);
  refreshAdminPanel();
  renderProducts();
}
function adminEditProduct(id){
  const p = ProductStore.get(id);
  if(!p) return alert('Product not found');
  const name = prompt('Name', p.name);
  if(name === null) return;
  const price = prompt('Price', p.price);
  if(price === null) return;
  const desc = prompt('Description', p.description || '');
  if(desc === null) return;
  const updated = Object.assign({}, p, { name: name.trim() || p.name, price: Number(price) || p.price, description: desc });
  ProductStore.update(updated);
  refreshAdminPanel();
  renderProducts();
}

// ---------- Seeding demo products ----------
function seedDummy(){
  const sample = [
    { id: uid('p'), name: 'Beige Pool Sliders', price:1699, description: 'Comfortable pool sliders — casual.', image:'https://images.unsplash.com/photo-1542291026-7eec264c27ff?q=80&w=1400&auto=format&fit=crop&ixlib=rb-4.0.3&s=1', badge:'Trending' },
    { id: uid('p'), name: 'Green Textured Sliders', price:1999, description: 'Textured pool sliders with logo.', image:'https://images.unsplash.com/photo-1528701800489-476f4e7fb1c9?q=80&w=1400&auto=format&fit=crop&ixlib=rb-4.0.3&s=2' },
    { id: uid('p'), name: 'Black Casual Sneakers', price:2499, description: 'Everyday casual sneakers.', image:'https://images.unsplash.com/photo-1533105073136-3e4c0f1b3f1c?q=80&w=1400&auto=format&fit=crop&ixlib=rb-4.0.3&s=3', oldPrice:2999 }
  ];
  ProductStore.save(sample);
}