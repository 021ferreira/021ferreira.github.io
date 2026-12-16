const languageButton = document.getElementById("language-toggle");
let currentLanguage = "pt";
function setLanguage(language) {
  currentLanguage = language;
  document.documentElement.lang = language === "pt" ? "pt-BR" : "en";
  document.querySelectorAll("[data-pt][data-en]").forEach((element) => {
    element.innerHTML = element.dataset[language];
  });
  languageButton.textContent = language === "pt" ? "EN" : "PT";
  languageButton.setAttribute("aria-label", language === "pt" ? "Switch to English" : "Mudar para português");
}
languageButton.addEventListener("click", () => setLanguage(currentLanguage === "pt" ? "en" : "pt"));
document.getElementById("year").textContent = new Date().getFullYear();

async function loadPortfolioGallery() {
  const gallery = document.getElementById("portfolio-gallery");
  if (!gallery || !window.supabase || !window.PORTFOLIO_SUPABASE_CONFIG) return;
  const client = window.supabase.createClient(
    window.PORTFOLIO_SUPABASE_CONFIG.url,
    window.PORTFOLIO_SUPABASE_CONFIG.publishableKey
  );
  const { data, error } = await client.from("portfolio_items")
    .select("id,title,description,category,image_path,external_url,sort_order")
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    gallery.innerHTML = '<p class="gallery-loading">Não foi possível carregar os trabalhos no momento.</p>';
    return;
  }
  if (!data || !data.length) {
    gallery.innerHTML = '<p class="gallery-loading" data-pt="Novos trabalhos serão publicados aqui em breve." data-en="New work will be published here soon.">Novos trabalhos serão publicados aqui em breve.</p>';
    return;
  }
  const ids = data.map((item) => item.id);
  const { data: resources } = await client.from("portfolio_item_resources")
    .select("id,portfolio_item_id,resource_type,title,file_path,external_url,sort_order")
    .in("portfolio_item_id", ids)
    .order("sort_order", { ascending: true });
  const grouped = new Map();
  (resources || []).forEach((resource) => {
    if (!grouped.has(resource.portfolio_item_id)) grouped.set(resource.portfolio_item_id, []);
    grouped.get(resource.portfolio_item_id).push(resource);
  });
  gallery.replaceChildren(...data.map((item) => {
    const card = document.createElement("article");
    card.className = "gallery-card";
    if (item.image_path) {
      const image = document.createElement("img");
      image.loading = "lazy";
      image.alt = item.title;
      image.src = client.storage.from("portfolio-media").getPublicUrl(item.image_path).data.publicUrl;
      card.append(image);
    } else {
      const firstImage = (grouped.get(item.id) || []).find((r) => r.resource_type === "image");
      if (firstImage) {
        const image = document.createElement("img");
        image.loading = "lazy";
        image.alt = firstImage.title;
        image.src = client.storage.from("portfolio-media").getPublicUrl(firstImage.file_path).data.publicUrl;
        card.append(image);
      } else {
        const placeholder = document.createElement("div");
        placeholder.className = "gallery-placeholder";
        placeholder.textContent = "BF";
        card.append(placeholder);
      }
    }
    const content = document.createElement("div");
    content.className = "gallery-card-content";
    const category = document.createElement("span");
    category.textContent = item.category || "Projeto";
    const title = document.createElement("h4");
    title.textContent = item.title;
    const description = document.createElement("p");
    description.textContent = item.description || "";
    content.append(category, title, description);
    const links = document.createElement("div");
    links.className = "gallery-resource-links";
    if (item.external_url) addSafeLink(links, item.external_url, currentLanguage === "pt" ? "Ver projeto" : "View project");
    (grouped.get(item.id) || []).forEach((resource) => {
      if (resource.resource_type === "image") {
        const a = document.createElement("a");
        a.className = "gallery-resource-image";
        a.href = client.storage.from("portfolio-media").getPublicUrl(resource.file_path).data.publicUrl;
        a.target = "_blank"; a.rel = "noopener noreferrer";
        const img = document.createElement("img"); img.loading = "lazy"; img.alt = resource.title; img.src = a.href;
        a.append(img); links.append(a);
      } else if (resource.resource_type === "document") {
        addSafeLink(links, client.storage.from("portfolio-media").getPublicUrl(resource.file_path).data.publicUrl, resource.title, true);
      } else if (resource.resource_type === "link") {
        addSafeLink(links, resource.external_url, resource.title);
      }
    });
    if (links.childElementCount) content.append(links);
    card.append(content);
    return card;
  }));
}
function addSafeLink(container, rawUrl, label, download = false) {
  try {
    const url = new URL(rawUrl);
    if (!["https:", "http:"].includes(url.protocol)) return;
    const link = document.createElement("a");
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    if (download) link.textContent = "↳ " + label;
    else link.textContent = label + " ↗";
    container.append(link);
  } catch {}
}
loadPortfolioGallery();
