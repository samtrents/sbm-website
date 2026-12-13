// ===== SBM Furniture — save changes in the GitHub repository =====
// GitHub Pages cannot run a server. So the admin page writes the files
// (data/products.json and the photos) straight into your repository.
// GitHub Pages then serves those files to every visitor.

const SBMStore = (() => {
  const API = "https://api.github.com";
  const PRODUCTS_FILE = "data/products.json";
  const UPLOAD_DIR = "assets/uploads";

  const state = {
    owner: localStorage.getItem("sbm-owner") || "",
    repo: localStorage.getItem("sbm-repo") || "",
    branch: localStorage.getItem("sbm-branch") || "main",
    token: localStorage.getItem("sbm-token") || "",
  };

  const MESSAGES = {
    401: "The token is wrong or it has expired. Make a new token and try again.",
    403: "This token cannot write to the repository. Give it Contents: Read and write.",
    404: "GitHub cannot find that repository. Check the user name and the repository name.",
    409: "Someone saved at the same time. Try again.",
    422: "GitHub refused the change. Check that the branch name is right.",
  };

  // ---------- small helpers ----------

  function headers() {
    const out = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    if (state.token) out.Authorization = "Bearer " + state.token;
    return out;
  }

  function repoUrl() {
    return API + "/repos/" + encodeURIComponent(state.owner) + "/" + encodeURIComponent(state.repo);
  }

  function fileUrl(path) {
    return repoUrl() + "/contents/" + path + "?ref=" + encodeURIComponent(state.branch);
  }

  async function fail(answer) {
    let detail = "";
    try {
      const data = await answer.json();
      detail = data && data.message ? data.message : "";
    } catch (error) {
      detail = "";
    }
    if (MESSAGES[answer.status]) return new Error(MESSAGES[answer.status]);
    if (answer.status === 0 || answer.status >= 500) {
      return new Error("GitHub did not answer. Check your internet.");
    }
    return new Error(detail || "GitHub refused the request (code " + answer.status + ").");
  }

  function textToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(binary);
  }

  function base64ToText(base64) {
    const clean = String(base64 || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.onerror = () => reject(new Error("Could not read that photo."));
      reader.readAsDataURL(blob);
    });
  }

  async function getFile(path) {
    const answer = await fetch(fileUrl(path), { headers: headers(), cache: "no-store" });
    if (answer.status === 404) return null;
    if (!answer.ok) throw await fail(answer);
    const data = await answer.json();
    return { sha: data.sha, text: base64ToText(data.content) };
  }

  async function putFile(path, content, message, sha) {
    const answer = await fetch(repoUrl() + "/contents/" + path, {
      method: "PUT",
      headers: { ...headers(), "content-type": "application/json" },
      body: JSON.stringify({
        message,
        content,
        branch: state.branch,
        ...(sha ? { sha } : {}),
      }),
    });
    if (!answer.ok) throw await fail(answer);
    return answer.json();
  }

  async function readProducts() {
    const file = await getFile(PRODUCTS_FILE);
    if (!file) return { list: [], sha: "" };
    let list;
    try {
      list = JSON.parse(file.text);
    } catch (error) {
      throw new Error("data/products.json has a mistake. Open it in GitHub and fix it, then try again.");
    }
    if (!Array.isArray(list)) throw new Error("data/products.json must hold a list of items.");
    return { list, sha: file.sha };
  }

  async function writeProducts(list, message) {
    const file = await getFile(PRODUCTS_FILE);
    const text = JSON.stringify(list, null, 2) + "\n";
    await putFile(PRODUCTS_FILE, textToBase64(text), message, file ? file.sha : "");
  }

  function makeId(name, list) {
    const base =
      String(name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "item";
    let id = base;
    let n = 2;
    while (list.some((row) => row.id === id)) {
      id = base + "-" + n;
      n++;
    }
    return id;
  }

  // ---------- what the page uses ----------

  async function check() {
    if (!state.owner || !state.repo) {
      throw new Error("Type your GitHub user name and the repository name.");
    }
    if (!state.token) throw new Error("Type your access token.");
    const answer = await fetch(repoUrl(), { headers: headers(), cache: "no-store" });
    if (!answer.ok) throw await fail(answer);
    const data = await answer.json();
    if (data.permissions && data.permissions.push === false) {
      throw new Error("This token can only read. Make a token with Contents: Read and write.");
    }
    return data;
  }

  return {
    state,
    remember(values) {
      Object.assign(state, values);
      localStorage.setItem("sbm-owner", state.owner);
      localStorage.setItem("sbm-repo", state.repo);
      localStorage.setItem("sbm-branch", state.branch || "main");
      localStorage.setItem("sbm-token", state.token);
    },
    forget() {
      state.token = "";
      localStorage.removeItem("sbm-token");
    },
    check,
    async list() {
      return (await readProducts()).list;
    },
    async updatePrice(id, price) {
      const { list } = await readProducts();
      const row = list.find((item) => item.id === id);
      if (!row) throw new Error("That item is not in data/products.json any more.");
      row.price = Number(price);
      await writeProducts(list, "Price of " + row.name + " is now KES " + row.price);
      return row;
    },
    async add(input) {
      const { list } = await readProducts();
      const row = {
        id: makeId(input.name, list),
        cat: input.cat,
        name: input.name,
        meta: input.meta || "",
        price: Number(input.price),
        img: "",
      };
      list.push(row);
      await writeProducts(list, "Add " + row.name);
      return row;
    },
    async remove(id) {
      const { list } = await readProducts();
      const row = list.find((item) => item.id === id);
      if (!row) return;
      await writeProducts(
        list.filter((item) => item.id !== id),
        "Delete " + row.name
      );
    },
    async saveOrderConfig(url) {
      const path = "data/orders-config.json";
      const existing = await getFile(path);
      const text = JSON.stringify({ url }, null, 2) + "\n";
      await putFile(
        path,
        textToBase64(text),
        "Set the orders endpoint",
        existing ? existing.sha : ""
      );
    },
    async uploadImage(id, blob) {
      const path = UPLOAD_DIR + "/" + id + ".jpg";
      const existing = await getFile(path);
      await putFile(path, await blobToBase64(blob), "Photo for " + id, existing ? existing.sha : "");

      const { list } = await readProducts();
      const row = list.find((item) => item.id === id);
      if (row) {
        row.img = path;
        await writeProducts(list, "Photo for " + row.name);
      }
      return path;
    },
  };
})();
