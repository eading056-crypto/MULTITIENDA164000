let products = [];
let orders = [];

const $ = (id) => document.getElementById(id);
const gs = (n) => new Intl.NumberFormat("es-PY").format(Number(n || 0)) + " Gs";

function parseList(t) {
  return t.split(",").map((x) => x.trim()).filter(Boolean);
}

function parseStock(text, sizes) {
  const stock = {};
  text.split("\n").forEach((line) => {
    const [k, v] = line.split(":");
    if (k && v) stock[k.trim()] = Number(v.trim() || 0);
  });
  sizes.forEach((s) => { if (stock[s] === undefined) stock[s] = 0; });
  return stock;
}

function showMsg(id, msg) {
  $(id).textContent = msg;
}

async function checkSession() {
  if (CONFIG_MISSING) {
    $("loginMsg").textContent = "Falta configurar Supabase en config.js.";
    return;
  }
  const { data } = await db.auth.getSession();
  if (data.session) showPanel();
}

async function showPanel() {
  $("loginBox").classList.add("hidden");
  $("adminPanel").classList.remove("hidden");
  await loadProducts();
  await loadOrders();
  await loadSiteEditor();
  await loadPromotions();
}

$("loginBtn").addEventListener("click", async () => {
  if (CONFIG_MISSING) {
    $("loginMsg").textContent = "Falta configurar Supabase en config.js.";
    return;
  }
  const email = $("email").value.trim();
  const password = $("password").value;
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) {
    $("loginMsg").textContent = "No se pudo entrar: " + error.message;
    return;
  }
  showPanel();
});

$("logout").addEventListener("click", async () => {
  if (db) await db.auth.signOut();
  location.reload();
});

async function loadProducts() {
  const { data, error } = await db.from("products").select("*").order("created_at", { ascending: false });
  if (error) {
    alert("Error cargando productos: " + error.message);
    return;
  }
  products = data || [];
  renderAdmin();
}

async function loadOrders() {
  const { data, error } = await db.from("orders").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) {
    $("ordersList").innerHTML = "<p>Error cargando pedidos: " + error.message + "</p>";
    return;
  }
  orders = data || [];
  renderOrders();
}

async function uploadPhoto(file) {
  if (!file) return $("currentImageUrl").value || null;

  const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]/g, "-");
  const path = `products/${Date.now()}-${safeName}`;

  const { error } = await db.storage.from("product-images").upload(path, file, {
    cacheControl: "3600",
    upsert: false
  });
  if (error) throw error;

  const { data } = db.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

$("photo").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  $("photoPreview").innerHTML = `<img src="${url}" alt="Vista previa">`;
});

$("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  showMsg("formMsg", "Guardando...");

  try {
    const sizes = parseList($("sizes").value);
    const imageUrl = await uploadPhoto($("photo").files[0]);

    const product = {
      name: $("name").value.trim(),
      code: $("code").value.trim() || "S/C",
      category: $("category").value,
      price: Number($("price").value),
      old_price: $("oldPrice").value ? Number($("oldPrice").value) : null,
      image_url: imageUrl,
      colors: parseList($("colors").value),
      sizes,
      stock: parseStock($("stock").value, sizes),
      is_active: $("isActive").checked
    };

    if (!product.colors.length || !product.sizes.length) {
      showMsg("formMsg", "Cargá al menos un color y un talle.");
      return;
    }

    const id = $("editId").value;
    const query = id
      ? db.from("products").update(product).eq("id", id)
      : db.from("products").insert(product);

    const { error } = await query;
    if (error) throw error;

    $("productForm").reset();
    $("editId").value = "";
    $("currentImageUrl").value = "";
    $("photoPreview").textContent = "Sin foto";
    $("isActive").checked = true;

    showMsg("formMsg", "Producto guardado correctamente.");
    await loadProducts();
  } catch (err) {
    showMsg("formMsg", "Error: " + err.message);
  }
});

function thumb(p) {
  return p.image_url ? `<img src="${p.image_url}" alt="${p.name}">` : "🛍️";
}

function renderAdmin() {
  $("adminList").innerHTML = products.map((p) =>
    `<div class="admin-item">
      <div class="admin-thumb">${thumb(p)}</div>
      <div class="admin-info">
        <strong>${p.name}</strong>
        <small>COD ${p.code || "S/C"} | ${p.category} | ${gs(p.price)} ${p.is_active ? "" : "| OCULTO"}</small>
        <small>Talles: ${(p.sizes || []).join(", ")} | Colores: ${(p.colors || []).join(", ")}</small>
      </div>
      <div class="admin-actions">
        <button onclick="editProduct('${p.id}')">EDITAR</button>
        <button class="delete" onclick="deleteProduct('${p.id}')">ELIMINAR</button>
      </div>
    </div>`
  ).join("") || "<p>No hay productos cargados.</p>";
}

