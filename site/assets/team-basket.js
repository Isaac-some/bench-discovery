const key='bench.public.candidates.v1';
export function basket(){
  try{const a=JSON.parse(sessionStorage.getItem(key));return Array.isArray(a)?a:[]}catch{return []}
}
export function storeBasket(items){
  sessionStorage.setItem(key,JSON.stringify(items));
  document.querySelectorAll('[data-basket-count]').forEach(el=>el.textContent=String(items.length));
}
export function remember(selection,c){
  const before=basket();
  if(before.some(s=>s.id===selection.id))return false;
  const {model,modelVersion,harness,harnessVersion,tools}=c;
  storeBasket([{...selection,model,modelVersion,harness,harnessVersion,...(c.preset?{preset:c.preset}:{}),tools:tools?.map(t=>t.name),fresh:true},...before]);
  return true;
}
