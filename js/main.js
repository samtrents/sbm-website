// ===== SBM Furniture — page behaviour =====

// 1. Year in the footer
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

// 2. Mobile menu
const burger = document.getElementById("burger");
const nav = document.getElementById("nav");

if (burger && nav) {
  burger.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    burger.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });

  // Close the menu after a link is tapped
  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      burger.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
    });
  });
}

// 3. Shadow under the header when the page scrolls
const header = document.getElementById("header");
if (header) {
  window.addEventListener("scroll", () => {
    header.classList.toggle("is-stuck", window.scrollY > 8);
  }, { passive: true });
}

// 4. Product filter (All / Sofas / Beds / Dining / Storage / Office)
const filters = document.querySelectorAll(".filter");
const empty = document.getElementById("empty");

function currentFilter() {
  const active = document.querySelector(".filter.is-active");
  return active ? active.dataset.filter : "all";
}

function showOnly(group) {
  let shown = 0;
  document.querySelectorAll(".product").forEach((card) => {
    const cats = (card.dataset.cat || "").split(" ");
    const match = group === "all" || cats.includes(group);
    card.classList.toggle("is-hidden", !match);
    if (match) shown++;
  });
  if (empty) empty.hidden = shown > 0;
}

filters.forEach((button) => {
  button.addEventListener("click", () => {
    filters.forEach((b) => {
      b.classList.remove("is-active");
      b.setAttribute("aria-selected", "false");
    });
    button.classList.add("is-active");
    button.setAttribute("aria-selected", "true");
    showOnly(button.dataset.filter);
  });
});

// 5. Category cards jump to the shop and set the filter
document.querySelectorAll("[data-jump]").forEach((card) => {
  card.addEventListener("click", () => {
    const group = card.dataset.jump;
    const target = document.querySelector(`.filter[data-filter="${group}"]`);
    if (target) target.click();
  });
});

// 6. Quote form -> WhatsApp message
// This is your WhatsApp number: 0718 909 705, written with no plus sign and no spaces.
const WHATSAPP_NUMBER = "254718909705";

const form = document.getElementById("orderForm");
if (form) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = new FormData(form);
    const text =
      "Hi SBM Furniture, I would like a quote.\n\n" +
      "Name: " + (data.get("name") || "") + "\n" +
      "Phone: " + (data.get("phone") || "") + "\n" +
      "Item: " + (data.get("item") || "") + "\n" +
      "Details: " + (data.get("details") || "-");

    const url = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text);
    window.open(url, "_blank", "noopener");
  });
}

// 7. Show the items, prices and photos that you saved on admin.html.
//    The admin page writes them into data/products.json in your repository.
//    If that file is missing, the page keeps the prices written in index.html.

function makeCard(from, row) {
  const card = from.cloneNode(true);
  card.dataset.id = row.id;
  card.classList.remove("is-hidden");
  const tag = card.querySelector(".tag");
  if (tag) tag.remove();
  return card;
}

function fillCard(card, row) {
  card.dataset.cat = row.cat || "";

  const name = card.querySelector("h3");
  if (name) name.textContent = row.name;

  const meta = card.querySelector(".product__meta");
  if (meta) meta.textContent = row.meta || "";

  const priceText = "KES " + Number(row.price).toLocaleString("en-KE");
  const price = card.querySelector(".price");
  if (price) price.textContent = priceText;

  const photo = card.querySelector(".product__media img");
  if (photo && row.img) {
    photo.alt = row.name || "";
    if (!photo.getAttribute("src").endsWith(row.img)) photo.src = row.img;
  }

  const order = card.querySelector(".btn--wa");
  if (order) {
    const message = "Hi SBM, I want to order the " + row.name + " (" + priceText + ").";
    order.href = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  }
}

async function loadShopData() {
  try {
    const answer = await fetch("data/products.json", { cache: "no-store" });
    if (!answer.ok) return;
    const rows = await answer.json();
    if (!Array.isArray(rows)) return;

    const grid = document.getElementById("products");
    if (!grid) return;
    const first = grid.querySelector(".product");
    if (!first) return;

    rows.forEach((row) => {
      let card = grid.querySelector('.product[data-id="' + row.id + '"]');
      if (!card) {
        card = makeCard(first, row);
        grid.appendChild(card);
      }
      fillCard(card, row);
    });

    // Remove the cards of items that you deleted on the edit page.
    const live = rows.map((row) => row.id);
    grid.querySelectorAll(".product").forEach((card) => {
      if (!live.includes(card.dataset.id)) card.remove();
    });

    showOnly(currentFilter());
  } catch (error) {
    // Offline, or opened as a file. The page keeps its own prices.
  }
}