function editProduct(id) {
  const p = products.find((x) => x.id === id);
  $("editId").value = p.id;
  $("currentImageUrl").value = p.image_url || "";
  $("name").value = p.name || "";
  $("code").value = p.code || "";
  $("category").value = p.category || "Camperas";
  $("price").value = p.price || 0;
  $("oldPrice").value = p.old_price || "";
  $("colors").value = (p.colors || []).join(", ");
  $("sizes").value = (p.sizes || []).join(", ");
  $("stock").value = Object.entries(p.stock || {}).map(([k, v]) => `${k}:${v}`).join("\n");
  $("isActive").checked = !!p.is_active;
  $("photoPreview").innerHTML = p.image_url ? `<img src="${p.image_url}" alt="Vista previa">` : "Sin foto";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteProduct(id) {
  if (!confirm("¿Eliminar este producto?")) return;
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) alert("Error eliminando: " + error.message);
  await loadProducts();
}

$("cancelEdit").addEventListener("click", () => {
  $("productForm").reset();
  $("editId").value = "";
  $("currentImageUrl").value = "";
  $("photoPreview").textContent = "Sin foto";
  $("isActive").checked = true;
});

function renderOrders() {
  $("ordersList").innerHTML = orders.map((o) => {
    const items = (o.items || []).map((i) => `${i.name} (${i.size}/${i.color}) x${i.qty}`).join(" | ");
    return `<div class="order-item">
      <div>
        <strong>${o.customer_name}</strong>
        <small>${new Date(o.created_at).toLocaleString("es-PY")} | ${o.customer_phone}</small>
        <small>${o.customer_address || ""} | ${o.delivery_method || ""} | ${o.payment_method || ""}</small>
        <small>${items}</small>
        <small>Total: ${gs(o.total)} | Reserva 10%: ${gs(o.reserve_10)}</small>
        <span class="order-status">${o.status}</span>
      </div>
      <div class="admin-actions">
        <button onclick="updateOrder('${o.id}','atendido')">ATENDIDO</button>
        <button onclick="updateOrder('${o.id}','pendiente')">PENDIENTE</button>
      </div>
    </div>`;
  }).join("") || "<p>Todavía no hay pedidos.</p>";
}

async function updateOrder(id, status) {
  const { error } = await db.from("orders").update({ status }).eq("id", id);
  if (error) alert("Error actualizando pedido: " + error.message);
  await loadOrders();
  await loadSiteEditor();
  await loadPromotions();
}

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    $("productsTab").classList.toggle("hidden", btn.dataset.tab !== "productsTab");
    $("ordersTab").classList.toggle("hidden", btn.dataset.tab !== "ordersTab");
  });
});

$("refreshData").addEventListener("click", async () => {
  await loadProducts();
  await loadOrders();
  await loadSiteEditor();
  await loadPromotions();
});

checkSession();


async function uploadGenericImage(file, folder) {
  if (!file) return null;
  const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]/g, "-");
  const path = `${folder}/${Date.now()}-${safeName}`;
  const { error } = await db.storage.from("product-images").upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw error;
  const { data } = db.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

async function loadSiteEditor() {
  const { data, error } = await db.from("site_sections").select("*");
  if (error) return;

  const hero = (data || []).find((s) => s.id === "hero");
  const announcement = (data || []).find((s) => s.id === "announcement");

  if (hero) {
    $("heroEditTitle").value = hero.title || "";
    $("heroEditSubtitle").value = hero.subtitle || "";
    $("heroEditButtonText").value = hero.button_text || "";
    $("heroEditButtonLink").value = hero.button_link || "";
    $("heroEditActive").checked = !!hero.is_active;
    $("heroEditPreview").innerHTML = hero.image_url ? `<img src="${hero.image_url}" alt="Portada">` : "Sin imagen";
    $("heroEditPreview").dataset.url = hero.image_url || "";
  }
  if (announcement) {
    $("announcementEditTitle").value = announcement.title || "";
    $("announcementEditSubtitle").value = announcement.subtitle || "";
    $("announcementEditActive").checked = !!announcement.is_active;
  }
}

$("heroEditImage").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $("heroEditPreview").innerHTML = `<img src="${URL.createObjectURL(file)}" alt="Vista previa">`;
});

