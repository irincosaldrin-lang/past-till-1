/* =========================================================
   Past Till · app logic (plain JavaScript, no libraries)
   Data is saved in the browser's localStorage, so the cart,
   stock and orders stay after a refresh, and orders placed
   on the shop side show up on the Admin page.
   ========================================================= */

const FRIED_EGG_PRICE = 10;
const LOW_STOCK = 5;
const STORAGE_KEY = "pasttill-data-v1";

const MENU = [
  { id: "1-A", slug: "chicken",  name: "Chicken Pastil", price: 30,  egg: true,
    short: "Sweet Chicken Pastil with rice", desc: "Sweet Chicken Pastil with rice", img: "images/chicken.jpg" },
  { id: "1-B", slug: "pork",     name: "Pork Pastil",    price: 40,  egg: true,
    short: "Sweet Pork Pastil with rice", desc: "Sweet Pork Pastil with rice", img: "images/pork.jpg" },
  { id: "1-C", slug: "beef",     name: "Beef Pastil",    price: 50,  egg: true,
    short: "Sweet Beef Pastil with rice", desc: "Sweet Beef Pastil with rice", img: "images/beef.jpg" },
  { id: "1-D", slug: "bangus",   name: "Bangus Pastil",  price: 30,  egg: true,
    short: "Sweet Boneless Bangus Pastil with rice", desc: "Sweet Boneless Bangus Pastil with rice", img: "images/bangus.jpg" },
  { id: "2-A", slug: "overload", name: "Overload",       price: 160, egg: false,
    short: "Four pastil flavors, three rice servings, and classic sides.",
    desc: "Sweet Chicken Pastil, Sweet Pork Pastil, Sweet Beef Pastil, Sweet Boneless Bangus Pastil, with 3 rice, 3 Lumpiang Shanghai, 2 Pork Barbecue, and 2 fried eggs",
    img: "images/overload.jpg" }
];

const STATUS = {
  preparing: { label: "Preparing",  cls: "st-preparing" },
  ontheway:  { label: "On the Way", cls: "st-ontheway" },
  completed: { label: "Completed",  cls: "st-completed" }
};

/* ---------- Helpers ---------- */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const peso = (n) => "₱" + n.toLocaleString("en-PH");
const bySlug = (slug) => MENU.find((m) => m.slug === slug);
const byId = (id) => MENU.find((m) => m.id === id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const todayKey = () => new Date().toDateString();
const timeLabel = (iso) => new Date(iso).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });

/* ---------- State ---------- */
function seedOrders() {
  const at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString(); };
  return [
    { no: "PT-1043", time: at(12, 18), name: "Carla Reyes", mobile: "0917 000 1084",
      address: "18 Mabuhay St., Bagong Silangan", landmark: "", status: "preparing", total: 80,
      items: [{ id: "1-A", name: "Chicken Pastil", qty: 2, spicy: true, egg: true, notes: "", unit: 40 }] },
    { no: "PT-1042", time: at(12, 6), name: "Marco Cruz", mobile: "0917 000 1021",
      address: "46 F. Batasan Road, Batasan", landmark: "", status: "ontheway", total: 160,
      items: [{ id: "2-A", name: "Overload", qty: 1, spicy: false, egg: false, notes: "", unit: 160 }] },
    { no: "PT-1041", time: at(11, 47), name: "Ana Dizon", mobile: "0917 000 1104",
      address: "7 Litex Road, Litex area", landmark: "", status: "completed", total: 30,
      items: [{ id: "1-D", name: "Bangus Pastil", qty: 1, spicy: false, egg: false, notes: "", unit: 30 }] }
  ];
}

function defaultState() {
  return {
    cart: [],
    stock: { "1-A": 14, "1-B": 9, "1-C": 4, "1-D": 2, "2-A": 7 },
    orders: seedOrders(),
    nextNo: 1044,
    lastOrder: null
  };
}

let state = defaultState();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && saved.stock && Array.isArray(saved.orders)) state = { ...defaultState(), ...saved };
} catch (e) { /* storage unavailable: start fresh */ }

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

