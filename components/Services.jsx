import {products,serviceMap} from '@/lib/services';
const columns=[['interested','Interested'],['bought','Purchased'],['declined','Not interested']];
export function ServicePicker({lead,change}){
 const map=serviceMap(lead);
 return <section className="service-picker" aria-label="Service preferences">
   <div className="service-row service-labels"><strong>Service</strong>{columns.map(([id,title])=><span key={id}>{title}</span>)}</div>
   {products.map(p=>{
     return <div className="service-row" key={p}><b>{p}</b>
       {columns.map(([id,title])=><label key={id} data-state={id}>
        <input type="checkbox" aria-label={p+' · '+title} checked={map[p]===id} onChange={()=>{
          const next={...map};if(next[p]===id)delete next[p];else next[p]=id;change(next);
        }}/></label>)}
     </div>
   })}
 </section>

}