$("heroForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("heroMsg").textContent = "Guardando portada...";
  try {
    const uploaded = await uploadGenericImage($("heroEditImage").files[0], "site");
    const payload = {
      id: "hero",
      title: $("heroEditTitle").value,
      subtitle: $("heroEditSubtitle").value,
      button_text: $("heroEditButtonText").value,
      button_link: $("heroEditButtonLink").value || "#catalogo",
      image_url: uploaded || $("heroEditPreview").dataset.url || null,
      is_active: $("heroEditActive").checked,
      updated_at: new Date().toISOString()
    };
    const { error } = await db.from("site_sections").upsert(payload);
    if (error) throw error;
    $("heroMsg").textContent = "Portada guardada.";
    await loadSiteEditor();
  } catch (err) {
    $("heroMsg").textContent = "Error: " + err.message;
  }
});

$("announcementForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("announcementMsg").textContent = "Guardando texto...";
  try {
    const payload = {
      id: "announcement",
      title: $("announcementEditTitle").value,
      subtitle: $("announcementEditSubtitle").value,
      is_active: $("announcementEditActive").checked,
      updated_at: new Date().toISOString()
    };
    const { error } = await db.from("site_sections").upsert(payload);
    if (error) throw error;
    $("announcementMsg").textContent = "Texto guardado.";
  } catch (err) {
    $("announcementMsg").textContent = "Error: " + err.message;
  }
});

let promotions = [];

$("promoImage").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $("promoPreview").innerHTML = `<img src="${URL.createObjectURL(file)}" alt="Vista previa">`;
});

async function loadPromotions() {
  const { data, error } = await db.from("promotions").select("*").order("created_at", { ascending: false });
  if (error) {
    $("promosList").innerHTML = "<p>Error cargando promociones: " + error.message + "</p>";
    return;
  }
  promotions = data || [];
  renderPromotions();
}

$("promoForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("promoMsg").textContent = "Guardando...";
  try {
    const uploaded = await uploadGenericImage($("promoImage").files[0], "promotions");
    const id = $("promoEditId").value;
    const payload = {
      type: $("promoType").value,
      title: $("promoTitle").value,
      description: $("promoDescription").value,
      button_text: $("promoButtonText").value,
      button_link: $("promoButtonLink").value || "#catalogo",
      image_url: uploaded || $("promoCurrentImageUrl").value || null,
      starts_at: $("promoStart").value || null,
      ends_at: $("promoEnd").value || null,
      is_active: $("promoActive").checked
    };
    const query = id ? db.from("promotions").update(payload).eq("id", id) : db.from("promotions").insert(payload);
    const { error } = await query;
    if (error) throw error;

    $("promoForm").reset();
    $("promoEditId").value = "";
    $("promoCurrentImageUrl").value = "";
    $("promoPreview").textContent = "Sin imagen";
    $("promoActive").checked = true;
    $("promoMsg").textContent = "Guardado correctamente.";
    await loadPromotions();
  } catch (err) {
    $("promoMsg").textContent = "Error: " + err.message;
  }
});

function renderPromotions() {
  $("promosList").innerHTML = promotions.map((p) => `
    <div class="admin-item">
      <div class="admin-thumb">${p.image_url ? `<img src="${p.image_url}" alt="${p.title}">` : "🏷️"}</div>
      <div class="admin-info">
        <strong>${p.title}</strong>
        <small>${(p.type || "").toUpperCase()} | ${p.is_active ? "VISIBLE" : "OCULTO"}</small>
        <small>${p.description || ""}</small>
      </div>
      <div class="admin-actions">
        <button onclick="editPromotion('${p.id}')">EDITAR</button>
        <button class="delete" onclick="deletePromotion('${p.id}')">ELIMINAR</button>
      </div>
    </div>
  `).join("") || "<p>Todavía no hay ofertas ni sorteos.</p>";
}

function editPromotion(id) {
  const p = promotions.find((x) => x.id === id);
  $("promoEditId").value = p.id;
  $("promoCurrentImageUrl").value = p.image_url || "";
  $("promoType").value = p.type || "oferta";
  $("promoTitle").value = p.title || "";
  $("promoDescription").value = p.description || "";
  $("promoButtonText").value = p.button_text || "";
  $("promoButtonLink").value = p.button_link || "";
  $("promoStart").value = p.starts_at || "";
  $("promoEnd").value = p.ends_at || "";
  $("promoActive").checked = !!p.is_active;
  $("promoPreview").innerHTML = p.image_url ? `<img src="${p.image_url}" alt="Promo">` : "Sin imagen";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deletePromotion(id) {
  if (!confirm("¿Eliminar esta oferta/sorteo?")) return;
  const { error } = await db.from("promotions").delete().eq("id", id);
  if (error) alert("Error eliminando: " + error.message);
  await loadPromotions();
}
