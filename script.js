const languageButton = document.getElementById("language-toggle");
let currentLanguage = "pt";
function setLanguage(language) {
  currentLanguage = language;
  document.documentElement.lang = language === "pt" ? "pt-BR" : "en";
  document.querySelectorAll("[data-pt][data-en]").forEach((element) => { element.innerHTML = element.dataset[language]; });
  languageButton.textContent = language === "pt" ? "EN" : "PT";
  languageButton.setAttribute("aria-label", language === "pt" ? "Switch to English" : "Mudar para português");
}
languageButton.addEventListener("click", () => setLanguage(currentLanguage === "pt" ? "en" : "pt"));
document.getElementById("year").textContent = new Date().getFullYear();

async function loadPortfolioGallery() {
  const gallery = document.getElementById("portfolio-gallery");
  if (!gallery || !window.supabase || !window.PORTFOLIO_SUPABASE_CONFIG) return;
  const client = window.supabase.createClient(window.PORTFOLIO_SUPABASE_CONFIG.url, window.PORTFOLIO_SUPABASE_CONFIG.publishableKey);
  const { data, error } = await client.from("portfolio_items").select("id,title,description,category,image_path,sort_order")
    .eq("published", true).order("sort_order", { ascending: true }).order("created_at", { ascending: false });
  if (error) { gallery.textContent = "Não foi possível carregar os trabalhos no momento."; return; }
  if (!data || !data.length) { gallery.textContent = "Novos trabalhos serão publicados aqui em breve."; return; }
  gallery.replaceChildren(...data.map((item) => {
    const card = document.createElement("a");
    card.className = "gallery-card";
    card.href = "trabalho.html?id=" + encodeURIComponent(item.id);
    const image = document.createElement("img");
    image.loading = "lazy"; image.alt = item.title;
    if (item.image_path) image.src = client.storage.from("portfolio-media").getPublicUrl(item.image_path).data.publicUrl;
    else image.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400'%3E%3Crect width='100%25' height='100%25' fill='%23101c30'/%3E%3Ctext x='50%25' y='54%25' fill='%23c5a66a' font-size='64' text-anchor='middle' font-family='Arial'%3EBF%3C/text%3E%3C/svg%3E";
    const content = document.createElement("div"); content.className = "gallery-card-content";
    const category = document.createElement("span"); category.textContent = item.category || "Projeto";
    const title = document.createElement("h4"); title.textContent = item.title;
    const description = document.createElement("p"); description.textContent = item.description || "";
    const action = document.createElement("strong"); action.className = "gallery-open"; action.textContent = currentLanguage === "pt" ? "Ver projeto ↗" : "View project ↗";
    content.append(category, title, description, action); card.append(image, content); return card;
  }));
}
loadPortfolioGallery();
