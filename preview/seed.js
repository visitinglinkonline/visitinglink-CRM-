if(!data.localSetup){
 data.localSetup=true
 const date=i=>new Date(Date.now()+19800000+i*86400000).toISOString().slice(0,10)
 const samples=[
 ['Arnav Sharma','Studio North','Website','11:00','Phone',0,'Follow-up',0],
 ['Kavya Singh','Sage Atelier','Company Profile','12:30','Google Meet',0,'Confirmed',1],
 ['Aditya Jain','Oak & Pine','CRM','15:00','Phone',0,'Follow-up',0],
 ['Sara Khan','Bloom Works','Website','17:30','Google Meet',0,'Confirmed',1],
 ['Vivaan Roy','Orbit Labs','Custom Software','10:30','Google Meet',1,'Confirmed',1],
 ['Isha Kapoor','Forma Interiors','Website','13:00','Phone',1,'Follow-up',0],
 ['Anuj Patel','Aster Studio','Company Profile','16:15','Phone',1,'Follow-up',1],
 ['Ria Das','Canvas & Co','CRM','11:15','Phone',2,'Confirmed',0],
 ['Varun Kumar','Stonewave','Website','12:00','Phone',2,'Follow-up',1],
 ['Meera Rao','Salt Studio','Website','14:30','Google Meet',2,'Confirmed',0],
 ['Sahil Shah','Lightbox','Company Profile','10:15','Phone',3,'Follow-up',1],
 ['Noor Ali','Springwell','CRM','15:30','Phone',3,'Confirmed',0]]
 data.leads=[];data.appointments=[]
 for(const [i,[name,company,service,time,place,offset,status,owner]] of samples.entries()){
  const host=data.team[owner].id,id=i?'preview-'+i:sampleLead.id
  const phone='00000000'+String(i).padStart(2,'0')
  data.team[owner].assignedLeadIds.push(id)
  const followed=status==='Follow-up'
  data.leads.push({...sampleLead,id,phone,name,company,service,services:{[service]:'interested'},pinned:i===0,stage:i?'New':sampleLead.stage,follow:followed?date(offset):'',followTime:followed?time:'',copiedAt:i%3===1?new Date().toISOString():'',temp:i%2?'Warm':'Hot'})
  data.appointments.push({id:'slot'+i,leadId:id,client:name,phone,title:service,place,status,date:date(offset),time,duration:place==='Phone'?15:30,host,attendees:i%4===1?[data.team[0].id]:[]})
 }
 const more=['Avni Kapoor','Karan Joshi','Ishita Nair','Ravi Verma','Sonali Shah','Mira Bose','Nitin Sen','Navya Pal','Dev Malik','Nisha Gupta','Zoya Mir','Prem Das','Kavita Rao','Rakesh Singh','Tanya Patel','Abhay Roy','Arjun Sharma','Anika Jha','Aditi Sinha','Aryan Das','Reva Jain']
 const roles=[['Basic Admin','subadmin'],['Designer','team'],['Sales Executive','sales'],['Developer','team'],['Manager','teamlead']]
 more.forEach((name,i)=>{const [role,accessRole]=roles[i%roles.length];data.team.push({id:'team-'+i,name,active:true,role,accessRole,assignedLeadIds:[],sample:true})})
 data.hosts.push(...data.team)
 const sample=(kind,number,clientName,name,rate,paid,day,deadline,from)=>({
  id:'sample-'+number,kind,number,title:{invoice:'Invoice',quotation:'Quotation',proforma:'Proforma Invoice'}[kind],
  clientName,date:date(day),dueDate:deadline==null?'':date(deadline),status:paid?(paid===rate?'paid':'partial'):'sent',
  paid,gstRate:0,items:[{id:'sample-item',name,rate,qty:1,amount:rate}],convertedFrom:from?'sample-'+from:undefined,
  seller:{name:'Visitinglink'},termRows:[],createdAt:date(day)+'T08:30:00Z'
 })
 if(!data.documents.length)data.documents=[
  sample('invoice','INV0029','Jitesh Verma','Company profile',14500,0,0,0),
  sample('invoice','INV0028','Kavya Singh','Website',15600,7800,0,2,'Q0014'),
  sample('invoice','INV0027','Aditya Jain','Brand identity',22000,22000,0,0),
  sample('invoice','INV0026','Sara Khan','Website',35000,17500,0,4),
  sample('invoice','INV0025','Isha Kapoor','Brand identity',9000,0,-1,-1),
  sample('invoice','INV0024','Noor Ali','Custom software',52000,52000,-1,0),
  sample('quotation','Q0015','Vidya Sagar','Website',15600,0,0),
  sample('quotation','Q0014','Kavya Singh','Website',15600,0,0),
  sample('quotation','Q0013','Aarav Sen','Visual identity',18000,0,-1),
  sample('proforma','PI0004','Sahil Shah','Company profile',15000,0,0),
  sample('proforma','PI0003','Mira Bose','Website',35000,0,-1)]
 saveDemo()
}
