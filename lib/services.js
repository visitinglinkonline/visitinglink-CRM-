export const products=['Website','Company Profile','Custom Software','CRM'];
export const salesTabs=['All contacts',...products];
export const states=['interested','bought','declined'];
export function serviceMap(l={}){
  const map={};
  if(l.services&&typeof l.services==='object'){
    for(const p of Object.keys(l.services))if(!(p in Object.prototype)&&states.includes(l.services[p]))map[p]=l.services[p];
  }else{
    const choice=l.service==='Company Profile + Website'?['Company Profile','Website']:[l.service];
    for(const p of choice)if(products.includes(p))map[p]=['Converted','Converted / Payment Done'].includes(l.stage)?'bought':['Archived','Lost'].includes(l.stage)?'declined':'interested';
  }
  return map;
}
export function selected(l,value){
  const map=serviceMap(l);
  return Object.keys(map).filter(p=>map[p]===value);
}
export function inGroup(l,group){
  if(group==='All contacts')return true;
  return ['interested','bought'].includes(serviceMap(l)[group]);
}
export function priority(l){
  return selected(l,'interested')[0]||selected(l,'bought')[0]||'';
}
export function applyServices(lead,values){
  lead.services=serviceMap({...lead,services:values});
  lead.service=priority(lead);
  lead.department=lead.service==='Custom Software'?'custom':lead.service==='Company Profile'?'profile':lead.service==='Website'?'website':'';
}
export function canPitch(l,group){
  const map=serviceMap(l);
  if(l.contactReview)return false;
  if(products.includes(group))return map[group]==='interested';
  return !Object.keys(map).length||Object.values(map).includes('interested');
}
