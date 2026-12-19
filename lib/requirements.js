import {products} from './services.js';

const clean=v=>String(v??'').replace(/_+/g,' ').replace(/\b(?:meta|facebook|instagram)\b/gi,' ').replace(/\s+/g,' ').trim().slice(0,800);
const useful=v=>v&&!/^(?:[-—–]|n\/?a|none|null|undefined|not available|no|false|0|नहीं)$/i.test(v);
const types=[
 [products[0],/\b(?:web\s*sites?|web\s*(?:design\w*|development|pages?)|landing pages?|e[- ]?commerce|online store|web)\b|वेबसाइट/i],
 [products[1],/\b(?:(?:company|business|corporate|organisation|firm)\s*(?:profiles?|brochure|presentation)|profile(?:s| design\w*)?)\b|प्रोफाइल|प्रोफ़ाइल/i],
 [products[2],/\b(?:softwares?|saas|(?:custom|mobile|android|ios|web) apps?|app development|custom application)\b|सॉफ्टवेयर|सॉफ़्टवेयर/i],
];
function matches(text){
 const positive=text.replace(/\bweb apps?\b/gi,'custom app').split(/[,;/+&]|\band\b|\bor\b/i)
   .filter(part=>!/\b(?:not|no|don't|dont|without|already|never)\b|नहीं/i.test(part));
 return types.filter(([,pattern])=>positive.some(part=>pattern.test(part))).map(([name])=>name);
}

// Prefer the explicit answer over indirect fields such as page count or budget.
export function requirementFields(fields=[],fallback=''){
 const direct=[],specific=[],details=new Map();
 const basic=[
 ['business_type','Business type',/business type|type of business|business category|nature of business|industry/i],
 ['profile_pages','Profile pages',/profile.*page|page.*profile/i],
 ['pages','Pages',/pages?/i],
 ['website_budget','Website budget',/web.*budget|budget.*web/i],
 ['budget','Budget',/budget|investment|बजट/i],
 ['content','Content readiness',/content/i],
 ['deadline','Timeline',/timeline|deadline|delivery date/i],
 ['hosting','Hosting',/hosting|server requirement/i]
 ];
 for(const f of Array.isArray(fields)?fields:[]){
   const label=clean(f?.label||f?.key).replace(/[?:*]+$/,'').trim();
   const v=clean(f?.value??f?.displayValue);
   const detail=basic.find(d=>d[2].test(label));
   if(detail&&v&&!/\b(id|campaign|adset|ad|tracking|source|utm|form name)\b/i.test(label)){
     const [key,title]=detail;
     details.set(key,{key,label:title,value:v,displayValue:v,isFormAnswer:true});continue;
   }
   if(!useful(v)||/\b(?:campaign|adset|ad|advertisement|form name|platform|source|tracking|utm|status|id|verified|url|link|address|email|phone|company name|industry)\b/i.test(label))continue;
   const topic=matches(label);
   const question=/\b(?:requirements?|services?|products?|interested in|looking for|what do you (?:want|need)|project type|project details|what would you like|how can we help)\b|आवश्यकता|चाहिए|ज़रूरत|जरूरत/i.test(label);
   const ancillary=/\b(?:pages?|budget|price|cost|investment|content|hosting|domain|server|timeline)\b/i.test(label);
   if(ancillary)continue;
   if(question&&matches(v).length){direct.push(v);continue}
   if(topic.length===1&&(question||/^(?:yes|true|1|हाँ|हां)$/i.test(v)||/^(?:website|company profile|custom software|profile|software|web)$/i.test(label))){
     specific.push(topic[0]+(/^(?:yes|true|1|हाँ|हां)$/i.test(v)?'':' — '+v));
   }else if(question||(/^(?:comments?|message|remarks?|description|other details)$/i.test(label)&&matches(v).length)){
     direct.push(v);
   }
 }
 const answers=[...new Set([...direct,...specific])];
 if(!answers.length&&useful(clean(fallback)))answers.push(clean(fallback));

 if(!answers.length&&details.has("profile_pages"))answers.push("Company Profile");
 const value=answers.join(' / ').slice(0,1200);
 const names=matches(value);
 const service=names[0]||'';
 return {service,department:({'Company Profile':'profile',Website:'website','Custom Software':'custom'})[service]||'',
   services:Object.fromEntries(names.map(name=>[name,'interested'])),
   formFields:[...(value?[{key:'requirement',label:'Requirement',value,displayValue:value,isFormAnswer:true}]:[]),...details.values()]};
}

// Import boundary shared by preview and API. Keep contact and duplicate matching keys.
export function contactOnly(row={}){
 const result={};
 for(const key of ['id','name','company','phone','email','city','state','externalLeadId','createdAt','submittedAt']){
   if(typeof row?.[key]==='string')result[key]=row[key];
 }
 return {...result,...requirementFields(row?.formFields,row?.service),imported:true,importFileName:'Imported CSV',
   stage:'New Lead',temp:'Warm',callStatus:'not_called',source:'CSV',importSource:'CSV'};
}