const cartQty = () => state.cart.reduce((s, l) => s + l.qty, 0);
const cartTotal = () => state.cart.reduce((s, l) => s + l.qty * l.unit, 0);
const inCartFor = (id) => state.cart.filter((l) => l.id === id).reduce((s, l) => s + l.qty, 0);
const available = (id) => Math.max(0, (state.stock[id] || 0) - inCartFor(id));

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg, type = "") {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show " + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = "toast " + type; }, 2400);
}

function updateBadge(bump = false) {
  const el = $("#cartCount");
  el.textContent = cartQty();
  if (bump) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
}

/* ---------- Menu cards ---------- */
function cardHTML(item) {
  const out = (state.stock[item.id] || 0) <= 0;
  return `
    <article class="menu-card ${out ? "out" : ""}">
      <a class="menu-card-img" href="#item-${item.slug}" tabindex="-1" aria-hidden="true">
        <img src="${item.img}" alt="" loading="lazy">
      </a>
      <div class="menu-card-body">
        <div class="menu-card-meta">
          <span class="code">${item.id}</span>
          ${out ? `<span class="chip chip-out">Out of stock</span>` : `<span class="chip chip-spicy">Spicy available 🌶️</span>`}
        </div>
        <h3>${item.name}</h3>
        <p>${item.short}</p>
        <div class="menu-card-foot">
          <span class="price">${peso(item.price)}</span>
          ${out
            ? `<button class="btn btn-outline btn-sm" disabled>Out of Stock</button>`
            : `<a href="#item-${item.slug}" class="btn btn-outline btn-sm">View &amp; Order</a>`}
        </div>
      </div>
    </article>`;
}

function renderHome() {
  $("#bestSellers").innerHTML = MENU.slice(0, 3).map(cardHTML).join("");
}
function renderMenu() {
  $("#menuGrid").innerHTML = MENU.map(cardHTML).join("");
}

/* ---------- Product page ---------- */
const sel = { item: null, qty: 1 };

function renderItem(slug) {
  const item = bySlug(slug);
  if (!item) { location.hash = "#menu"; return; }
  sel.item = item;
  sel.qty = 1;

  $("#productImg").src = item.img;
  $("#productImg").alt = item.name;
  $("#productCode").textContent = item.id;
  $("#productName").textContent = item.name;
  $("#productDesc").textContent = item.desc;
  $("#productPrice").textContent = peso(item.price);
  $('input[name="spice"][value="regular"]').checked = true;
  $("#eggCheck").checked = false;
  $("#notesInput").value = "";
  $("#eggOption").hidden = !item.egg;
  $("#includesNote").hidden = item.egg;
  document.title = `${item.name} · Past Till`;
  updateItemUI();
}

function unitPrice() {
  return sel.item.price + (sel.item.egg && $("#eggCheck").checked ? FRIED_EGG_PRICE : 0);
}

function updateItemUI() {
  const left = available(sel.item.id);
  if (sel.qty > left) sel.qty = Math.max(1, left);
  $("#qtyVal").textContent = sel.qty;
  $("#qtyMinus").disabled = sel.qty <= 1;
  $("#qtyPlus").disabled = sel.qty >= left;
  $("#itemTotal").textContent = peso(unitPrice() * sel.qty);

  const hint = $("#stockHint");
  const soldOut = left <= 0;
  hint.className = "stock-hint" + (left < LOW_STOCK ? " low" : "");
  if ((state.stock[sel.item.id] || 0) <= 0) hint.textContent = "Out of stock for today";
  else if (soldOut) hint.textContent = "All remaining servings are in your cart";
  else hint.textContent = left < LOW_STOCK ? `Only ${left} left` : `${left} servings available`;

  $("#addCartBtn").disabled = soldOut;
  $("#orderNowBtn").disabled = soldOut;
}

function addSelectionToCart() {
  const item = sel.item;
  if (available(item.id) < sel.qty) { toast("Not enough servings left for that amount.", "error"); return false; }
  const line = {
    id: item.id,
    spicy: $('input[name="spice"]:checked').value === "spicy",
    egg: item.egg && $("#eggCheck").checked,
    notes: $("#notesInput").value.trim(),
    unit: unitPrice(),
    qty: sel.qty
  };
  const same = state.cart.find((l) => l.id === line.id && l.spicy === line.spicy && l.egg === line.egg && l.notes === line.notes);
  if (same) same.qty += line.qty; else state.cart.push(line);
  save();
  updateBadge(true);
  return true;
}

