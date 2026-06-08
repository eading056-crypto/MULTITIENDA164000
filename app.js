let products = [];
let cart = JSON.parse(localStorage.getItem("mt1640_cart_real") || "[]");
let currentCategory = "Todos";

const $ = (id) => document.getElementById(id);
const gs = (n) => new Intl.NumberFormat("es-PY").format(Number(n || 0)) + " Gs";
const saveCart = () => localStorage.setItem("mt1640_cart_real", JSON.stringify(cart));

function showStatus(message, isError = false) {
  const el = $("status");
  el.textContent = message;
  el.classList.toggle("error", isError);
}

async function loadProducts() {
  if (CONFIG_MISSING) {
    showStatus("Falta configurar Supabase en config.js. La tienda real todavía no está conectada.", true);
    return;
  }

  const { data, error } = await db
    .from("products")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    showStatus("Error cargando productos: " + error.message, true);
    return;
  }

  products = data || [];
  showStatus(products.length ? "" : "Todavía no hay productos cargados.");
  renderFilters();
  renderProducts();
}

function categories() {
  return ["Todos", ...new Set(products.map((p) => p.category))];
}

function renderFilters() {
  $("filters").innerHTML = categories().map((c) =>
    `<button class="filter ${c === currentCategory ? "active" : ""}" onclick="setCategory('${c.replaceAll("'", "\'")}')">${c.toUpperCase()}</button>`
  ).join("");
}

function setCategory(c) {
  currentCategory = c;
  renderFilters();
  renderProducts();
}

function getStock(p, size) {
  return Number((p.stock || {})[size] || 0);
}

function productImage(p) {
  return p.image_url ? `<img src="${p.image_url}" alt="${p.name}">` : "🛍️";
}

function renderProducts() {
  const q = $("search").value.toLowerCase().trim();
  const list = products.filter((p) =>
    (currentCategory === "Todos" || p.category === currentCategory) &&
    ((p.name || "").toLowerCase().includes(q) || (p.code || "").toLowerCase().includes(q) || (p.category || "").toLowerCase().includes(q))
  );

  $("products").innerHTML = list.map((p) => {
    const sizes = p.sizes || [];
    const colors = p.colors || [];
    const first = sizes[0] || "Único";
    return `<article class="product">
      <div class="pimg">${p.old_price ? `<span class="sale">OFERTA</span>` : ""}${productImage(p)}</div>
      <div class="pbody">
        <h3>${p.name}</h3>
        <p class="code">COD ${p.code || "S/C"} | ${p.category}</p>
        <div class="price">${gs(p.price)} ${p.old_price ? `<span class="old">${gs(p.old_price)}</span>` : ""}</div>
        <div class="selects">
          <select id="size-${p.id}" onchange="updateStock('${p.id}')">${sizes.map((s) => `<option>${s}</option>`).join("")}</select>
          <select id="color-${p.id}">${colors.map((c) => `<option>${c}</option>`).join("")}</select>
        </div>
        <div class="qty"><span>CANTIDAD</span><input id="qty-${p.id}" type="number" min="1" value="1"></div>
        <p class="stock" id="stock-${p.id}">Stock: ${getStock(p, first)}</p>
        <button class="add" onclick="addToCart('${p.id}')">AGREGAR AL CARRITO</button>
      </div>
    </article>`;
  }).join("") || "<p>No hay productos cargados todavía.</p>";
}

function updateStock(id) {
  const p = products.find((x) => x.id === id);
  const size = $(`size-${id}`).value;
  $(`stock-${id}`).textContent = `Stock: ${getStock(p, size)}`;
}

function addToCart(id) {
  const p = products.find((x) => x.id === id);
  const size = $(`size-${id}`).value;
  const color = $(`color-${id}`).value;
  const qty = Math.max(1, Number($(`qty-${id}`).value || 1));
  const available = getStock(p, size);
  const existing = cart.find((i) => i.id === id && i.size === size && i.color === color);
  const inCart = existing ? existing.qty : 0;

  if (inCart + qty > available) {
    alert(`Solo hay ${available} unidades disponibles en talle ${size}.`);
    return;
  }

  if (existing) existing.qty += qty;
  else cart.push({ id: p.id, name: p.name, code: p.code, price: p.price, size, color, qty });

  saveCart();
  renderCart();
  openCart();
}

