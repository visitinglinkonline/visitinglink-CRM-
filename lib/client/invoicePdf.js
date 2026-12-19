const loaders=new Map();
function library(name){
  if(!loaders.has(name)) loaders.set(name,new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.onload=resolve;
    script.onerror=()=>{loaders.delete(name);reject(Error('PDF component unavailable'))};
    script.src='/vendor/'+name+'.js';
    document.head.appendChild(script);
  }));
  return loaders.get(name);
}
export async function downloadInvoice(html,number,margins){
  const frame=document.createElement('iframe');
  try{
    if(!window.html2canvas)await library('html2canvas');
    if(!window.jspdf)await library('jspdf');
    const [top,right,bottom,left]=margins.split(' ').map(parseFloat);
    const width=210-right-left,available=297-top-bottom;
    frame.style.cssText='position:fixed;top:0;left:-4000px;height:1123px;border:0;width:'+width+'mm';
    frame.setAttribute('aria-hidden','true');
    frame.setAttribute('sandbox','allow-same-origin');
    document.body.appendChild(frame);
    const page=frame.contentDocument;
    page.open();
    page.write(html.replace(/<script[\s\S]*?<\/script>/gi,''));
    page.close();
    const foot=page.querySelector('.footer');
    const main=page.createElement('main');
    for(const node of [...page.body.children])if(node!==foot)main.appendChild(node);
    page.body.prepend(main);
    foot.style.cssText='position:static;bottom:auto;width:100%;';
    await page.fonts.ready;
    await Promise.all([...page.images].map(img=>img.decode().catch(()=>{})));
    const options={scale:2,backgroundColor:'#fff',useCORS:true,logging:false};
    const canvas=await window.html2canvas(main,options);
    const footer=await window.html2canvas(foot,options);
    const pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true});
    const scale=canvas.width/width,limit=Math.floor(available*scale);
    if(!canvas.width||!canvas.height||!Number.isFinite(limit)||limit<1)throw Error('Invalid PDF layout');
    const start=main.getBoundingClientRect().top;
    const blocks=[...main.querySelectorAll('tr,header,h2,p,li,.detail-block,.terms>div,.bank,.sign')].map(el=>{
      const r=el.getBoundingClientRect();return [Math.floor((r.top-start)*2),Math.ceil((r.bottom-start)*2)];
    });
    for(let y=0;y<canvas.height;){
      let end=Math.min(canvas.height,y+limit);
      if(end<canvas.height){
        const cuts=blocks.filter(([a,b])=>a>y+limit*.25&&a<end&&b>end&&b-a<limit);
        if(cuts.length)end=Math.min(...cuts.map(r=>r[0]));
      }
      const slice=document.createElement('canvas');slice.width=canvas.width;slice.height=end-y;
      slice.getContext('2d').drawImage(canvas,0,-y);
      if(y)pdf.addPage();
      pdf.addImage(slice.toDataURL('image/jpeg',.97),'JPEG',left,top,width,slice.height/scale);
      pdf.addImage(footer.toDataURL('image/png'),'PNG',left,297-bottom+1,width,Math.min(bottom-2,width*footer.height/footer.width));
      y=end;
    }
    pdf.save(String(number||'Invoice').replace(/[^a-zA-Z0-9_-]/g,'-')+'.pdf');
  }catch(err){window.alert('PDF download failed. Please retry in Chrome.')}
  finally{frame.remove()}
}
