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
// CHANGE the number below to your real WhatsApp number (no plus sign, no spaces)
const WHATSAPP_NUMBER = "254700000000";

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
//    A new item gets a new card here. If you open index.html from your laptop,
//    this part does nothing and the page keeps the prices written in it.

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
  if (photo) {
    photo.alt = row.name || "";
    if (row.img && !photo.getAttribute("src").endsWith(row.img)) photo.src = row.img;
  }

  const order = card.querySelector(".btn--wa");
  if (order) {
    const message = "Hi SBM, I want to order the " + row.name + " (" + priceText + ").";
    order.href = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  }
}

async function loadShopData() {
  try {
    const answer = await fetch("/api/products", { cache: "no-store" });
    if (!answer.ok) return;
    const rows = await answer.json();
    if (!Array.isArray(rows) || rows.length === 0) return;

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
