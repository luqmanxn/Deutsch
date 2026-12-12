const search = document.getElementById("search");

function matchesSearch(text){
  if(!search) return true;
  const q=search.value.trim().toLowerCase();
  if(!q)return true;
  return text.toLowerCase().includes(q);
}