/* ---------- Cart ---------- */
function lineOpts(l) {
  const parts = [l.spicy ? "Spicy" : "Regular"];
  if (l.egg) parts.push("Fried Egg");
  return parts.join(" · ");
}

function renderCart() {
  const box = $("#cartContent");
  if (!state.cart.length) {
    box.innerHTML = `
      <div class="card cart-empty">
        <span class="icon-tile"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg></span>
        <h2>Your cart is empty</h2>
        <p class="small muted">Find something delicious on the menu.</p>
        <a href="#menu" class="btn btn-primary btn-sm">Browse Menu</a>
      </div>`;
    return;
  }
  const rows = state.cart.map((l, i) => {
    const item = byId(l.id);
    const canAdd = available(l.id) > 0;
    return `
      <div class="card cart-row">
        <img src="${item.img}" alt="${item.name}">
        <div>
          <span class="code">${item.id}</span>
          <h3>${item.name}</h3>
          <p class="opts">${lineOpts(l)} · ${peso(l.unit)} each</p>
          ${l.notes ? `<p class="note">“${esc(l.notes)}”</p>` : ""}
          <div class="stepper">
            <button type="button" data-act="dec" data-i="${i}" aria-label="Decrease" ${l.qty <= 1 ? "disabled" : ""}>−</button>
            <span>${l.qty}</span>
            <button type="button" data-act="inc" data-i="${i}" aria-label="Increase" ${canAdd ? "" : "disabled"}>+</button>
          </div>
        </div>
        <div class="cart-row-end">
          <span class="line-total">${peso(l.unit * l.qty)}</span>
          <button class="remove-btn" data-act="rm" data-i="${i}" aria-label="Remove ${item.name}">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>
          </button>
        </div>
      </div>`;
  }).join("");

  box.innerHTML = `
    <div class="cart-grid">
      <div class="cart-list">${rows}</div>
      <aside class="card summary-card">
        <h2>Order summary</h2>
        <div class="sum-row"><span>Items</span><span>${cartQty()}</span></div>
        <div class="sum-row"><span>Subtotal</span><span>${peso(cartTotal())}</span></div>
        <div class="sum-row sum-total"><span>Total</span><span>${peso(cartTotal())}</span></div>
        <hr>
        <p class="cod-note">Cash on Delivery only</p>
        <a href="#checkout" class="btn btn-primary btn-block">Proceed to Checkout</a>
        <a href="#menu" class="btn btn-outline btn-block">Add more items</a>
      </aside>
    </div>`;
}

$("#cartContent").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const i = +b.dataset.i;
  const l = state.cart[i];
  if (!l) return;
  if (b.dataset.act === "inc" && available(l.id) > 0) l.qty++;
  if (b.dataset.act === "dec" && l.qty > 1) l.qty--;
  if (b.dataset.act === "rm") { state.cart.splice(i, 1); toast("Removed from cart"); }
  save();
  updateBadge();
  renderCart();
});

/* ---------- Checkout ---------- */
function renderCheckout() {
  if (!state.cart.length) { location.hash = "#cart"; return; }
  $("#checkoutItems").innerHTML = state.cart.map((l) =>
    `<li><span>${l.qty} × ${byId(l.id).name} · ${lineOpts(l)}</span><span>${peso(l.unit * l.qty)}</span></li>`
  ).join("");
  $("#coSubtotal").textContent = peso(cartTotal());
  $("#coTotal").textContent = peso(cartTotal());
}

const form = $("#checkoutForm");

function setError(name, msg) {
  const field = form.elements[name].closest(".field");
  field.classList.toggle("invalid", !!msg);
  $(".field-error", field).textContent = msg || "";
}

function validate() {
  const f = form.elements;
  let ok = true;
  const name = f.name.value.trim();
  const mobile = f.mobile.value.replace(/[\s-]/g, "");
  const address = f.address.value.trim();
  const brgy = f.barangay.value;

  setError("name", name.length < 2 ? "Enter your full name." : "");
  setError("mobile", /^(09\d{9}|\+639\d{9})$/.test(mobile) ? "" : "Enter an 11-digit mobile number starting with 09.");
  setError("address", address.length < 4 ? "Enter your house number and street." : "");
  setError("barangay", brgy ? "" : "Select your barangay.");
  if (name.length < 2 || !/^(09\d{9}|\+639\d{9})$/.test(mobile) || address.length < 4 || !brgy) ok = false;
  return ok;
}

