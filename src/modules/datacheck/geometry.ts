// PDF.js objects are owned by the reader frame. Only plain text geometry
// and line coordinates cross the compartment boundary. No PDF text is code.
export const readPage = String.raw`
return (async function (number) {
 const page=await window.PDFViewerApplication.pdfDocument.getPage(number);
 const view=page.getViewport({scale:1});
 const {width:w,height:h}=view;
 const items=(await page.getTextContent()).items;
 const words=[],lines=[];
 const transform=(x,y)=>view.convertToViewportPoint(x,y);
 const add=(text,rect,bold)=>{
   const [x,y,u,v]=rect, [l,t]=transform(x,y),[r,b]=transform(u,v);
   if(text.trim()&&[l,t,r,b].every(Number.isFinite))
     words.push([text.trim(),Math.min(l,r),Math.min(t,b),Math.max(l,r),Math.max(t,b),bold?1:0]);
 };
 for (const item of items){
   if(!item.str?.trim())continue;
   const cs=item.chars;
   if(cs?.length&&cs.every(c=>c.rect)){
     let text="",bounds,bold=false;
     const before=words.length;
     const flush=()=>{if(text)add(text,bounds,bold);text="";bold=false;};
     for(const c of cs){
       const s=c.u||c.c||"";
       if(!s.trim()){flush();continue;}
       const [x,y,u,v]=c.rect;
       bounds=text?[Math.min(bounds[0],x),Math.min(bounds[1],y),Math.max(bounds[2],u),Math.max(bounds[3],v)]:[x,y,u,v];
       text+=s;bold=bold||/bold|heavy|black/i.test(c.fontName||"");
     }
     flush();
     if(words.length===before+1)words[before][0]=item.str.trim();
   }else{
     const [a,b,,,x,y]=item.transform, k=Math.hypot(a,b)||1, height=item.height||k;
     add(item.str,[x,y,x+item.width*a/k-height*b/k,y+item.width*b/k+height*a/k],false);
   }
 }
 let renderError=false;
 if(words.some(a=>/^(?:tab(?:le)?\.?(?:\s*[A-Z]?\d|\s+[IVX]|$)|表\s*\d*)/i.test(a[0]))&&w>0&&h>0){
   const scale=Math.min(1.7,1450/Math.max(w,h)),v=page.getViewport({scale});
   const canvas=document.createElement("canvas");
   canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);
   try{
     const ctx=canvas.getContext("2d",{willReadFrequently:true});
     // PDF.js may wait indefinitely for an animation frame in a hidden tab.
     // Cancel only our own offscreen render and retain the text geometry.
     const task=page.render({canvasContext:ctx,canvas,viewport:v,background:"#ffffff"});
     let timer;
     try{
       await Promise.race([task.promise,new Promise((_,reject)=>{
         timer=window.setTimeout(()=>reject(new Error("DataCheck render timeout")),12000);
       })]);
     }catch(error){task.cancel?.();throw error}
     finally{window.clearTimeout(timer)}
     const W=canvas.width,H=canvas.height,p=ctx.getImageData(0,0,W,H).data;
     const dark=(p[0]+p[1]+p[2])<384;
     for(let y=0;y<H;y++){
       let start=-1;
       for(let x=0;x<=W;x++){
         const i=4*(y*W+x);
         if(x<W&&(dark?p[i]+p[i+1]+p[i+2]>345:p[i]+p[i+1]+p[i+2]<625)&&p[i+3]>120){if(start<0)start=x;continue}
         if(start>=0&&(x-start)>W*.22){
           const last=lines[lines.length-1];
           if(!last||Math.abs(y/scale-last[2])>2||Math.abs(start/scale-last[0])>3)
             lines.push([start/scale,x/scale,y/scale]);
         }
         start=-1;
       }
     }
   }catch(e){renderError=String(e)}
   finally{canvas.width=canvas.height=0}
 }
 return JSON.stringify({w,h,words,lines,renderError});
})(arguments[0]);
`;
export interface Geometry {
  w: number;
  h: number;
  words: [string, number, number, number, number, number][];
  lines: [number, number, number][];
  renderError?: boolean | string;
}
export async function geometry(reader: any, n: number): Promise<Geometry> {
  const win = reader._iframeWindow?.wrappedJSObject ?? reader._iframeWindow;
  return JSON.parse(await win.Function(readPage)(n));
}