loadShopData();

// 8. Order form
//    Press Order on an item, fill in your name, phone and location,
//    then send the order to WhatsApp. The order also goes to the
//    admin page when an orders endpoint is set there.

const ORDER_ENDPOINT_FILE = "data/orders-config.json";
let orderEndpoint = "";

fetch(ORDER_ENDPOINT_FILE, { cache: "no-store" })
  .then((answer) => (answer.ok ? answer.json() : null))
  .then((config) => {
    if (config && typeof config.url === "string") orderEndpoint = config.url.trim();
  })
  .catch(() => {});

const orderStyle = document.createElement("style");
orderStyle.textContent = `
.sbm-order { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: flex-end; justify-content: center; background: rgba(27, 21, 18, .55); }
.sbm-order[hidden] { display: none; }
body.sbm-order-open { overflow: hidden; }
.sbm-order__sheet { position: relative; box-sizing: border-box; width: min(460px, 100%); max-height: 92vh; overflow-y: auto; font-family: var(--sans, system-ui, sans-serif); background: #fff; color: var(--ink, #1b1512); border-radius: var(--radius, 14px) var(--radius, 14px) 0 0; padding: 1.4rem 1.25rem 1.6rem; box-shadow: 0 -8px 40px rgba(27, 21, 18, .22); }
.sbm-order__sheet h2 { margin: 0 0 .3rem; font-family: var(--serif, Georgia, serif); font-weight: 600; line-height: 1.15; letter-spacing: -.01em; font-size: 1.45rem; }
.sbm-order__item { margin: 0 0 1.1rem; font-size: .92rem; color: var(--ink-soft, #4a403a); }
.sbm-order__close { position: absolute; top: .6rem; right: .7rem; width: 2rem; height: 2rem; border: 1px solid var(--line, #e2d6c4); border-radius: 50%; background: var(--cream, #f7f2ea); color: var(--ink, #1b1512); font-size: 1.3rem; line-height: 1; cursor: pointer; }
.sbm-order__close:hover { background: var(--cream-2, #efe6d8); }
.sbm-order__form { display: grid; gap: .8rem; }
.sbm-order__form[hidden], .sbm-order__done[hidden] { display: none; }
.sbm-order__form label { display: grid; gap: .3rem; font-size: .82rem; font-weight: 600; letter-spacing: 0; text-transform: none; color: var(--ink-soft, #4a403a); }
.sbm-order__form input { box-sizing: border-box; width: 100%; padding: .7rem .85rem; font: inherit; font-size: .95rem; color: var(--ink, #1b1512); background: #fff; border: 1px solid var(--line, #e2d6c4); border-radius: 10px; }
.sbm-order__form input:focus { outline: 2px solid var(--gold, #c08a4a); outline-offset: 1px; border-color: var(--gold, #c08a4a); }
.sbm-order__msg { margin: 0; min-height: 1.2em; font-size: .85rem; color: #a33; }
.sbm-order__send { margin-top: .2rem; }
.sbm-order__done { display: grid; gap: .7rem; }
.sbm-order__done p { margin: 0; }
.sbm-order__done .muted { color: var(--ink-soft, #4a403a); font-size: .9rem; }
.sbm-order__wa { text-align: center; }
.sbm-order__again { background: none; border: 0; padding: .3rem; font: inherit; font-size: .85rem; color: var(--ink-soft, #4a403a); text-decoration: underline; cursor: pointer; }
@media (min-width: 560px) { .sbm-order { align-items: center; padding: 1rem; } .sbm-order__sheet { border-radius: var(--radius, 14px); padding: 1.6rem; } }
`;
document.head.appendChild(orderStyle);

let orderPanel = null;
let orderItem = "";
let orderPrice = "";

