// Existing personal offers and already accepted totals are immutable under catalogue edits.
export function applyCatalog(p,state){
 const settings=state.crmSettings
 if(!settings?.packages||p.selected!==null||p.privatePrices||p.catalogRev===settings.rev)return
 const items=settings.packages.filter(x=>x.category===p.service)
 if(!items.length)return
 const custom=p.packages.find(x=>x.tier==='enterprise'&&x.price>0)
 p.packages=items.map(x=>custom&&x.tier==='enterprise'?custom:{...x})
 p.catalogRev=settings.rev
}