$$("input, select", form).forEach((el) => el.addEventListener("input", () => {
  if (el.closest(".field").classList.contains("invalid")) validate();
}));

$("#sampleBtn").addEventListener("click", () => {
  const f = form.elements;
  f.name.value = "Maria Santos";
  f.mobile.value = "0917 555 0123";
  f.address.value = "12 Eagle Street, Sitio Veterans";
  f.barangay.value = "Bagong Silangan";
  f.landmark.value = "Near the basketball court";
  validate();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!state.cart.length) { location.hash = "#cart"; return; }
  if (!validate()) {
    toast("Check the highlighted fields.", "error");
    const first = $(".field.invalid input, .field.invalid select", form);
    if (first) first.focus();
    return;
  }
  // Stock check per menu item
  for (const item of MENU) {
    const need = inCartFor(item.id);
    if (need > (state.stock[item.id] || 0)) {
      toast(`Only ${state.stock[item.id]} ${item.name} left. Update your cart.`, "error");
      return;
    }
  }
  const f = form.elements;
  const order = {
    no: "PT-" + state.nextNo++,
    time: new Date().toISOString(),
    name: f.name.value.trim(),
    mobile: f.mobile.value.trim(),
    address: `${f.address.value.trim()}, ${f.barangay.value}`,
    landmark: f.landmark.value.trim(),
    status: "preparing",
    total: cartTotal(),
    items: state.cart.map((l) => ({ id: l.id, name: byId(l.id).name, qty: l.qty, spicy: l.spicy, egg: l.egg, notes: l.notes, unit: l.unit }))
  };
  state.cart.forEach((l) => { state.stock[l.id] = Math.max(0, state.stock[l.id] - l.qty); });
  state.orders.unshift(order);
  state.cart = [];
  state.lastOrder = order.no;
  save();
  form.reset();
  updateBadge();
  location.hash = "#confirmed";
});

/* ---------- Confirmation ---------- */
function renderConfirmed() {
  const o = state.orders.find((x) => x.no === state.lastOrder);
  if (!o) { location.hash = "#home"; return; }
  const st = STATUS[o.status];
  $("#confirmContent").innerHTML = `
    <span class="check-badge"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></span>
    <p class="kicker">05 / Order confirmed</p>
    <h1>Thanks for ordering!</h1>
    <p class="order-no">Order ${o.no}</p>
    <span class="status ${st.cls}">${st.label}</span>
    <p class="muted">${o.status === "completed" ? "Your order has been delivered. Enjoy your pastil!" :
      o.status === "ontheway" ? "Your pastil is on the way. Please have cash ready." :
      "We’re preparing your pastil. Please have cash ready when your order arrives."}</p>
    <hr>
    <div class="confirm-due"><span>Total due on delivery</span><strong>${peso(o.total)}</strong></div>
    <ul class="confirm-items">
      ${o.items.map((l) => `<li>${l.qty} × ${l.name} · ${lineOpts(l)}</li>`).join("")}
    </ul>
    <a href="#home" class="btn btn-primary btn-sm">Back to Home</a>`;
}

/* ---------- Admin: stock ---------- */
let draftStock = null;

function renderStock() {
  if (!draftStock) draftStock = { ...state.stock };
  $("#stockList").innerHTML = MENU.map((item) => {
    const n = draftStock[item.id];
    const flag = n <= 0 ? "Out of stock" : n < LOW_STOCK ? "Low stock" : "";
    return `
      <div class="stock-row">
        <div class="stock-item">
          <img src="${item.img}" alt="">
          <div><h3>${item.id} / ${item.name}</h3><p>${peso(item.price)}</p></div>
        </div>
        <div class="stock-ctrl">
          <div class="stock-btns">
            <button type="button" data-stock="dec" data-id="${item.id}">− Reduce</button>
            <input type="number" min="0" max="999" value="${n}" data-id="${item.id}" aria-label="${item.name} servings">
            <button type="button" class="add" data-stock="inc" data-id="${item.id}">+ Add Stock</button>
          </div>
          ${flag ? `<span class="stock-flag">${flag}</span>` : ""}
        </div>
      </div>`;
  }).join("");
  const dirty = MENU.some((m) => draftStock[m.id] !== state.stock[m.id]);
  $("#unsavedNote").hidden = !dirty;
}