function buildOrderPanel() {
  if (orderPanel) return orderPanel;

  orderPanel = document.createElement("div");
  orderPanel.className = "sbm-order";
  orderPanel.hidden = true;
  orderPanel.innerHTML =
    '<div class="sbm-order__sheet" role="dialog" aria-modal="true" aria-labelledby="sbmOrderTitle">' +
      '<button class="sbm-order__close" type="button" aria-label="Close the order form">&times;</button>' +
      '<h2 id="sbmOrderTitle">Place your order</h2>' +
      '<p class="sbm-order__item"></p>' +
      '<form class="sbm-order__form" novalidate>' +
        '<label>Your name<input name="name" type="text" autocomplete="name" placeholder="e.g. Amina" required></label>' +
        '<label>Phone number<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="e.g. 0712 345 678" required></label>' +
        '<label>Your location<input name="location" type="text" autocomplete="address-level2" placeholder="e.g. Kasarani, Nairobi" required></label>' +
        '<p class="sbm-order__msg" role="status"></p>' +
        '<button class="btn btn--primary sbm-order__send" type="submit">Place order</button>' +
      '</form>' +
      '<div class="sbm-order__done" hidden>' +
        '<p class="sbm-order__thanks"></p>' +
        '<p class="muted">Press <strong>Send</strong> in WhatsApp so we get your order.</p>' +
        '<a class="btn btn--primary sbm-order__wa" target="_blank" rel="noopener">Open WhatsApp</a>' +
        '<button class="sbm-order__again" type="button">Done</button>' +
      '</div>' +
    '</div>';

  document.body.appendChild(orderPanel);

  orderPanel.querySelector(".sbm-order__close").addEventListener("click", closeOrder);
  orderPanel.querySelector(".sbm-order__again").addEventListener("click", closeOrder);
  orderPanel.addEventListener("click", (event) => {
    if (event.target === orderPanel) closeOrder();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && orderPanel && !orderPanel.hidden) closeOrder();
  });

  orderPanel.querySelector("form").addEventListener("submit", submitOrder);

  return orderPanel;
}

function openOrder(name, price) {
  const panel = buildOrderPanel();
  orderItem = name;
  orderPrice = price;

  panel.querySelector(".sbm-order__item").textContent = price ? name + " \u00b7 " + price : name;
  panel.querySelector("form").hidden = false;
  panel.querySelector(".sbm-order__done").hidden = true;
  panel.querySelector(".sbm-order__msg").textContent = "";
  panel.hidden = false;
  document.body.classList.add("sbm-order-open");

  const first = panel.querySelector('input[name="name"]');
  if (first) setTimeout(() => first.focus(), 60);
}

function closeOrder() {
  if (!orderPanel) return;
  orderPanel.hidden = true;
  document.body.classList.remove("sbm-order-open");
}

function submitOrder(event) {
  event.preventDefault();

  const panel = orderPanel;
  const form = panel.querySelector("form");
  const msg = panel.querySelector(".sbm-order__msg");
  const data = new FormData(form);

  const name = String(data.get("name") || "").trim();
  const phone = String(data.get("phone") || "").trim();
  const location = String(data.get("location") || "").trim();
  const digits = phone.replace(/\D/g, "");

  if (name.length < 2) {
    msg.textContent = "Type your name.";
    form.querySelector('input[name="name"]').focus();
    return;
  }
  if (digits.length < 9) {
    msg.textContent = "Type a phone number we can call.";
    form.querySelector('input[name="phone"]').focus();
    return;
  }
  if (location.length < 2) {
    msg.textContent = "Type where you are.";
    form.querySelector('input[name="location"]').focus();
    return;
  }

  msg.textContent = "";

  const order = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    item: orderItem,
    price: orderPrice,
    name: name,
    phone: phone,
    location: location,
    at: new Date().toISOString(),
  };

  const text =
    "Hello SBM Furniture, I want to order.\n\n" +
    "Item: " + orderItem + (orderPrice ? " (" + orderPrice + ")" : "") + "\n" +
    "Name: " + name + "\n" +
    "Phone: " + phone + "\n" +
    "Location: " + location;

  const waUrl = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text);

  // Open WhatsApp right away, so the browser does not block it.
  window.open(waUrl, "_blank", "noopener");

  // Send the order to the admin page, when an endpoint is set there.
  if (orderEndpoint) {
    fetch(orderEndpoint, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(order),
    }).catch(() => {});
  }

  panel.querySelector(".sbm-order__thanks").textContent =
    "Thank you, " + name + ". Your order for " + orderItem + " is ready.";
  panel.querySelector(".sbm-order__wa").href = waUrl;
  form.hidden = true;
  panel.querySelector(".sbm-order__done").hidden = false;
}

// The Order button on each item opens the form.
document.addEventListener("click", (event) => {
  const button = event.target.closest(".btn--wa");
  if (!button) return;

  // Leave WhatsApp links in the header, footer and floating button alone.
  if (button.closest("header, nav, footer, .header, .nav, .navbar, .footer, .site-footer, .float, .whatsapp-float")) return;

  // Find the item card around the button.
  const card = button.closest(".product, .product-card, .card, .item, article, li");
  if (!card) return;

  event.preventDefault();

  let title = null;
  const titles = card.querySelectorAll("h2, h3, h4, .product__title, .card__title, .title");
  for (const node of titles) {
    if (node.textContent.trim()) { title = node; break; }
  }
  const price = card.querySelector(".price, .product__price, .amount, .cost");

  openOrder(
    title ? title.textContent.trim() : "Item",
    price ? price.textContent.trim() : ""
  );
});
