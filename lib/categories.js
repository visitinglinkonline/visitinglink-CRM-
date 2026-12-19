export const categories=['Company Profile','Website Designing','Custom Software','CRM'];
export function category(task){
  if(task.category)return task.category;
  const type=String(task.type||task.service||'');
  const name=String(task.name||'');
  if(/^(crm)$/i.test(type))return 'CRM';
  if(categories.includes(type))return type;
  if(/custom|software|app dev/i.test(type+' '+name))return categories[2];
  if(/website|web design|landing page/i.test(type+' '+name))return categories[1];
  return categories[0];
}
export const indiaDate=(ms=Date.now())=>new Date(ms+19800000).toISOString().slice(0,10);
