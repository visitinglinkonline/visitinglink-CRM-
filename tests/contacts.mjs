import assert from 'node:assert/strict'
import {resolveContact} from '../backend/linked.js'
const a={id:'a',name:'Rohan Mehta',avatar:'/sales.webp',accessRole:'sales',assignedLeadIds:['x']}
const b={id:'b',name:'New rep',avatar:'new',accessRole:'sales',assignedLeadIds:[]}
const state={team:[a,b]}
const p={id:'x',members:[]}
resolveContact(p,state)
assert.equal(p.members[0].name,a.name)
a.assignedLeadIds=[];b.assignedLeadIds=['x'];resolveContact(p,state)
assert.equal(p.members[0].avatar,'new')
b.name='Changed';b.avatar='updated';resolveContact(p,state)
assert.deepEqual([p.members[0].name,p.members[0].avatar],['Changed','updated'])
b.assignedLeadIds=[];resolveContact(p,state);assert.equal(p.members.length,0)
console.log('PASS rep, reassignment, profile refresh and removal')
import {applyCatalog} from '../backend/catalog.js'
const catalog={crmSettings:{rev:4,packages:[{category:'Website',name:'Growth',price:26900},{category:'CRM',name:'Basic',price:10000}]}}
for(const extra of [{},{privatePrices:true},{selected:0}]){
 const project={service:'Website',selected:null,packages:[{name:'Basic',price:12000}],...extra}
 applyCatalog(project,catalog)
 assert.equal(project.packages.length,1)
 assert.equal(project.packages[0].price,extra.privatePrices||extra.selected===0?12000:26900)
}
console.log('PASS shared package updates, service filtering, private and confirmed price protection')
