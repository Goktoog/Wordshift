export const width=256, height=160;
export const palette=['#ffffff','#202334','#e34858','#f38337','#f4c541','#499956','#24a9af','#3873cc','#8151af','#ae7150','#f09eba','#8791a1'];
const maxSize=16;
const tools=[
 ['pen','Fırça','<path d="m11 14 8-10c2-2 4 0 2 2l-9 10M11 14c-4-2-5 1-5 3 0 2-2 3-3 3 5 2 11 0 9-4z"/>'],
 ['eraser','Silgi','<path d="m3 14 10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-9 9H9l-6-5a2 2 0 0 1 0-2zM8 9l9 8M11 21h10"/>'],
 ['fill','Doldur','<path d="m3 12 9-9 9 9-9 9zM4 12h16M7 2l6 7"/><path d="M21 15c-3 4-3 6-1 6 3 0 3-2 1-6z" fill="currentColor"/>'],
 ['line','Çizgi','<path d="m4 20 16-16"/>'],
 ['rect','Dikdörtgen','<rect x="3" y="5" width="18" height="14" rx="1"/>'],
 ['ellipse','Elips','<ellipse cx="12" cy="12" rx="10" ry="7"/>'],
 ['triangle','Üçgen','<path d="m12 3 10 18H2z"/>']
];
const icon=shape=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg>';
const names=['Beyaz','Siyah','Kırmızı','Turuncu','Sarı','Yeşil','Turkuaz','Mavi','Mor','Kahverengi','Pembe','Gri'];
export function paint(pixels,{tool,color,size,points}){
 if(!Array.isArray(points)||!points.length||points.length>512||!Number.isInteger(color)||!palette[color]||!Number.isInteger(size)||size<1||size>maxSize)return;
 if(!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isInteger)&&p[0]>=0&&p[0]<width&&p[1]>=0&&p[1]<height))return;
 const [x,y]=points[0], [endX,endY]=points.at(-1);
 const dot=(cx,cy)=>{
  const radius=size/2,range=Math.floor(radius),offset=size%2===0?.5:0;
  for(let j=-range;j<=range;j++)for(let i=-range;i<=range;i++){
   const px=cx+i,py=cy+j;
   if(px>=0&&px<width&&py>=0&&py<height&&(i+offset)**2+(j+offset)**2<=radius**2)pixels[py*width+px]=color;
  }
 };
 const line=(a,b,c,d)=>{
  const steps=Math.max(Math.abs(c-a),Math.abs(d-b),1);
  for(let i=0;i<=steps;i++)dot(Math.round(a+(c-a)*i/steps),Math.round(b+(d-b)*i/steps));
 };
 if(tool==='fill'){
  const seed=y*width+x,old=pixels[seed];if(old===color)return;
  const stack=[seed];pixels[seed]=color;
  const add=i=>{if(pixels[i]===old){pixels[i]=color;stack.push(i)}};
  while(stack.length){
   const i=stack.pop();if(i%width)add(i-1);if(i%width<width-1)add(i+1);
   if(i>=width)add(i-width);if(i<pixels.length-width)add(i+width);
  }
 }else if(tool==='pen'){
  dot(x,y);for(let i=1;i<points.length;i++)line(...points[i-1],...points[i]);
 }else if(tool==='line')line(x,y,endX,endY);
 else if(tool==='rect'){line(x,y,endX,y);line(endX,y,endX,endY);line(endX,endY,x,endY);line(x,endY,x,y)}
 else if(tool==='triangle'){const mid=Math.round((x+endX)/2);line(mid,y,endX,endY);line(endX,endY,x,endY);line(x,endY,mid,y)}
 else if(tool==='ellipse'){
  let last=[endX,Math.round((y+endY)/2)];
  for(let step=1;step<=180;step++){
   const a=step*Math.PI/90,p=[Math.round((x+endX+(endX-x)*Math.cos(a))/2),Math.round((y+endY+(endY-y)*Math.sin(a))/2)];
   line(...last,...p);last=p;
  }
 }
}
function controls(){
 const buttons=tools.map(([id,label,shape])=>`<button type="button" data-tool="${id}" title="${label}" aria-label="${label}" aria-pressed="${id==='pen'}">${icon(shape)}</button>`).join('');
 const inks=palette.map((c,i)=>`<button type="button" data-ink="${i}" style="--ink:${c}" title="${names[i]}" aria-label="${names[i]}" aria-pressed="${i===1}"></button>`).join('');
 return `<div class="sketch-tools" role="group" aria-label="Çizim araçları">${buttons}
   <button type="button" data-undo title="Geri al (Ctrl+Z / ⌘Z)" aria-label="Geri al" aria-keyshortcuts="Control+z Meta+z" disabled>${icon('<path d="m9 4-6 6 6 6M4 10h10a7 7 0 0 1 7 7v2"/>')}</button></div>
   <div class="sketch-options"><label>Kalınlık <span><output data-thickness>3</output> px</span>
   <input type="range" data-size min="1" max="${maxSize}" step="1" value="3"></label>
   <div><span data-color-name>Renk · Siyah</span><div class="ink-palette" role="group" aria-label="Renkler">${inks}</div></div></div>`;
}

