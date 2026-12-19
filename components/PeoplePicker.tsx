'use client'
import {useState} from 'react'
import {Avatar} from './ui'

type Person = {id:string,name:string,role?:string,accessRole?:string,email?:string,avatar?:string,active?:boolean}
type Props = {label:string,people:Person[],value:string[],onChange:(ids:string[])=>void,disabled?:boolean,hint?:string}
export default function PeoplePicker({label,people,value,onChange,disabled=false,hint}:Props) {
 const [query,search]=useState('')
 const terms=query.toLowerCase().trim().split(/\s+/)
 const results=people.filter(m=>m.active!==false&&terms.every(t=>[m.name,m.role,m.accessRole,m.email].join(' ').toLowerCase().includes(t)))
 const chosen=new Set(value)
 const count=results.filter(m=>chosen.has(m.id)).length
 function change(group:Person[],add:boolean){
   const next=new Set(value)
   group.forEach(m=>add?next.add(m.id):next.delete(m.id))
   onChange(Array.from(next))
 }
 return <div className="field full field-wide vl-people teamSearch" role="group" aria-label={label}>
   <div className="vl-people-title"><strong>{label}</strong><small aria-live="polite">{chosen.size} selected</small></div>
   <input type="search" aria-label="Find team member" placeholder="Search name, role or email" value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>
   <label><input type="checkbox" disabled={disabled||!results.length} checked={!!count&&count===results.length} ref={el=>{if(el)el.indeterminate=count>0&&count<results.length}} onChange={e=>change(results,e.target.checked)}/>{query.trim()?'Select results':'Select all'} ({results.length})</label>
   <div className="teamList">{results.map(m=><label key={m.id}>
     <Avatar name={m.name} size="tiny" src={m.avatar}/>
     <span><strong>{m.name}</strong><small>{m.role||m.accessRole}</small></span>
     <input type="checkbox" disabled={disabled} checked={chosen.has(m.id)} onChange={e=>change([m],e.target.checked)}/>
   </label>)}</div>
   {!results.length&&<small>{query?'No matching members':'No eligible members'}</small>}
   {hint&&<small>{hint}</small>}
 </div>
}
