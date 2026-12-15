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