$("#stockList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-stock]");
  if (!b) return;
  const id = b.dataset.id;
  draftStock[id] = Math.max(0, Math.min(999, draftStock[id] + (b.dataset.stock === "inc" ? 1 : -1)));
  renderStock();
});
$("#stockList").addEventListener("change", (e) => {
  if (e.target.matches("input[data-id]")) {
    const v = parseInt(e.target.value, 10);
    draftStock[e.target.dataset.id] = isNaN(v) ? 0 : Math.max(0, Math.min(999, v));
    renderStock();
  }
});
$("#saveStockBtn").addEventListener("click", () => {
  state.stock = { ...draftStock };
  save();
  renderStock();
  toast("Stock saved");
});

/* ---------- Admin: orders ---------- */
let orderFilter = "all";

function renderOrders() {
  const today = state.orders.filter((o) => new Date(o.time).toDateString() === todayKey());
  const count = (s) => state.orders.filter((o) => o.status === s).length;
  $("#orderStats").innerHTML = `
    <div class="stat"><strong>${today.length}</strong><span>Total Orders Today</span></div>
    <div class="stat"><strong>${count("preparing")}</strong><span>Preparing</span></div>
    <div class="stat"><strong>${count("ontheway")}</strong><span>On the Way</span></div>
    <div class="stat"><strong>${count("completed")}</strong><span>Completed</span></div>`;

  $$("#filterTabs .filter").forEach((b) => b.classList.toggle("active", b.dataset.filter === orderFilter));

  const list = state.orders
    .filter((o) => orderFilter === "all" || o.status === orderFilter)
    .sort((a, b) => parseInt(b.no.slice(3), 10) - parseInt(a.no.slice(3), 10));

  if (!list.length) {
    $("#orderList").innerHTML = `<div class="order-empty">No ${orderFilter === "all" ? "" : STATUS[orderFilter].label.toLowerCase() + " "}orders right now.</div>`;
    return;
  }

  $("#orderList").innerHTML = list.map((o) => `
    <article class="order-card">
      <div>
        <p class="order-meta">${o.no} / ${timeLabel(o.time)}</p>
        <h3>${esc(o.name)}</h3>
        <p class="contact">${esc(o.mobile)}</p>
        <p class="contact">${esc(o.address)}${o.landmark ? " · " + esc(o.landmark) : ""}</p>
      </div>
      <div class="order-items">
        ${o.items.map((l) => `<div>${l.qty} × ${l.name} · ${lineOpts(l)}${l.notes ? ` <span class="notes">“${esc(l.notes)}”</span>` : ""}</div>`).join("")}
        <p class="order-total">${peso(o.total)}</p>
      </div>
      <select class="status-select ${STATUS[o.status].cls}" data-no="${o.no}" aria-label="Status for ${o.no}">
        ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${v.label}</option>`).join("")}
      </select>
    </article>`).join("");
}

$("#filterTabs").addEventListener("click", (e) => {
  const b = e.target.closest(".filter");
  if (!b) return;
  orderFilter = b.dataset.filter;
  renderOrders();
});
$("#orderList").addEventListener("change", (e) => {
  if (!e.target.matches(".status-select")) return;
  const o = state.orders.find((x) => x.no === e.target.dataset.no);
  o.status = e.target.value;
  save();
  renderOrders();
  toast(`${o.no} marked as ${STATUS[o.status].label}`);
});

/* ---------- Lightbox ---------- */
function openLightbox() {
  $("#lightboxImg").src = sel.item.img;
  $("#lightboxImg").alt = sel.item.name;
  $("#lightboxCap").textContent = `${sel.item.id} / ${sel.item.name}`;
  $("#lightbox").hidden = false;
  $("#lightboxClose").focus();
}
function closeLightbox() {
  $("#lightbox").hidden = true;
  $("#productImgBtn").focus();
}
$("#productImgBtn").addEventListener("click", openLightbox);
$("#enlargeBtn").addEventListener("click", openLightbox);
$("#lightboxClose").addEventListener("click", closeLightbox);
$("#lightbox").addEventListener("click", (e) => { if (e.target.id === "lightbox") closeLightbox(); });

/* ---------- Drawer ---------- */
function setDrawer(open) {
  $("#drawer").classList.toggle("open", open);
  $("#drawer").setAttribute("aria-hidden", !open);
  $("#drawerBackdrop").hidden = !open;
  $("#menuToggle").setAttribute("aria-expanded", open);
  document.body.style.overflow = open ? "hidden" : "";
}
$("#menuToggle").addEventListener("click", () => setDrawer(true));
$("#drawerClose").addEventListener("click", () => setDrawer(false));
$("#drawerBackdrop").addEventListener("click", () => setDrawer(false));
$$(".drawer-nav a").forEach((a) => a.addEventListener("click", () => setDrawer(false)));

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("#lightbox").hidden) closeLightbox();
  else if ($("#drawer").classList.contains("open")) setDrawer(false);
});

/* ---------- Product page controls ---------- */
$("#qtyMinus").addEventListener("click", () => { if (sel.qty > 1) { sel.qty--; updateItemUI(); } });
$("#qtyPlus").addEventListener("click", () => { if (sel.qty < available(sel.item.id)) { sel.qty++; updateItemUI(); } });
$("#eggCheck").addEventListener("change", updateItemUI);
$("#addCartBtn").addEventListener("click", () => {
  if (addSelectionToCart()) { toast(`Added to cart! ${sel.qty} × ${sel.item.name}`); sel.qty = 1; updateItemUI(); }
});
$("#orderNowBtn").addEventListener("click", () => {
  if (addSelectionToCart()) location.hash = "#checkout";
});

/* ---------- Router ---------- */
const TITLES = {
  home: "Past Till · Filipino Pastil, Quezon City", menu: "Order Now · Past Till",
  location: "Location · Past Till", cart: "Your cart · Past Till", checkout: "Checkout · Past Till",
  confirmed: "Order confirmed · Past Till", admin: "Admin · Past Till"
};

function route() {
  const hash = location.hash.replace(/^#/, "") || "home";
  let page = hash, slug = null, adminView = "stock";

  if (hash.startsWith("item-")) { page = "item"; slug = hash.slice(5); }
  if (hash === "admin-orders") { page = "admin"; adminView = "orders"; }
  if (!$(`[data-page="${page}"]`)) page = "home";

  const isAdmin = page === "admin";
  $("#shopHeader").hidden = isAdmin;
  $("#shopFooter").hidden = isAdmin;
  $("#adminHeader").hidden = !isAdmin;
  $("#adminFooter").hidden = !isAdmin;

  $$(".page").forEach((p) => {
    const on = p.dataset.page === page;
    p.hidden = !on;
    p.classList.toggle("entering", on);
  });

  const navKey = page === "item" ? "menu" : page;
  $$("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === navKey));

  document.title = TITLES[page] || TITLES.home;

  if (page === "home") renderHome();
  if (page === "menu") renderMenu();
  if (page === "item") renderItem(slug);
  if (page === "cart") renderCart();
  if (page === "checkout") renderCheckout();
  if (page === "confirmed") renderConfirmed();
  if (isAdmin) {
    $("#adminStock").hidden = adminView !== "stock";
    $("#adminOrders").hidden = adminView !== "orders";
    $$(".admin-tab").forEach((t) => t.classList.toggle("active", t.dataset.admin === adminView));
    if (adminView === "stock") { draftStock = null; renderStock(); } else renderOrders();
  }

  setDrawer(false);
  if ($("#toast").classList.contains("error")) $("#toast").className = "toast";
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", route);

// Keep tabs in sync (e.g. shop open in one tab, admin in another)
window.addEventListener("storage", (e) => {
  if (e.key !== STORAGE_KEY || !e.newValue) return;
  try { state = { ...defaultState(), ...JSON.parse(e.newValue) }; } catch (err) { return; }
  updateBadge();
  route();
});

updateBadge();
route();
