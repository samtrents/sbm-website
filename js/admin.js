// SBM Furniture — the edit page.
// Log in with your GitHub token, then change a price or a photo.
// Every change is saved in your repository, so the live site shows it too.

const gate = document.getElementById("gate");
const gateTitle = document.getElementById("gateTitle");
const gateNote = document.getElementById("gateNote");
const gateForm = document.getElementById("gateForm");
const gateBtn = document.getElementById("gateBtn");
const gateMsg = document.getElementById("gateMsg");
const panel = document.getElementById("panel");
const rowsBox = document.getElementById("rows");
const logoutBtn = document.getElementById("logout");
const addForm = document.getElementById("addForm");
const addMsg = document.getElementById("addMsg");

const ordersRefresh = document.getElementById("ordersRefresh");
const ordersMsg = document.getElementById("ordersMsg");
const ordersList = document.getElementById("ordersList");
const ordersSetup = document.getElementById("ordersSetup");
const ordersUrl = document.getElementById("ordersUrl");
const ordersKey = document.getElementById("ordersKey");
const ordersSave = document.getElementById("ordersSave");
const ordersSetupMsg = document.getElementById("ordersSetupMsg");

const ORDERS_CONFIG_FILE = "data/orders-config.json";

const ownerInput = document.getElementById("owner");
const repoInput = document.getElementById("repo");
const branchInput = document.getElementById("branch");
const passInput = document.getElementById("pass");

const money = (value) => Number(value).toLocaleString("en-KE");

