let currentTopic = "Adjective Conjugation";
let currentSub = "The Simple Tree";
const themeToggle=document.getElementById("themeToggle");
const savedTheme=localStorage.getItem("germanPatternTheme");
if(savedTheme==="light")document.body.classList.add("light");

function updateThemeButton(){
  const light=document.body.classList.contains("light");
  themeToggle.textContent=light?"☾ Dunkel":"☀︎ Hell";
  themeToggle.setAttribute("aria-label",light?"Dunkles Design aktivieren":"Helles Design aktivieren");
}
themeToggle.addEventListener("click",()=>{
  document.body.classList.toggle("light");
  localStorage.setItem("germanPatternTheme",document.body.classList.contains("light")?"light":"dark");
  updateThemeButton();
});

updateThemeButton();

search.addEventListener("input",renderAll);
renderAll();
