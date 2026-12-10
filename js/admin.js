// SBM Furniture — the edit page.
// Log in with your password, then change a price or a photo.
// Press Save and the change appears on the website at once.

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

let key = sessionStorage.getItem("sbm-key") || "";
let firstTime = false;

const money = (value) => Number(value).toLocaleString("en-KE");

function escapeHtml(text) {
  return String(text || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

// ---------- Start ----------

async function start() {
  try {
    const answer = await fetch("/api/state", { cache: "no-store" });
    const state = await answer.json();
    firstTime = Boolean(state.locked);
  } catch (error) {
    gateMsg.textContent = "The server did not answer. Try again in a minute.";
    return;
  }

  if (firstTime) {
    gateTitle.textContent = "Make your password";
    gateNote.textContent = "This is the first time. Choose a password for this page. Keep it safe: it is the only way to change prices and photos.";
    gateBtn.textContent = "Save password";
    document.getElementById("pass").setAttribute("autocomplete", "new-password");
    return;
  }

  if (key) showPanel();
}

start();

// ---------- Log in ----------

gateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = document.getElementById("pass").value;
  gateMsg.textContent = "Please wait…";

  try {
    const answer = await fetch(firstTime ? "/api/setup" : "/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await answer.json().catch(() => ({}));

    if (!answer.ok) {
      gateMsg.textContent = data.error || "Could not log in.";
      return;
    }

    key = password;
    sessionStorage.setItem("sbm-key", key);
    gateMsg.textContent = "";
    document.getElementById("pass").value = "";
    showPanel();
  } catch (error) {
    gateMsg.textContent = "The server did not answer. Try again.";
  }
});

logoutBtn.addEventListener("click", () => {
  sessionStorage.removeItem("sbm-key");
  key = "";
  panel.hidden = true;
  gate.hidden = false;
  gateTitle.textContent = "Enter your password";
  gateNote.textContent = "This page is for you only. Customers see the prices you save here.";
  gateBtn.textContent = "Log in";
});

// ---------- The list ----------

function showPanel() {
  gate.hidden = true;
  panel.hidden = false;
  loadProducts();
}

async function loadProducts() {
  rowsBox.innerHTML = '<p class="muted">Loading…</p>';

  let list;
  try {
    const answer = await fetch("/api/products", { cache: "no-store" });
    list = await answer.json();
  } catch (error) {
    rowsBox.innerHTML = '<p class="msg">Could not load the list. Check your internet.</p>';
    return;
  }

  if (!Array.isArray(list)) {
    rowsBox.innerHTML = '<p class="msg">' + escapeHtml(list && list.error ? list.error : "Could not load the list.") + "</p>";
    return;
  }

  rowsBox.innerHTML = "";
  list.forEach((product) => rowsBox.appendChild(makeRow(product)));
}

function makeRow(product) {
  const row = document.createElement("article");
  row.className = "row";
  row.innerHTML =
    '<img src="' + escapeHtml(product.img) + '" alt="">' +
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

// ---------- Save a price ----------

async function savePrice(id, input, msg) {
  const price = Number(input.value);
  if (!input.value || Number.isNaN(price) || price < 0) {
    msg.textContent = "Type the price in numbers only.";
    return;
  }

  msg.textContent = "Saving…";
  try {
    const answer = await fetch("/api/product/" + id, {
      method: "POST",
      headers: { "x-key": key, "content-type": "application/json" },
      body: JSON.stringify({ price }),
    });
    const data = await answer.json().catch(() => ({}));

    if (!answer.ok) {
      msg.textContent = data.error || "Could not save.";
      if (answer.status === 401) logoutBtn.click();
      return;
    }

    input.value = data.price;
    msg.textContent = "Saved. The site now shows KES " + money(data.price) + ".";
  } catch (error) {
    msg.textContent = "The server did not answer. Try again.";
  }
}

// ---------- Delete an item ----------

async function deleteProduct(id, name, row) {
  if (!confirm('Delete "' + name + '" from the site? This cannot be undone.')) return;

  const msg = row.querySelector(".msg");
  msg.textContent = "Deleting…";
  try {
    const answer = await fetch("/api/product/" + id + "/delete", {
      method: "POST",
      headers: { "x-key": key },
    });
    const data = await answer.json().catch(() => ({}));

    if (!answer.ok) {
      msg.textContent = data.error || "Could not delete.";
      if (answer.status === 401) logoutBtn.click();
      return;
    }

    row.remove();
  } catch (error) {
    msg.textContent = "The server did not answer. Try again.";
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
  try {
    const answer = await fetch("/api/products", {
      method: "POST",
      headers: { "x-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        cat: data.get("cat"),
        name: data.get("name"),
        meta: data.get("meta"),
        price: Number(data.get("price")),
      }),
    });
    const made = await answer.json().catch(() => ({}));

    if (!answer.ok) {
      addMsg.textContent = made.error || "Could not add the item.";
      if (answer.status === 401) logoutBtn.click();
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

    const up = await fetch("/api/product/" + made.id + "/image", {
      method: "POST",
      headers: { "x-key": key, "content-type": "image/jpeg" },
      body: blob,
    });
    const upData = await up.json().catch(() => ({}));

    if (!up.ok) {
      addMsg.textContent = "The item was added, but the photo failed: " + (upData.error || "try again");
      loadProducts();
      return;
    }

    addForm.reset();
    addMsg.textContent = "Added. It is on the site now.";
    loadProducts();
  } catch (error) {
    addMsg.textContent = "The server did not answer. Try again.";
  }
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
    const answer = await fetch("/api/product/" + id + "/image", {
      method: "POST",
      headers: { "x-key": key, "content-type": "image/jpeg" },
      body: blob,
    });
    const data = await answer.json().catch(() => ({}));

    if (!answer.ok) {
      msg.textContent = data.error || "Could not save the photo.";
      if (answer.status === 401) logoutBtn.click();
      return;
    }

    photo.src = data.img;
    msg.textContent = "New photo saved.";
  } catch (error) {
    msg.textContent = "The server did not answer. Try again.";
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
