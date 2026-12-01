// ---------- Utilitaires ----------
const SHIPPING_FREE_FROM = 150;
const SHIPPING_COST = 9.9;
const fmt = (n) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Panier (localStorage) ----------
const Cart = {
  key: "fvs-cart",
  read() {
    try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch { return {}; }
  },
  write(c) {
    try { localStorage.setItem(this.key, JSON.stringify(c)); } catch {}
    updateCartBadge();
  },
  add(id, qty = 1) {
    const c = this.read();
    const p = findProduct(id);
    c[id] = Math.min((c[id] || 0) + qty, p ? p.stock : 99);
    this.write(c);
  },
  set(id, qty) {
    const c = this.read();
    if (qty <= 0) delete c[id]; else c[id] = Math.min(qty, findProduct(id)?.stock ?? 99);
    this.write(c);
  },
  clear() { this.write({}); },
  lines() {
    return Object.entries(this.read())
      .map(([id, qty]) => ({ product: findProduct(id), qty }))
      .filter((l) => l.product);
  },
  count() { return this.lines().reduce((s, l) => s + l.qty, 0); },
  totals() {
    const subtotal = this.lines().reduce((s, l) => s + l.qty * l.product.price, 0);
    const shipping = subtotal === 0 || subtotal >= SHIPPING_FREE_FROM ? 0 : SHIPPING_COST;
    const total = subtotal + shipping;
    return { subtotal, shipping, total, vat: total - total / 1.2 };
  },
};

