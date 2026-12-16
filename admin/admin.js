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
let currentResources = [];

function message(id, text) { $(id).textContent = text || ""; }
function imageUrl(path) {
  if (!path) return "";
  return supabaseClient.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
function safeFileName(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]/g, "-");
}
function currentItemId() { return $("item-id").value; }
function resetForm() {
  itemForm.reset();
  $("item-id").value = "";
  $("item-order").value = "0";
  $("item-type").value = "work";
  $("item-published").checked = true;
  $("item-show-url").checked = false;
  $("item-url-field").hidden = true;
  $("item-url").value = "";
  $("form-title").textContent = "Adicionar conteúdo";
  $("save-button").textContent = "Salvar conteúdo";
  $("resource-manager").hidden = true;
  message("save-message", "");
}
async function showDashboard(user) {
  loginPanel.hidden = true;
  dashboard.hidden = false;
  $("session-label").textContent = "Conectado: " + (user.email || "conta autorizada");
  await loadItems();
}
async function loadItems() {
  $("items-list").innerHTML = "<p>Carregando conteúdos...</p>";
  const { data, error } = await supabaseClient.from("portfolio_items").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
  if (error) {
    $("items-list").textContent = "Não foi possível carregar os trabalhos: " + error.message;
    return;
  }
  currentItems = data || [];
  if (!currentItems.length) {
    $("items-list").innerHTML = '<p class="admin-empty">Nenhum conteúdo cadastrado ainda. Use o formulário acima para adicionar o primeiro.</p>';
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
    const typeLabel = document.createElement("span");
    typeLabel.className = "admin-item-type";
    typeLabel.textContent = item.item_type === "project" ? "PROJETO" : "TRABALHO";
    desc.textContent = item.category + (item.description ? " · " + item.description : "");
    info.append(typeLabel);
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
  $("item-category").value = item.category || "Outro";
  $("item-type").value = item.item_type || "work";
  $("item-order").value = item.sort_order ?? 0;
  $("item-url").value = item.external_url || "";
  $("item-show-url").checked = Boolean(item.external_url);
  $("item-url-field").hidden = !item.external_url;
  $("item-published").checked = item.published;
  $("form-title").textContent = item.item_type === "project" ? "Editar projeto" : "Editar trabalho";
  $("save-button").textContent = "Salvar alterações";
  $("resource-manager").hidden = false;
  $("resource-project-label").textContent = (item.item_type === "project" ? "Projeto: " : "Trabalho: ") + item.title;
  message("save-message", "Imagem de capa atual mantida se nenhum novo arquivo for selecionado.");
  loadResources();
  window.scrollTo({ top: itemForm.getBoundingClientRect().top + window.scrollY - 30, behavior: "smooth" });
}
async function togglePublished(item) {
  const { error } = await supabaseClient.from("portfolio_items").update({ published: !item.published }).eq("id", item.id);
  if (error) alert("Não foi possível atualizar: " + error.message);
  else await loadItems();
}
async function deleteItem(item) {
  if (!confirm("Excluir o trabalho “" + item.title + "” e todos os materiais associados?")) return;
  const { data: resources } = await supabaseClient.from("portfolio_item_resources").select("file_path").eq("portfolio_item_id", item.id);
  const { error } = await supabaseClient.from("portfolio_items").delete().eq("id", item.id);
  if (error) { alert("Não foi possível excluir: " + error.message); return; }
  const paths = (resources || []).map((r) => r.file_path).filter(Boolean);
  if (item.image_path) paths.push(item.image_path);
  if (paths.length) await supabaseClient.storage.from(bucket).remove(paths);
  if (currentItemId() === item.id) resetForm();
  await loadItems();
}
async function loadResources() {
  const itemId = currentItemId();
  if (!itemId) return;
  $("resource-list").innerHTML = "<p>Carregando materiais...</p>";
  const { data, error } = await supabaseClient.from("portfolio_item_resources").select("*").eq("portfolio_item_id", itemId).order("sort_order", { ascending: true }).order("created_at", { ascending: true });
  if (error) { $("resource-list").textContent = "Erro ao carregar materiais: " + error.message; return; }
  currentResources = data || [];
  if (!currentResources.length) {
    $("resource-list").innerHTML = '<p class="admin-empty">Nenhum arquivo ou link adicionado a este trabalho.</p>';
    return;
  }
  $("resource-list").replaceChildren(...currentResources.map((resource, index) => {
    const row = document.createElement("div");
    row.className = "resource-row";
    const icon = document.createElement("span");
    icon.className = "resource-icon";
    icon.textContent = resource.resource_type === "image" ? "IMG" : resource.resource_type === "document" ? "PDF" : "LINK";
    const info = document.createElement("div");
    info.className = "resource-info";
    const title = document.createElement("strong");
    title.textContent = resource.title;
    const sub = document.createElement("small");
    sub.textContent = resource.resource_type === "link" ? resource.external_url : resource.file_path;
    info.append(title, sub);
    const actions = document.createElement("div");
    actions.className = "resource-row-actions";
    const edit = document.createElement("button");
    edit.type = "button"; edit.textContent = "Editar"; edit.title = "Editar título ou endereço";
    edit.addEventListener("click", () => editResource(resource));
    const up = document.createElement("button");
    up.type = "button"; up.textContent = "↑"; up.title = "Mover para cima"; up.disabled = index === 0;
    up.addEventListener("click", () => moveResource(index, -1));
    const down = document.createElement("button");
    down.type = "button"; down.textContent = "↓"; down.title = "Mover para baixo"; down.disabled = index === currentResources.length - 1;
    down.addEventListener("click", () => moveResource(index, 1));
    const del = document.createElement("button");
    del.type = "button"; del.className = "delete"; del.textContent = "Excluir";
    del.addEventListener("click", () => deleteResource(resource));
    actions.append(edit, up, down, del);
    row.append(icon, info, actions);
    return row;
  }));
}
async function editResource(resource) {
  const title = prompt("Nome deste material:", resource.title);
  if (title === null) return;
  const trimmedTitle = title.trim();
  if (!trimmedTitle) { alert("O título não pode ficar vazio."); return; }
  const changes = { title: trimmedTitle };
  if (resource.resource_type === "link") {
    const rawUrl = prompt("Endereço do link:", resource.external_url);
    if (rawUrl === null) return;
    let url;
    try { url = new URL(rawUrl.trim()); } catch { alert("Informe um endereço válido."); return; }
    if (!["http:", "https:"].includes(url.protocol)) { alert("Use um link HTTP ou HTTPS."); return; }
    changes.external_url = url.href;
  }
  const { error } = await supabaseClient.from("portfolio_item_resources").update(changes).eq("id", resource.id);
  if (error) { alert("Não foi possível editar: " + error.message); return; }
  await loadResources();
}
async function moveResource(index, direction) {
  const target = index + direction;
  if (target < 0 || target >= currentResources.length) return;
  const first = currentResources[index], second = currentResources[target];
  const { error: e1 } = await supabaseClient.from("portfolio_item_resources").update({ sort_order: target }).eq("id", first.id);
  const { error: e2 } = await supabaseClient.from("portfolio_item_resources").update({ sort_order: index }).eq("id", second.id);
  if (e1 || e2) alert("Não foi possível reorganizar os materiais.");
  await loadResources();
}
async function deleteResource(resource) {
  if (!confirm("Excluir “" + resource.title + "”?")) return;
  const { error } = await supabaseClient.from("portfolio_item_resources").delete().eq("id", resource.id);
  if (error) { alert("Não foi possível excluir: " + error.message); return; }
  if (resource.file_path) await supabaseClient.storage.from(bucket).remove([resource.file_path]);
  await loadResources();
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
    const id = currentItemId();
    const existing = currentItems.find((item) => item.id === id);
    let imagePath = existing?.image_path || null;
    const file = $("item-image").files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) throw new Error("A imagem de capa ultrapassa o limite de 10 MB.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Formato de capa não permitido. Use PNG, JPG ou WebP.");
      const path = Date.now() + "-" + safeFileName(file.name);
      const { error: uploadError } = await supabaseClient.storage.from(bucket).upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      imagePath = path;
    }
    const showProjectLink = $("item-show-url").checked;
    const projectUrl = $("item-url").value.trim();
    if (showProjectLink && !projectUrl) throw new Error("Adicione o endereço do projeto ou desmarque a opção “Visitar projeto”.");
    if (showProjectLink) {
      let parsedUrl;
      try { parsedUrl = new URL(projectUrl); } catch { throw new Error("Informe um link válido para “Visitar projeto”."); }
      if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("O link deve começar com http:// ou https://.");
    }
    const record = {
      title: $("item-title").value.trim(),
      item_type: $("item-type").value,
      description: $("item-description").value.trim(),
      category: $("item-category").value,
      image_path: imagePath,
      external_url: showProjectLink ? new URL(projectUrl).href : null,
      sort_order: Number($("item-order").value) || 0,
      published: $("item-published").checked
    };
    const result = id
      ? await supabaseClient.from("portfolio_items").update(record).eq("id", id).select().single()
      : await supabaseClient.from("portfolio_items").insert(record).select().single();
    if (result.error) throw result.error;
    if (file && existing?.image_path && existing.image_path !== imagePath) await supabaseClient.storage.from(bucket).remove([existing.image_path]);
    $("item-id").value = result.data.id;
    $("resource-manager").hidden = false;
    $("resource-project-label").textContent = (result.data.item_type === "project" ? "Projeto: " : "Trabalho: ") + result.data.title;
    $("form-title").textContent = $("item-type").value === "project" ? "Editar projeto" : "Editar trabalho";
    $("save-button").textContent = "Salvar alterações";
    message("save-message", "Conteúdo salvo. Agora você pode adicionar arquivos e links.");
    await loadItems();
    await loadResources();
  } catch (error) {
    message("save-message", "Erro ao salvar: " + (error.message || "tente novamente."));
  } finally {
    button.disabled = false;
  }
});
$("resource-file-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const itemId = currentItemId();
  const files = Array.from($("resource-files").files || []);
  if (!itemId || !files.length) return;
  const button = $("resource-upload-button");
  button.disabled = true;
  message("resource-file-message", "Enviando arquivos...");
  try {
    for (const file of files) {
      if (file.size > 25 * 1024 * 1024) throw new Error(file.name + " ultrapassa 25 MB.");
      const isImage = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
      if (!isImage && file.type !== "application/pdf") throw new Error("Formato não permitido: " + file.name + ". Use imagens ou PDF.");
      const path = Date.now() + "-" + Math.random().toString(36).slice(2, 7) + "-" + safeFileName(file.name);
      const { error: uploadError } = await supabaseClient.storage.from(bucket).upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { error: insertError } = await supabaseClient.from("portfolio_item_resources").insert({
        portfolio_item_id: itemId,
        resource_type: isImage ? "image" : "document",
        title: file.name,
        file_path: path,
        mime_type: file.type,
        sort_order: currentResources.length
      });
      if (insertError) {
        await supabaseClient.storage.from(bucket).remove([path]);
        throw insertError;
      }
    }
    $("resource-file-form").reset();
    message("resource-file-message", "Arquivos adicionados com sucesso.");
    await loadResources();
  } catch (error) {
    message("resource-file-message", "Erro ao enviar: " + (error.message || "tente novamente."));
  } finally {
    button.disabled = false;
  }
});
$("resource-link-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const rawUrl = $("resource-link-url").value.trim();
  let url;
  try { url = new URL(rawUrl); } catch { message("resource-link-message", "Informe um endereço válido."); return; }
  if (!["http:", "https:"].includes(url.protocol)) { message("resource-link-message", "Use um link HTTP ou HTTPS."); return; }
  const { error } = await supabaseClient.from("portfolio_item_resources").insert({
    portfolio_item_id: currentItemId(),
    resource_type: "link",
    title: $("resource-link-title").value.trim(),
    external_url: url.href,
    sort_order: currentResources.length
  });
  if (error) { message("resource-link-message", "Erro ao adicionar link: " + error.message); return; }
  $("resource-link-form").reset();
  message("resource-link-message", "Link adicionado.");
  await loadResources();
});
$("reset-button").addEventListener("click", resetForm);
$("refresh-button").addEventListener("click", loadItems);
$("resource-refresh").addEventListener("click", loadResources);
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

$("item-show-url").addEventListener("change", () => {
  $("item-url-field").hidden = !$("item-show-url").checked;
  if (!$("item-show-url").checked) $("item-url").value = "";
});