function escapeHtml(text) {
  return String(text || "").replace(/[&<>\"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

// ---------- Start ----------

function fillForm() {
  ownerInput.value = SBMStore.state.owner || "";
  repoInput.value = SBMStore.state.repo || "";
  branchInput.value = SBMStore.state.branch || "main";
}

async function start() {
  fillForm();

  if (!SBMStore.state.token) return;

  gateMsg.textContent = "Checking your login…";
  try {
    await SBMStore.check();
    gateMsg.textContent = "";
    showPanel();
  } catch (error) {
    gateMsg.textContent = error.message;
  }
}

start();

// ---------- Log in ----------

gateForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const values = {
    owner: ownerInput.value.trim(),
    repo: repoInput.value.trim(),
    branch: branchInput.value.trim() || "main",
    token: passInput.value.trim(),
  };

  if (!values.token) {
    gateMsg.textContent = "Type your access token.";
    return;
  }

  gateBtn.disabled = true;
  gateMsg.textContent = "Checking your login…";

  try {
    SBMStore.remember(values);
    await SBMStore.check();
    passInput.value = "";
    gateMsg.textContent = "";
    showPanel();
  } catch (error) {
    gateMsg.textContent = error.message;
  } finally {
    gateBtn.disabled = false;
  }
});

logoutBtn.addEventListener("click", () => {
  SBMStore.forget();
  passInput.value = "";
  panel.hidden = true;
  gate.hidden = false;
  gateTitle.textContent = "Log in to edit the site";
  gateMsg.textContent = "Logged out. The token is gone from this browser.";
  gateBtn.textContent = "Log in";
});

// ---------- The list ----------

function showPanel() {
  gate.hidden = true;
  panel.hidden = false;
  gateBtn.textContent = "Log in";
  loadProducts();
  startOrders();
}

async function loadProducts() {
  rowsBox.innerHTML = '<p class="muted">Loading…</p>';

  let list;
  try {
    list = await SBMStore.list();
  } catch (error) {
    rowsBox.innerHTML = '<p class="msg">' + escapeHtml(error.message) + "</p>";
    return;
  }

  if (!list.length) {
    rowsBox.innerHTML = '<p class="msg">There is no item yet. Add one with the form above.</p>';
    return;
  }

  rowsBox.innerHTML = "";
  list.forEach((product) => rowsBox.appendChild(makeRow(product)));
}

function makeRow(product) {
  const row = document.createElement("article");
  row.className = "row";
  row.innerHTML =
    '<img src="' + escapeHtml(product.img || "assets/favicon.svg") + '" alt="">' +
    "<div>" +
      "<h3>" + escapeHtml(product.name) + "</h3>" +
      '<p class="muted">' + escapeHtml(product.meta) + "</p>" +
    "</div>" +
    '<label class="row__price">KES ' +
      '<input type="number" min="0" step="500" value="' + Number(product.price) + '">' +
    "</label>" +
    '<div class="row__actions">' +
      '<button class="btn btn--small btn--primary" type="button" data-save>Save price</button>' +
      '<label class="btn btn--small btn--ghost">Change photo<input type="file" accept="image/*" hidden></label>' +
      '<button class="row__del" type="button" data-del>Delete</button>' +
    "</div>" +
    '<p class="msg"></p>';

  const photo = row.querySelector("img");
  const input = row.querySelector("input[type=number]");
  const file = row.querySelector("input[type=file]");
  const msg = row.querySelector(".msg");

  row.querySelector("[data-save]").addEventListener("click", () => savePrice(product.id, input, msg));
  row.querySelector("[data-del]").addEventListener("click", () => deleteProduct(product.id, product.name, row));

  file.addEventListener("change", () => {
    if (file.files && file.files[0]) sendPhoto(product.id, file.files[0], photo, msg);
  });

  return row;
}

// ---------- Orders from the website ----------

let ordersLoaded = false;

async function startOrders() {
  ordersUrl.value = localStorage.getItem("sbm-orders-url") || "";
  ordersKey.value = localStorage.getItem("sbm-orders-key") || "";

  if (!ordersUrl.value) {
    try {
      const answer = await fetch(ORDERS_CONFIG_FILE, { cache: "no-store" });
      if (answer.ok) {
        const config = await answer.json();
        if (config && config.url) {
          ordersUrl.value = config.url;
          localStorage.setItem("sbm-orders-url", config.url);
        }
      }
    } catch (error) {
      // No endpoint saved yet.
    }
  }

  if (!ordersUrl.value) {
    ordersList.innerHTML =
      '<p class="muted">No orders endpoint yet. Follow the steps below to connect a Google Sheet.</p>';
    return;
  }

  if (!ordersLoaded) loadOrders();
}

async function loadOrders() {
  const base = ordersUrl.value.trim();
  const key = ordersKey.value.trim();

  if (!base) {
    ordersMsg.textContent = "Paste your orders endpoint URL first.";
    return;
  }
  if (!key) {
    ordersMsg.textContent = "Type the secret key from your Apps Script.";
    return;
  }

  ordersRefresh.disabled = true;
  ordersMsg.textContent = "Loading…";

  try {
    const answer = await fetch(
      base + (base.includes("?") ? "&" : "?") + "key=" + encodeURIComponent(key),
      { cache: "no-store" }
    );
    if (!answer.ok) throw new Error("The orders endpoint did not answer (code " + answer.status + ").");
    const data = await answer.json();
    if (!data || data.ok !== true) {
      throw new Error((data && data.error) || "The orders endpoint refused the request.");
    }
    showOrders(Array.isArray(data.orders) ? data.orders : []);
    ordersMsg.textContent = "";
    ordersLoaded = true;
  } catch (error) {
    ordersMsg.textContent = error.message;
  } finally {
    ordersRefresh.disabled = false;
  }
}

function showOrders(orders) {
  if (!orders.length) {
    ordersList.innerHTML = '<p class="muted">There is no order yet.</p>';
    return;
  }

  ordersList.innerHTML = "";
  orders.forEach((order) => {
    const box = document.createElement("article");
    box.className = "order";

    const phone = String(order.phone || "");
    const callable = phone.replace(/[^0-9+]/g, "");

    box.innerHTML =
      '<div class="order__top"><strong>' + escapeHtml(order.name) + "</strong>" +
        (callable
          ? '<a href="tel:' + escapeHtml(callable) + '">' + escapeHtml(phone) + "</a>"
          : '<span class="muted">No phone</span>') +
      "</div>" +
      "<p>" + escapeHtml(order.item) +
        (order.price ? " · " + escapeHtml(order.price) : "") + "</p>" +
      "<p>Location: " + escapeHtml(order.location) + "</p>" +
      '<p class="muted">' + escapeHtml(formatDate(order.at)) + "</p>";

    ordersList.appendChild(box);
  });
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || "");
  return date.toLocaleString("en-KE", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

ordersRefresh.addEventListener("click", () => {
  ordersLoaded = false;
  loadOrders();
});

ordersSetup.addEventListener("submit", async (event) => {
  event.preventDefault();

  const url = ordersUrl.value.trim();
  const key = ordersKey.value.trim();

  if (!url || !key) {
    ordersSetupMsg.textContent = "Type the endpoint URL and the secret key.";
    return;
  }

  ordersSave.disabled = true;
  ordersSetupMsg.textContent = "Saving…";

  try {
    await SBMStore.saveOrderConfig(url);
  } catch (error) {
    ordersSetupMsg.textContent =
      "The endpoint is saved in this browser, but GitHub did not take it: " + error.message;
    localStorage.setItem("sbm-orders-url", url);
    localStorage.setItem("sbm-orders-key", key);
    ordersSave.disabled = false;
    return;
  }

  localStorage.setItem("sbm-orders-url", url);
  localStorage.setItem("sbm-orders-key", key);
  ordersSetupMsg.textContent = "Saved. The website sends new orders here.";
  ordersSave.disabled = false;
  ordersLoaded = false;
  loadOrders();
});

// ---------- Save a price ----------

async function savePrice(id, input, msg) {
  const price = Number(input.value);
  if (!input.value || Number.isNaN(price) || price < 0) {
    msg.textContent = "Type the price in numbers only.";
    return;
  }

  msg.textContent = "Saving…";
  try {
    const row = await SBMStore.updatePrice(id, price);
    input.value = row.price;
    msg.textContent = "Saved. The live site shows KES " + money(row.price) + " in a few minutes.";
  } catch (error) {
    msg.textContent = error.message;
  }
}

// ---------- Delete an item ----------

async function deleteProduct(id, name, row) {
  if (!confirm('Delete "' + name + '" from the site? This cannot be undone.')) return;

  const msg = row.querySelector(".msg");
  msg.textContent = "Deleting…";
  try {
    await SBMStore.remove(id);
    row.remove();
  } catch (error) {
    msg.textContent = error.message;
  }
}

// ---------- Add a new item ----------

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(addForm);
  const photo = data.get("photo");

  if (!photo || !photo.size) {
    addMsg.textContent = "Choose a photo for the new item.";
    return;
  }

  addMsg.textContent = "Adding…";
  let made;
  try {
    made = await SBMStore.add({
      cat: data.get("cat"),
      name: String(data.get("name") || "").trim(),
      meta: String(data.get("meta") || "").trim(),
      price: Number(data.get("price")),
    });
  } catch (error) {
    addMsg.textContent = error.message;
    return;
  }

  let blob;
  try {
    blob = await shrink(photo);
  } catch (error) {
    addMsg.textContent = "The item was added, but the photo did not work: " + error.message;
    loadProducts();
    return;
  }

  addMsg.textContent = "Uploading the photo…";
  try {
    await SBMStore.uploadImage(made.id, blob);
  } catch (error) {
    addMsg.textContent = "The item was added, but the photo failed: " + error.message;
    loadProducts();
    return;
  }

  addForm.reset();
  addMsg.textContent = "Added. The live site shows it in a few minutes.";
  loadProducts();
});

// ---------- Change a photo ----------

async function sendPhoto(id, file, photo, msg) {
  msg.textContent = "Reading the photo…";

  let blob;
  try {
    blob = await shrink(file);
  } catch (error) {
    msg.textContent = error.message;
    return;
  }

  msg.textContent = "Uploading the photo…";
  try {
    const path = await SBMStore.uploadImage(id, blob);
    photo.src = path + "?v=" + Date.now();
    msg.textContent = "New photo saved. The live site shows it in a few minutes.";
  } catch (error) {
    msg.textContent = error.message;
  }
}

// Make the photo smaller before it goes up, so it loads fast.
function shrink(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("That is not a photo. Pick a JPG or PNG file."));
      return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      const widest = 1200;
      const scale = Math.min(1, widest / image.width);
      const width = Math.round(image.width * scale);
      const height = Math.round(image.height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const paint = canvas.getContext("2d");
      paint.fillStyle = "#ffffff";
      paint.fillRect(0, 0, width, height);
      paint.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(url);

      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Could not read that photo."))),
        "image/jpeg",
        0.86
      );
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not open that file as a photo."));
    };

    image.src = url;
  });
}
