const { createClient } = window.supabase;
const cfg = window.PORTFOLIO_SUPABASE_CONFIG;
const supabaseClient = createClient(cfg.url, cfg.publishableKey);
const bucket = "portfolio-media";
const $ = (id) => document.getElementById(id);
const loginPanel = $("login-panel");
const dashboard = $("dashboard");
const loginForm = $("login-form");
const itemForm = $("item-form");
let currentItems = [];

function message(id, text) { $(id).textContent = text || ""; }
function imageUrl(path) {
  if (!path) return "";
  return supabaseClient.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
function resetForm() {
  itemForm.reset();
  $("item-id").value = "";
  $("item-order").value = "0";
  $("item-published").checked = true;
  $("form-title").textContent = "Adicionar trabalho";
  $("save-button").textContent = "Salvar trabalho";
  message("save-message", "");
}
async function showDashboard(user) {
  loginPanel.hidden = true;
  dashboard.hidden = false;
  $("session-label").textContent = "Conectado: " + (user.email || "conta autorizada");
  await loadItems();
}
async function loadItems() {
  $("items-list").innerHTML = "<p>Carregando trabalhos...</p>";
  const { data, error } = await supabaseClient.from("portfolio_items").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
  if (error) {
    $("items-list").textContent = "Não foi possível carregar os trabalhos: " + error.message;
    return;
  }
  currentItems = data || [];
  if (!currentItems.length) {
    $("items-list").innerHTML = '<p class="admin-empty">Nenhum trabalho cadastrado ainda. Use o formulário acima para adicionar o primeiro.</p>';
    return;
  }
  $("items-list").replaceChildren(...currentItems.map((item) => {
    const row = document.createElement("article");
    row.className = "admin-item";
    const img = document.createElement("img");
    img.alt = "";
    img.src = imageUrl(item.image_path) || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='86' height='70'%3E%3Crect width='100%25' height='100%25' fill='%23eceeea'/%3E%3C/svg%3E";
    const info = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = item.title;
    const desc = document.createElement("p");
    desc.textContent = item.category + (item.description ? " · " + item.description : "");
    const status = document.createElement("span");
    status.className = "item-status" + (item.published ? " is-published" : "");
    status.textContent = item.published ? "Publicado" : "Rascunho";
    info.append(title, desc, status);
    const actions = document.createElement("div");
    actions.className = "admin-item-actions";
    const edit = document.createElement("button");
    edit.type = "button"; edit.textContent = "Editar";
    edit.addEventListener("click", () => editItem(item.id));
    const toggle = document.createElement("button");
    toggle.type = "button"; toggle.textContent = item.published ? "Despublicar" : "Publicar";
    toggle.addEventListener("click", () => togglePublished(item));
    const del = document.createElement("button");
    del.type = "button"; del.className = "delete"; del.textContent = "Excluir";
    del.addEventListener("click", () => deleteItem(item));
    actions.append(edit, toggle, del);
    row.append(img, info, actions);
    return row;
  }));
}
function editItem(id) {
  const item = currentItems.find((entry) => entry.id === id);
  if (!item) return;
  $("item-id").value = item.id;
  $("item-title").value = item.title;
  $("item-description").value = item.description || "";
  $("item-category").value = item.category || "Projeto";
  $("item-order").value = item.sort_order ?? 0;
  $("item-url").value = item.external_url || "";
  $("item-published").checked = item.published;
  $("form-title").textContent = "Editar trabalho";
  $("save-button").textContent = "Salvar alterações";
  message("save-message", "Imagem atual mantida se nenhum novo arquivo for selecionado.");
  window.scrollTo({ top: itemForm.getBoundingClientRect().top + window.scrollY - 30, behavior: "smooth" });
}
async function togglePublished(item) {
  const { error } = await supabaseClient.from("portfolio_items").update({ published: !item.published }).eq("id", item.id);
  if (error) alert("Não foi possível atualizar: " + error.message);
  else await loadItems();
}
async function deleteItem(item) {
  if (!confirm("Excluir o trabalho “" + item.title + "”?")) return;
  const { error } = await supabaseClient.from("portfolio_items").delete().eq("id", item.id);
  if (error) { alert("Não foi possível excluir: " + error.message); return; }
  if (item.image_path) await supabaseClient.storage.from(bucket).remove([item.image_path]);
  await loadItems();
}
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  message("login-message", "Verificando acesso...");
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });
  if (error) { message("login-message", "Não foi possível entrar. Confira os dados e se a conta foi autorizada."); return; }
  const { data: allowed, error: accessError } = await supabaseClient.rpc("is_portfolio_admin");
  if (accessError || allowed !== true) {
    await supabaseClient.auth.signOut();
    message("login-message", "Esta conta ainda não tem permissão administrativa.");
    return;
  }
  message("login-message", "");
  await showDashboard(data.user);
});
itemForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("save-button");
  button.disabled = true;
  message("save-message", "Salvando...");
  try {
    const id = $("item-id").value;
    const existing = currentItems.find((item) => item.id === id);
    let imagePath = existing?.image_path || null;
    const file = $("item-image").files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) throw new Error("A imagem ultrapassa o limite de 10 MB.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Formato não permitido. Use PNG, JPG ou WebP.");
      const safeName = file.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = Date.now() + "-" + safeName;
      const { error: uploadError } = await supabaseClient.storage.from(bucket).upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      imagePath = path;
    }
    const record = {
      title: $("item-title").value.trim(),
      description: $("item-description").value.trim(),
      category: $("item-category").value,
      image_path: imagePath,
      external_url: $("item-url").value.trim() || null,
      sort_order: Number($("item-order").value) || 0,
      published: $("item-published").checked
    };
    const result = id
      ? await supabaseClient.from("portfolio_items").update(record).eq("id", id)
      : await supabaseClient.from("portfolio_items").insert(record);
    if (result.error) throw result.error;
    if (file && existing?.image_path && existing.image_path !== imagePath) await supabaseClient.storage.from(bucket).remove([existing.image_path]);
    resetForm();
    message("save-message", "Trabalho salvo com sucesso.");
    await loadItems();
  } catch (error) {
    message("save-message", "Erro ao salvar: " + (error.message || "tente novamente."));
  } finally {
    button.disabled = false;
  }
});
$("reset-button").addEventListener("click", resetForm);
$("refresh-button").addEventListener("click", loadItems);
$("logout-button").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  dashboard.hidden = true;
  loginPanel.hidden = false;
  loginForm.reset();
  resetForm();
});
$("year").textContent = new Date().getFullYear();
(async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) return;
  const { data: allowed, error } = await supabaseClient.rpc("is_portfolio_admin");
  if (!error && allowed === true) await showDashboard(session.user);
  else await supabaseClient.auth.signOut();
})();
