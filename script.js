const languageButton=document.getElementById("language-toggle");let currentLanguage="pt";
function setLanguage(language){currentLanguage=language;document.documentElement.lang=language==="pt"?"pt-BR":"en";document.querySelectorAll("[data-pt][data-en]").forEach(el=>el.innerHTML=el.dataset[language]);languageButton.textContent=language==="pt"?"EN":"PT";languageButton.setAttribute("aria-label",language==="pt"?"Switch to English":"Mudar para português");}
languageButton.addEventListener("click",()=>setLanguage(currentLanguage==="pt"?"en":"pt"));document.getElementById("year").textContent=new Date().getFullYear();
async function loadPortfolioGallery(){
  const works=document.getElementById("portfolio-gallery");
  const projects=document.getElementById("portfolio-projects");
  if(!works||!projects||!window.supabase||!window.PORTFOLIO_SUPABASE_CONFIG)return;
  const client=window.supabase.createClient(window.PORTFOLIO_SUPABASE_CONFIG.url,window.PORTFOLIO_SUPABASE_CONFIG.publishableKey);
  const {data,error}=await client.from("portfolio_items").select("id,title,description,category,image_path,item_type,sort_order").eq("published",true).order("sort_order",{ascending:true}).order("created_at",{ascending:false});
  if(error){works.textContent="Não foi possível carregar os trabalhos.";projects.textContent="Não foi possível carregar os projetos.";return;}
  const items=data||[];
  const makeImage=(item)=>item.image_path?client.storage.from("portfolio-media").getPublicUrl(item.image_path).data.publicUrl:"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400'%3E%3Crect width='100%25' height='100%25' fill='%23101c30'/%3E%3Ctext x='50%25' y='54%25' fill='%23c5a66a' font-size='64' text-anchor='middle' font-family='Arial'%3EBF%3C/text%3E%3C/svg%3E";
  const workItems=items.filter(item=>(item.item_type||"work")==="work");
  const projectItems=items.filter(item=>item.item_type==="project");
  if(!workItems.length)works.textContent="Novos trabalhos serão publicados aqui em breve.";
  else works.replaceChildren(...workItems.map(item=>{
    const card=document.createElement("a");card.className="gallery-card";card.href="trabalho.html?id="+encodeURIComponent(item.id);
    const img=document.createElement("img");img.loading="lazy";img.alt=item.title;img.src=makeImage(item);
    const content=document.createElement("div");content.className="gallery-card-content";
    const category=document.createElement("span");category.textContent=item.category||"Trabalho";
    const title=document.createElement("h4");title.textContent=item.title;
    const desc=document.createElement("p");desc.textContent=item.description||"";
    const open=document.createElement("strong");open.className="gallery-open";open.textContent=currentLanguage==="pt"?"Ver trabalho ↗":"View work ↗";
    content.append(category,title,desc,open);card.append(img,content);return card;
  }));
  if(!projectItems.length)projects.textContent="Novos projetos serão publicados aqui em breve.";
  else projects.replaceChildren(...projectItems.map((item,index)=>{
    const card=document.createElement("a");card.className="project-card project-card-link";card.href="trabalho.html?id="+encodeURIComponent(item.id);
    const number=document.createElement("span");number.className="project-number";number.textContent=String(index+1).padStart(2,"0")+" / PROJECT";
    const main=document.createElement("div");main.className="project-main";
    const title=document.createElement("h3");title.textContent=item.title;
    const desc=document.createElement("p");desc.textContent=item.description||"";
    const tags=document.createElement("div");tags.className="tags";const tag=document.createElement("span");tag.textContent=item.category||"Projeto";tags.append(tag);
    main.append(title,desc,tags);
    const status=document.createElement("span");status.className="project-status";status.textContent=currentLanguage==="pt"?"Ver projeto ↗":"View project ↗";
    card.append(number,main,status);return card;
  }));
}
loadPortfolioGallery();