function lineEnd([x,y],end,snap){
 const dx=end[0]-x,dy=end[1]-y;
 if(!snap){
  if(Math.abs(dy)<=Math.abs(dx)*.10)return [end[0],y];
  if(Math.abs(dx)<=Math.abs(dy)*.10)return [x,end[1]];
  return end;
 }
 const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4;
 const ux=Math.abs(Math.cos(angle))<1e-8?0:Math.cos(angle);
 const uy=Math.abs(Math.sin(angle))<1e-8?0:Math.sin(angle);
 const length=Math.min(Math.hypot(dx,dy),ux>0?(width-1-x)/ux:ux<0?-x/ux:Infinity,
  uy>0?(height-1-y)/uy:uy<0?-y/uy:Infinity);
 return [x+Math.round(length*ux),y+Math.round(length*uy)];
}

export function mountPad(host,editable,onStroke){
 const board=`<canvas width="${width}" height="${height}" class="sketch-pad" aria-label="Çizim tahtası"${editable?' tabindex="0"':''}></canvas>`;
 host.innerHTML=editable?'<div class="sketch-editor">'+controls()+board+'</div>':board;
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d');
 const rgb=palette.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
 const base=new Uint8Array(width*height),history=[];
 const size=host.querySelector('[data-size]'),undo=host.querySelector('[data-undo]');
 let tool='pen',color=1,pointer=null,draft=null,known=0,busy=false,allowed=editable;
 function draw(){
  if(!ctx)return;
  const pixels=draft?base.slice():base;if(draft)paint(pixels,draft);
  const image=ctx.createImageData(width,height);
  for(let i=0;i<pixels.length;i++){const c=rgb[pixels[i]],j=i*4;image.data[j]=c[0];image.data[j+1]=c[1];image.data[j+2]=c[2];image.data[j+3]=255}
  ctx.putImageData(image,0,0);
 }
 function syncUndo(){if(undo)undo.disabled=!allowed||busy||pointer!==null||!history.length}
 async function submit(op){
  busy=true;syncUndo();
  try{await onStroke(op,known)}finally{busy=false;draft=null;syncUndo();draw()}
 }
 const position=e=>{
  const r=canvas.getBoundingClientRect();
  const x=(e.clientX-r.left-canvas.clientLeft)*width/(canvas.clientWidth||r.width);
  const y=(e.clientY-r.top-canvas.clientTop)*height/(canvas.clientHeight||r.height);
  return [Math.max(0,Math.min(width-1,Math.floor(x))),Math.max(0,Math.min(height-1,Math.floor(y)))];
 };
 function move(e){
  if(e.pointerId!==pointer||!draft)return;
  const p=position(e),last=draft.points.at(-1);
  if(draft.tool==='pen'){
   if(last[0]===p[0]&&last[1]===p[1])return;
   if(draft.points.length>=512)draft.points=draft.points.filter((_,i)=>i%2===0);
   draft.points.push(p);
  }else if(draft.tool!=='fill')draft.points[1]=draft.tool==='line'?lineEnd(draft.points[0],p,e.shiftKey):p;
  draw();
 }
 if(editable){
  host.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{
   tool=b.dataset.tool;
   host.querySelectorAll('[data-tool]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
  });
  host.querySelectorAll('[data-ink]').forEach(b=>b.onclick=()=>{
   color=Number(b.dataset.ink);
   host.querySelector('[data-color-name]').textContent='Renk · '+names[color];
   host.querySelectorAll('[data-ink]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
  });
  size.oninput=()=>{host.querySelector('[data-thickness]').textContent=size.value};
  undo.onclick=()=>{
   if(undo.disabled)return;
   canvas.focus({preventScroll:true});
   return submit({tool:'undo'});
  };
  host.querySelector('.sketch-editor').onkeydown=e=>{
   if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='z'){
    e.preventDefault();if(!e.repeat)undo.click();
   }
  };
  canvas.onpointerdown=e=>{
   if(!allowed||busy||pointer!==null||e.button!==0)return;
   canvas.focus({preventScroll:true});pointer=e.pointerId;canvas.setPointerCapture?.(pointer);
   draft={tool:tool==='eraser'?'pen':tool,size:Number(size.value),color:tool==='eraser'?0:color,points:[position(e)]};
   syncUndo();draw();
  };
  canvas.onpointermove=move;
  canvas.onpointercancel=e=>{if(pointer===e.pointerId){pointer=null;draft=null;syncUndo();draw()}};
  canvas.onpointerup=e=>{
   if(e.pointerId!==pointer||!draft)return;
   move(e);pointer=null;return submit(draft);
  };
 }
 draw();
 return {
  setAllowed(value){
   allowed=editable&&value;
   if(!allowed&&pointer!==null){pointer=null;draft=null;draw()}
   syncUndo();
  },
  update(ops){
   if(ops.length===known)return;
   if(ops.length<known){base.fill(0);history.length=0;known=0}
   const delta=ops.slice(known);
   const rebuild=delta.some(op=>op.tool==='undo');
   for(const op of delta){
    if(op.tool==='undo')history.pop();
    else history.push(op);
   }
   if(rebuild)base.fill(0);
   for(const stroke of rebuild?history:delta)paint(base,stroke);
   known=ops.length;syncUndo();draw();
  },
  hasDrawing(){return history.length>0}
 };
}
