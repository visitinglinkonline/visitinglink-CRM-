import {documentTotals} from '../client/business.js';
const invoice=kind=>['invoice','sales_invoice'].includes(kind);
const norm=v=>String(v||'').trim().toLowerCase();
const phone=v=>String(v||'').replace(/\D/g,'').slice(-10);
export function validateBill(state,doc,user,web=false,payment){
  const old=state.documents.find(d=>d.id===doc.id);
  if(old&&(old.kind!==doc.kind||old.convertedFrom!==doc.convertedFrom))return 'The document type and original quotation are fixed.';
  if(!old&&doc.convertedFrom){
    const source=state.documents.find(d=>d.id===doc.convertedFrom);
    if(!invoice(doc.kind)||!source||!['quotation','estimate','proforma'].includes(source.kind)||source.status==='cancelled'||
      (user.role==='sales'&&source.creatorId!==user.memberId))return 'Choose an available quotation or proforma invoice.';
    if(state.documents.some(d=>d.convertedFrom===source.id&&invoice(d.kind)&&d.status!=='cancelled'))return 'An invoice already exists for this document. Open it from Bills.';
  }
  if(payment!==undefined){
    if(!old||!payment||!invoice(old.kind)||old.status==='cancelled'||old.items?.some(i=>i.id==='work-plan'))return 'Open the current invoice to record a payment.';
    const paid=Math.round(Number(old.paid||0)*100),total=Math.round(documentTotals(old).grand*100);
    if((old.updatedAt||'')!==payment.version||paid!==payment.expectedPaid||total!==payment.expectedTotal)return 'The balance changed. Refresh the invoice.';
    if(!Number.isSafeInteger(payment.add)||payment.add<=0||paid+payment.add>total)return 'Check the amount received.';
    for(const key of Object.keys(doc))delete doc[key];
    Object.assign(doc,structuredClone(old),{paid:(paid+payment.add)/100});
  }else if(old&&invoice(old.kind)){
    if(old.items?.some(i=>i.id==='work-plan')&&Number(doc.paid||0)!==Number(old.paid||0))return 'Use project payment verification.';
    if(Number(doc.paid||0)<Number(old.paid||0))return 'A payment is already recorded. Refresh this invoice.';
  }
  if(!norm(doc.number)||state.documents.some(d=>d.id!==doc.id&&d.kind===doc.kind&&norm(d.number)===norm(doc.number)))return 'Choose a unique document number.';
  doc.createdBy=old?.createdBy||user.name;
  doc.createdAt=old?.createdAt||new Date().toISOString();
  doc.updatedBy=user.name;
  if(old&&invoice(old.kind)){
    if(doc.kind!==old.kind||doc.number!==old.number||doc.status==='cancelled'&&old.status!=='cancelled')return 'Issued invoice identity cannot be changed or cancelled.';
  }
  if(!invoice(doc.kind)){delete doc.salesId;return ''}
  {
    const total=documentTotals(doc).grand;
    const paid=Number(doc.paid||0);
    if(!Number.isFinite(total)||total<=0||!Number.isFinite(paid)||paid<0||Math.round(paid*100)>Math.round(total*100))return 'Check the invoice total and amount received.';
    doc.paid=paid;
    doc.status=paid>0?(Math.round(paid*100)===Math.round(total*100)?'paid':'partial'):(doc.status==='sent'?'sent':'draft');
    return '';
  }
}