// ---------- Visuels produits (SVG) ----------
const ICONS = {
  dome: '<ellipse cx="60" cy="70" rx="38" ry="10" fill="var(--ink-2)"/><path d="M26 70a34 30 0 0 1 68 0z" fill="var(--ink-1)"/><circle cx="60" cy="58" r="11" fill="#0b1220"/><circle cx="60" cy="58" r="5" fill="var(--accent)"/>',
  bullet: '<rect x="22" y="40" width="70" height="28" rx="12" fill="var(--ink-1)"/><rect x="84" y="36" width="14" height="36" rx="4" fill="var(--ink-2)"/><circle cx="91" cy="54" r="7" fill="#0b1220"/><circle cx="91" cy="54" r="3" fill="var(--accent)"/><rect x="40" y="68" width="8" height="18" fill="var(--ink-2)"/><rect x="28" y="84" width="32" height="6" rx="3" fill="var(--ink-2)"/>',
  ptz: '<rect x="52" y="18" width="16" height="16" fill="var(--ink-2)"/><rect x="38" y="32" width="44" height="12" rx="4" fill="var(--ink-1)"/><circle cx="60" cy="70" r="28" fill="var(--ink-1)"/><circle cx="60" cy="72" r="12" fill="#0b1220"/><circle cx="60" cy="72" r="5" fill="var(--accent)"/>',
  solar: '<rect x="18" y="20" width="44" height="30" rx="3" fill="var(--accent)" opacity=".85"/><path d="M18 35h44M33 20v30M48 20v30" stroke="#fff" stroke-width="1.5" opacity=".6"/><rect x="56" y="58" width="46" height="24" rx="10" fill="var(--ink-1)"/><circle cx="95" cy="70" r="6" fill="#0b1220"/><path d="M40 50v20h16" stroke="var(--ink-2)" stroke-width="4" fill="none"/>',
  indoor: '<circle cx="60" cy="50" r="26" fill="var(--ink-1)"/><circle cx="60" cy="50" r="10" fill="#0b1220"/><circle cx="60" cy="50" r="4" fill="var(--accent)"/><path d="M40 88h40l-6-14H46z" fill="var(--ink-2)"/>',
  nvr: '<rect x="14" y="40" width="92" height="34" rx="4" fill="var(--ink-1)"/><circle cx="26" cy="57" r="3" fill="var(--accent)"/><circle cx="36" cy="57" r="3" fill="#4ade80"/><rect x="60" y="51" width="38" height="12" rx="2" fill="#0b1220"/><rect x="20" y="74" width="8" height="4" fill="var(--ink-2)"/><rect x="92" y="74" width="8" height="4" fill="var(--ink-2)"/>',
  hdd: '<rect x="28" y="22" width="64" height="76" rx="6" fill="var(--ink-1)"/><circle cx="60" cy="54" r="22" fill="var(--ink-2)"/><circle cx="60" cy="54" r="4" fill="var(--accent)"/><path d="M60 54l16 26" stroke="#cbd5e1" stroke-width="3"/>',
  kit: '<rect x="30" y="66" width="60" height="22" rx="3" fill="var(--ink-1)"/><circle cx="40" cy="77" r="2.5" fill="var(--accent)"/><path d="M14 40a12 10 0 0 1 24 0z" fill="var(--ink-2)"/><path d="M82 40a12 10 0 0 1 24 0z" fill="var(--ink-2)"/><rect x="42" y="26" width="36" height="14" rx="6" fill="var(--ink-2)"/><path d="M26 42v14h12M94 42v14H82M60 40v26" stroke="var(--accent)" stroke-width="2" fill="none" stroke-dasharray="3 3"/>',
  alarm: '<rect x="32" y="22" width="56" height="76" rx="8" fill="var(--ink-1)"/><rect x="40" y="30" width="40" height="18" rx="2" fill="#0b1220"/><text x="60" y="43" font-size="9" text-anchor="middle" fill="var(--accent)" font-family="monospace">ARMÉ</text>' + [0,1,2].map(r=>[0,1,2].map(c=>`<rect x="${42+c*13}" y="${56+r*12}" width="10" height="8" rx="2" fill="var(--ink-2)"/>`).join("")).join(""),
  pir: '<path d="M40 24h40v50a20 20 0 0 1-40 0z" fill="var(--ink-1)"/><ellipse cx="60" cy="64" rx="13" ry="10" fill="#cbd5e1" opacity=".5"/><circle cx="60" cy="36" r="3" fill="var(--accent)"/>',
  siren: '<path d="M30 30h60l-8 60H38z" fill="var(--ink-1)"/><rect x="42" y="40" width="36" height="16" rx="3" fill="var(--accent)"/><path d="M20 30l-8-8M100 30l8-8M16 48H6M104 48h10" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>',
  intercom: '<rect x="14" y="26" width="58" height="44" rx="4" fill="var(--ink-1)"/><rect x="19" y="31" width="48" height="34" fill="#0b1220"/><circle cx="43" cy="44" r="7" fill="#64748b"/><path d="M31 65a12 10 0 0 1 24 0z" fill="#64748b"/><rect x="82" y="22" width="24" height="70" rx="4" fill="var(--ink-2)"/><circle cx="94" cy="36" r="5" fill="#0b1220"/><rect x="88" y="70" width="12" height="12" rx="6" fill="var(--accent)"/>',
  doorbell: '<rect x="44" y="18" width="32" height="84" rx="16" fill="var(--ink-1)"/><circle cx="60" cy="38" r="8" fill="#0b1220"/><circle cx="60" cy="38" r="3" fill="var(--accent)"/><circle cx="60" cy="78" r="10" fill="none" stroke="var(--accent)" stroke-width="3"/>',
  switch: '<rect x="12" y="44" width="96" height="30" rx="4" fill="var(--ink-1)"/>' + Array.from({length:8},(_, i)=>`<rect x="${20+i*10}" y="54" width="7" height="8" fill="#0b1220"/><circle cx="${23.5+i*10}" cy="50" r="1.5" fill="#4ade80"/>`).join(""),
  cable: '<path d="M20 80c20-60 60 20 80-40" stroke="var(--ink-1)" stroke-width="8" fill="none" stroke-linecap="round"/><rect x="90" y="24" width="16" height="22" rx="2" fill="var(--accent)" transform="rotate(20 98 35)"/><rect x="10" y="78" width="16" height="22" rx="2" fill="var(--accent)" transform="rotate(-20 18 89)"/>',
  sign: '<rect x="28" y="16" width="64" height="88" rx="4" fill="#fff" stroke="var(--ink-1)" stroke-width="3"/><rect x="28" y="16" width="64" height="20" fill="var(--accent)"/><rect x="44" y="50" width="26" height="14" rx="5" fill="var(--ink-1)"/><rect x="68" y="48" width="8" height="18" rx="2" fill="var(--ink-1)"/><path d="M40 78h40M40 88h28" stroke="#94a3b8" stroke-width="3"/>',
};
const productVisual = (p) =>
  `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(p.name)}">${ICONS[p.icon] || ICONS.dome}</svg>`;

const stars = (r) => {
  const full = Math.round(r);
  return `<span class="stars" aria-label="Note ${r} sur 5">${"★".repeat(full)}${"☆".repeat(5 - full)} <small>${r.toFixed(1)}</small></span>`;
};

