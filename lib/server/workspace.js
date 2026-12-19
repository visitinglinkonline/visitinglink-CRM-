import {products} from '../services.js';
export const isWeb=()=>true;
export const appState=state=>state;
export function serviceFields(web,value){
 const service=typeof value==='string'?value.slice(0,48):'';
 return {service,department:service==='Company Profile'?'profile':service==='Custom Software'?'custom':service==='Website'?'website':''};
}