function renderCart() {
  $("cartCount").textContent = cart.reduce((s, i) => s + i.qty, 0);
  $("cartItems").innerHTML = cart.length ? cart.map((i, index) =>
    `<div class="cart-item">
      <div><strong>${i.name}</strong><small>COD ${i.code || "S/C"} | Talle ${i.size} | ${i.color}</small><small>${gs(i.price)} x ${i.qty}</small></div>
      <button onclick="removeCart(${index})">Quitar</button>
    </div>`
  ).join("") : "<p>Tu carrito está vacío.</p>";

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  $("total").textContent = gs(total);
  $("reserve").textContent = gs(Math.round(total * 0.10));
}

function removeCart(index) {
  cart.splice(index, 1);
  saveCart();
  renderCart();
}

function openCart() { $("cart").classList.add("open"); $("overlay").classList.add("show"); }
function closeCart() { $("cart").classList.remove("open"); $("overlay").classList.remove("show"); }

async function createOrder(total, reserve) {
  if (CONFIG_MISSING) return null;
  const order = {
    customer_name: $("clientName").value || "Cliente",
    customer_phone: $("clientPhone").value || "Sin teléfono",
    customer_address: $("clientAddress").value || "Sin dirección",
    delivery_method: $("delivery").value,
    payment_method: $("payment").value,
    items: cart,
    total,
    reserve_10: reserve,
    status: "pendiente"
  };
  const { data, error } = await db.from("orders").insert(order).select().single();
  if (error) {
    alert("El pedido se enviará por WhatsApp, pero no se pudo registrar en el panel: " + error.message);
    return null;
  }
  return data;
}

$("checkout").addEventListener("click", async () => {
  if (!cart.length) {
    alert("Agregá productos al carrito.");
    return;
  }
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const reserve = Math.round(total * 0.10);
  const savedOrder = await createOrder(total, reserve);

  const items = cart.map((i) =>
    `• ${i.name} COD ${i.code || "S/C"} | Talle ${i.size} | Color ${i.color} | Cant. ${i.qty} = ${gs(i.price * i.qty)}`
  ).join("%0A");

  const orderLine = savedOrder ? `Pedido: ${savedOrder.id}%0A` : "";
  const text = `Hola Multitienda 1640, quiero confirmar este pedido:%0A%0A${orderLine}Cliente: ${encodeURIComponent($("clientName").value || "Cliente")}%0ATeléfono: ${encodeURIComponent($("clientPhone").value || "Sin teléfono")}%0ADirección: ${encodeURIComponent($("clientAddress").value || "Sin dirección")}%0AEntrega: ${encodeURIComponent($("delivery").value)}%0APago: ${encodeURIComponent($("payment").value)}%0A%0A${items}%0A%0ATotal: ${gs(total)}%0AReserva 10%: ${gs(reserve)}`;

  window.open(`https://wa.me/${MT_CONFIG.WHATSAPP_NUMBER}?text=${text}`, "_blank");
  cart = [];
  saveCart();
  renderCart();
  closeCart();
});

$("openCart").addEventListener("click", openCart);
$("closeCart").addEventListener("click", closeCart);
$("overlay").addEventListener("click", closeCart);
$("search").addEventListener("input", renderProducts);

renderCart();
loadSiteContent();
loadProducts();


async function loadSiteContent() {
  if (CONFIG_MISSING) return;

  const { data: sections } = await db.from("site_sections").select("*").eq("is_active", true);
  const hero = (sections || []).find((s) => s.id === "hero");
  const announcement = (sections || []).find((s) => s.id === "announcement");

  if (announcement?.title) $("announcementText").textContent = announcement.title;
  if (hero) {
    if (hero.title) $("heroTitle").textContent = hero.title;
    if (hero.subtitle) $("heroSubtitle").textContent = hero.subtitle;
    if (hero.button_text) $("heroButton").textContent = hero.button_text;
    if (hero.button_link) $("heroButton").href = hero.button_link;
    if (hero.image_url) {
      $("heroImage").style.backgroundImage = `linear-gradient(rgba(255,255,255,.2), rgba(255,255,255,.2)), url('${hero.image_url}')`;
      $("heroImage").style.backgroundSize = "cover";
      $("heroImage").style.backgroundPosition = "center";
    }
  }

  const { data: promos } = await db
    .from("promotions")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  $("promoStrip").innerHTML = (promos || []).map((p) => `
    <article class="promo-card ${p.image_url ? "image" : ""}" ${p.image_url ? `style="background-image:url('${p.image_url}')"` : ""}>
      <div>
        <small>${(p.type || "promo").toUpperCase()}</small>
        <h3>${p.title}</h3>
        <p>${p.description || ""}</p>
      </div>
      ${p.button_text ? `<a href="${p.button_link || "#catalogo"}">${p.button_text}</a>` : ""}
    </article>
  `).join("");
}