// ---------- En-tête / pied de page ----------
function renderChrome() {
  const page = document.body.dataset.page;
  const nav = [
    ["index.html", "Accueil", "home"],
    ["boutique.html", "Boutique", "shop"],
    ["contact.html", "Devis & contact", "contact"],
  ];
  $("#site-header").innerHTML = `
    <div class="topbar">Livraison offerte dès ${fmt(SHIPPING_FREE_FROM)} · Expédition sous 24 h · Garantie 2 ans</div>
    <div class="header-inner container">
      <a class="logo" href="index.html" aria-label="Accueil">
        <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M16 2 4 7v8c0 7.5 5.1 13.7 12 15 6.9-1.3 12-7.5 12-15V7z" fill="var(--accent)"/><circle cx="16" cy="15" r="5" fill="#fff"/><circle cx="16" cy="15" r="2.2" fill="var(--ink-1)"/></svg>
        <span>France<b>Vidéosurveillance</b></span>
      </a>
      <form class="search" action="boutique.html" role="search">
        <input type="search" name="q" placeholder="Rechercher une caméra, une alarme…" aria-label="Rechercher" value="${esc(new URLSearchParams(location.search).get("q") || "")}">
      </form>
      <nav class="nav">
        ${nav.map(([href, label, key]) => `<a href="${href}" ${key === page ? 'aria-current="page"' : ""}>${label}</a>`).join("")}
        <a href="panier.html" class="cart-link" ${page === "cart" ? 'aria-current="page"' : ""}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="20" r="1.5" fill="currentColor"/><circle cx="17" cy="20" r="1.5" fill="currentColor"/></svg>
          Panier <span class="badge" id="cart-badge">0</span>
        </a>
      </nav>
    </div>`;
  $("#site-footer").innerHTML = `
    <div class="container footer-grid">
      <div>
        <div class="logo"><span>France<b>Vidéosurveillance</b></span></div>
        <p>Matériel de sécurité professionnel et particulier : caméras, enregistreurs, alarmes, interphones.</p>
      </div>
      <div><h4>Boutique</h4>${Object.entries(CATEGORIES).map(([k, v]) => `<a href="boutique.html?cat=${k}">${v}</a>`).join("")}</div>
      <div><h4>Services</h4><a href="contact.html">Demande de devis</a><a href="contact.html">Installation</a><a href="contact.html">SAV & garantie</a></div>
      <div><h4>Informations</h4><a href="#">CGV</a><a href="#">Mentions légales</a><a href="#">Confidentialité / RGPD</a><a href="#">Livraison & retours</a></div>
    </div>
    <div class="container legal">© ${new Date().getFullYear()} France Vidéosurveillance · Prix TTC · Paiement sécurisé</div>`;
  updateCartBadge();
}

function updateCartBadge() {
  const b = $("#cart-badge");
  if (b) { const n = Cart.count(); b.textContent = n; b.hidden = n === 0; }
}

function toast(msg) {
  let t = $("#toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2200);
}

// ---------- Cartes produits ----------
const productCard = (p) => `
  <article class="card">
    <a href="produit.html?id=${p.id}" class="card-media">
      ${p.oldPrice ? `<span class="tag">-${Math.round((1 - p.price / p.oldPrice) * 100)} %</span>` : ""}
      ${productVisual(p)}
    </a>
    <div class="card-body">
      <span class="card-cat">${CATEGORIES[p.category]}</span>
      <h3><a href="produit.html?id=${p.id}">${esc(p.name)}</a></h3>
      <p class="muted">${esc(p.short)}</p>
      ${stars(p.rating)}
      <div class="card-foot">
        <div class="price">${fmt(p.price)} ${p.oldPrice ? `<s>${fmt(p.oldPrice)}</s>` : ""}</div>
        <button class="btn btn-sm" data-add="${p.id}">Ajouter</button>
      </div>
    </div>
  </article>`;

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-add]");
  if (!btn) return;
  const qtyInput = $("#qty");
  const qty = btn.dataset.qtyFrom && qtyInput ? Math.max(1, parseInt(qtyInput.value, 10) || 1) : 1;
  Cart.add(btn.dataset.add, qty);
  toast(`${findProduct(btn.dataset.add).name} ajouté au panier`);
});

// ---------- Pages ----------
const pages = {
  home() {
    $("#cat-grid").innerHTML = Object.entries(CATEGORIES)
      .map(([k, v]) => {
        const sample = PRODUCTS.find((p) => p.category === k);
        const n = PRODUCTS.filter((p) => p.category === k).length;
        return `<a class="cat-tile" href="boutique.html?cat=${k}">${productVisual(sample)}<span>${v}</span><small>${n} produit${n > 1 ? "s" : ""}</small></a>`;
      })
      .join("");
    const featured = PRODUCTS.filter((p) => p.oldPrice).concat(PRODUCTS.filter((p) => !p.oldPrice && p.rating >= 4.7)).slice(0, 8);
    $("#featured").innerHTML = featured.map(productCard).join("");
  },

  shop() {
    const params = new URLSearchParams(location.search);
    const state = { cat: params.get("cat") || "", q: (params.get("q") || "").toLowerCase(), sort: "pop", max: 1000 };
    const filters = $("#filters");
    filters.innerHTML = `
      <h3>Catégories</h3>
      <label><input type="radio" name="cat" value="" ${!state.cat ? "checked" : ""}> Tous les produits</label>
      ${Object.entries(CATEGORIES).map(([k, v]) => `<label><input type="radio" name="cat" value="${k}" ${state.cat === k ? "checked" : ""}> ${v}</label>`).join("")}
      <h3>Prix maximum : <output id="max-out">${fmt(state.max)}</output></h3>
      <input type="range" id="max" min="10" max="1000" step="10" value="${state.max}">
      <label class="check"><input type="checkbox" id="promo"> Promotions uniquement</label>`;
    const draw = () => {
      let list = PRODUCTS.filter(
        (p) =>
          (!state.cat || p.category === state.cat) &&
          p.price <= state.max &&
          (!$("#promo").checked || p.oldPrice) &&
          (!state.q || (p.name + " " + p.short + " " + CATEGORIES[p.category]).toLowerCase().includes(state.q))
      );
      const sorters = { pop: (a, b) => b.rating - a.rating, asc: (a, b) => a.price - b.price, desc: (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name, "fr") };
      list.sort(sorters[state.sort]);
      $("#shop-title").textContent = state.q ? `Résultats pour « ${params.get("q")} »` : CATEGORIES[state.cat] || "Tous les produits";
      $("#count").textContent = `${list.length} produit${list.length > 1 ? "s" : ""}`;
      $("#grid").innerHTML = list.length ? list.map(productCard).join("") : `<p class="empty">Aucun produit ne correspond à ces critères.</p>`;
    };
    filters.addEventListener("input", (e) => {
      if (e.target.name === "cat") {
        state.cat = e.target.value;
        const u = new URL(location); state.cat ? u.searchParams.set("cat", state.cat) : u.searchParams.delete("cat");
        history.replaceState(null, "", u);
      }
      if (e.target.id === "max") { state.max = +e.target.value; $("#max-out").textContent = fmt(state.max); }
      draw();
    });
    $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; draw(); });
    draw();
  },

  product() {
    const p = findProduct(new URLSearchParams(location.search).get("id"));
    const root = $("#product");
    if (!p) { root.innerHTML = `<p class="empty">Produit introuvable. <a href="boutique.html">Retour à la boutique</a></p>`; return; }
    document.title = `${p.name} · France Vidéosurveillance`;
    root.innerHTML = `
      <nav class="crumbs"><a href="index.html">Accueil</a> › <a href="boutique.html?cat=${p.category}">${CATEGORIES[p.category]}</a> › ${esc(p.name)}</nav>
      <div class="product">
        <div class="product-media">${productVisual(p)}</div>
        <div class="product-info">
          <h1>${esc(p.name)}</h1>
          ${stars(p.rating)}
          <p class="lead">${esc(p.description)}</p>
          <div class="price big">${fmt(p.price)} ${p.oldPrice ? `<s>${fmt(p.oldPrice)}</s>` : ""}<small>TTC</small></div>
          <p class="${p.stock > 10 ? "ok" : "warn"}">● ${p.stock > 10 ? "En stock" : `Plus que ${p.stock} en stock`} — expédié sous 24 h</p>
          <div class="buy">
            <label for="qty" class="sr-only">Quantité</label>
            <input type="number" id="qty" value="1" min="1" max="${p.stock}">
            <button class="btn" data-add="${p.id}" data-qty-from="1">Ajouter au panier</button>
          </div>
          <ul class="perks"><li>Garantie 2 ans</li><li>Retour sous 30 jours</li><li>Support technique en France</li></ul>
          <h2>Caractéristiques</h2>
          <table class="specs">${Object.entries(p.specs).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
        </div>
      </div>
      <h2>Produits similaires</h2>
      <div class="grid">${PRODUCTS.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4).map(productCard).join("")}</div>`;
  },

  cart() {
    const draw = () => {
      const lines = Cart.lines();
      const root = $("#cart");
      if (!lines.length) {
        root.innerHTML = `<div class="empty"><p>Votre panier est vide.</p><a class="btn" href="boutique.html">Découvrir la boutique</a></div>`;
        return;
      }
      const t = Cart.totals();
      root.innerHTML = `
        <div class="cart-layout">
          <div class="cart-lines">
            ${lines.map(({ product: p, qty }) => `
              <div class="line">
                <a href="produit.html?id=${p.id}" class="line-media">${productVisual(p)}</a>
                <div class="line-info"><a href="produit.html?id=${p.id}">${esc(p.name)}</a><small>${fmt(p.price)} l'unité</small></div>
                <input type="number" min="0" max="${p.stock}" value="${qty}" data-qty="${p.id}" aria-label="Quantité">
                <strong>${fmt(p.price * qty)}</strong>
                <button class="icon-btn" data-remove="${p.id}" aria-label="Retirer">✕</button>
              </div>`).join("")}
          </div>
          ${summary(t)}
        </div>`;
      root.querySelectorAll("[data-qty]").forEach((i) => i.addEventListener("change", () => { Cart.set(i.dataset.qty, parseInt(i.value, 10) || 0); draw(); }));
      root.querySelectorAll("[data-remove]").forEach((b) => b.addEventListener("click", () => { Cart.set(b.dataset.remove, 0); draw(); }));
    };
    draw();
  },

  checkout() {
    const lines = Cart.lines();
    if (!lines.length) { $("#checkout").innerHTML = `<div class="empty"><p>Votre panier est vide.</p><a class="btn" href="boutique.html">Retour à la boutique</a></div>`; return; }
    $("#order-summary").innerHTML = summary(Cart.totals(), false, lines);
    $("#checkout-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.target;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const ref = "FVS-" + Date.now().toString(36).toUpperCase();
      const total = Cart.totals().total;
      Cart.clear();
      $("#checkout").innerHTML = `
        <div class="confirm">
          <div class="confirm-icon">✓</div>
          <h1>Merci pour votre commande !</h1>
          <p>Commande <strong>${ref}</strong> d'un montant de <strong>${fmt(total)}</strong>.</p>
          <p class="muted">Un e-mail de confirmation a été envoyé à ${esc(form.email.value)}.</p>
          <a class="btn" href="boutique.html">Continuer mes achats</a>
        </div>`;
      window.scrollTo(0, 0);
    });
  },

  contact() {
    $("#contact-form").addEventListener("submit", (e) => {
      e.preventDefault();
      e.target.innerHTML = `<div class="confirm"><div class="confirm-icon">✓</div><h2>Demande envoyée</h2><p>Un technicien vous recontacte sous 24 h ouvrées.</p></div>`;
    });
  },
};

function summary(t, withButton = true, lines) {
  const remaining = SHIPPING_FREE_FROM - t.subtotal;
  return `
    <aside class="summary">
      <h2>Récapitulatif</h2>
      ${lines ? lines.map(({ product: p, qty }) => `<div class="row small"><span>${qty} × ${esc(p.name)}</span><span>${fmt(p.price * qty)}</span></div>`).join("") + "<hr>" : ""}
      <div class="row"><span>Sous-total</span><span>${fmt(t.subtotal)}</span></div>
      <div class="row"><span>Livraison</span><span>${t.shipping ? fmt(t.shipping) : "Offerte"}</span></div>
      ${remaining > 0 ? `<p class="hint">Plus que ${fmt(remaining)} pour la livraison offerte</p>` : ""}
      <div class="row total"><span>Total TTC</span><span>${fmt(t.total)}</span></div>
      <div class="row small muted"><span>dont TVA 20 %</span><span>${fmt(t.vat)}</span></div>
      ${withButton ? `<a class="btn btn-block" href="commande.html">Passer la commande</a>` : ""}
    </aside>`;
}

document.addEventListener("DOMContentLoaded", () => {
  renderChrome();
  pages[document.body.dataset.page]?.();
});
