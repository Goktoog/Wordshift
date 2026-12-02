export function shipCells(start, length, direction = 0) {
  if (!Number.isInteger(start) || start < 0 || start >= 25) return null;
  const angle = Number(direction), dx = [1,0,-1,0][angle], dy = [0,1,0,-1][angle];
  const endX = start % 5 + dx * (length - 1), endY = Math.floor(start / 5) + dy * (length - 1);
  if (endX < 0 || endX >= 5 || endY < 0 || endY >= 5) return null;
  return Array.from({length}, (_, i) => start + i * (dx + 5 * dy));
}
export function canPlace(fleet, selected, cells) {
  return !!cells && !fleet.some((ship, index) => index !== selected && ship.cells.some(cell => cells.includes(cell)));
}

// Bot filosu: her gemi için geçerli TÜM (başlangıç, yön) seçenekleri arasından eşit olasılıkla seçer.
// Gemi sırası da karışık; hiçbir kalıp veya bitişiklik tercihi yoktur.
export function randomLayout(lengths = [3, 2, 1], rng = Math.random) {
  const order = [...lengths].map(v => [rng(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const taken = [], ships = [];
  for (const length of order) {
    const options = [];
    for (let start = 0; start < 25; start++) for (const vertical of length === 1 ? [false] : [false, true]) {
      const group = shipCells(start, length, vertical);
      if (group && !group.some(i => taken.includes(i))) options.push(group);
    }
    const cells = options[Math.floor(rng() * options.length)];
    taken.push(...cells);
    ships.push({length,cells,direction:cells[1]-cells[0]===5?1:0});
  }
  return ships.sort((a,b)=>b.length-a.length);
}

export function randomFleet(lengths,rng) {
  return randomLayout(lengths,rng).flatMap(ship=>ship.cells);
}

export function rotateShip(fleet,index){
  const ship=fleet[index],direction=((ship.direction||0)+1)%4;
  if(ship.cells.length){
    const step=[1,5,-1,-5][direction];
    // Prefer the bow as pivot. Try other hull cells if it is against an edge.
    let rotated=null;
    for(const pivot of ship.cells){
      for(let offset=0;offset<ship.length;offset++){
        const cells=shipCells(pivot-offset*step,ship.length,direction);
        if(cells?.includes(pivot)&&canPlace(fleet,index,cells)){rotated=cells;break}
      }
      if(rotated)break;
    }
    if(!rotated)return false;
    ship.cells=rotated;
  }
  ship.direction=direction;
  return true;
}

export function placementBoard(fleet,selected,attribute){
 const cells=Array.from({length:25},(_,cell)=>{
  const index=fleet.findIndex(ship=>ship.cells.includes(cell)), ship=fleet[index];
  const label='Satır '+(Math.floor(cell/5)+1)+', sütun '+(cell%5+1)+(ship?', '+ship.length+' hücrelik gemi':', boş');
  const icon=hullAt(fleet,cell);
  const rotate=ship?.cells[0]===cell?'<button type="button" class="hull-rotate" data-hull-rotate="'+index+'" aria-label="'+ship.length+' hücrelik gemiyi 90 derece döndür" title="90° döndür">↻</button>':'';
  return '<div class="fleet-square"><button '+attribute+'="'+cell+'" '+(ship?'data-hull-ship="'+index+'" ':'')+'aria-label="'+label+'" class="'+(ship?(index===selected?'ship selected-ship':'ship'):'')+'">'+icon+'</button>'+rotate+'</div>';
 });
 return '<div class="board fleet-board">'+cells.join('')+'</div>';
}

export function fleetTray(fleet,selected,attr){
 return '<div class="fleet-tools">'+fleet.map((s,i)=>'<button type="button" class="ship-choice" '+attr+'="'+i+'" data-drag-ship="'+i+'" aria-pressed="'+(selected===i)+'" aria-label="'+s.length+' yelkenli gemi'+(s.cells.length?', tepsiye geri al':', yerleştirmek için seç')+'"><img draggable="false" src="./assets/fleet/ship-'+s.length+'.png" alt="">'+(s.cells.length?'<b aria-hidden="true">✓</b>':'')+'</button>').join('')+'</div>';
}
export function hullAt(fleet,cell){
 const ship=fleet.find(s=>s.cells.length && Math.min(...s.cells)===cell);
 if(!ship)return '';
 const n=ship.length,dir=ship.direction||0,span='calc('+n*100+'% + '+(n-1)*5+'px)',mid='calc('+50*n+'% + '+(n-1)*2.5+'px)';
 return '<img class="fleet-hull'+(n===1?' single-hull':'')+'" draggable="false" alt="" src="./assets/fleet/ship-'+n+'.png" style="width:'+span+';left:'+(dir%2?'50%':mid)+';top:'+(dir%2?mid:'50%')+';transform:translate(-50%,-50%) rotate('+dir*90+'deg)">';
}
// Keep the grabbed hull square under the pointer, including after rotation.
export function bindShipDrag(host,fleet,attr,drop,selectTray){
 const tray=host.querySelector('.fleet-tools');
 let drag=null;
 function cancel(){
  drag?.ghost?.remove();
  drag=null;
 }
 function startCell(ship,grabbed,target){
  if(grabbed===null)return target;
  const origin=ship.cells[0];
  const x=target%5-(grabbed%5-origin%5);
  const y=Math.floor(target/5)-Math.floor(grabbed/5)+Math.floor(origin/5);
  return x>=0&&x<5&&y>=0&&y<5?y*5+x:-1;
 }
 host.querySelectorAll('[data-drag-ship],[data-hull-ship]').forEach(button=>{
  const fromTray=button.hasAttribute('data-drag-ship');
  const index=Number(fromTray?button.dataset.dragShip:button.dataset.hullShip);
  let suppressClick=false;
  if(fromTray)button.onclick=()=>selectTray(index);
  // Capture the synthetic click that can follow a drag, including an invalid drop.
  button.addEventListener('click',event=>{
   if(suppressClick&&event.detail!==0){event.stopImmediatePropagation();event.preventDefault()}
   suppressClick=false;
  },true);
  button.onpointerdown=e=>{
   if(e.button!==0||drag||e.isPrimary===false)return;
   suppressClick=false;
   drag={id:e.pointerId,button,x:e.clientX,y:e.clientY,grabbed:fromTray?null:Number(button.getAttribute(attr))};
   button.setPointerCapture?.(e.pointerId);
  };
  button.onpointermove=e=>{
   if(drag?.button!==button||drag.id!==e.pointerId)return;
   if(!drag.ghost){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=6)return;
    const ship=fleet[index],ghost=document.createElement('img');
    ghost.className='ship-ghost';ghost.alt='';ghost.src='./assets/fleet/ship-'+ship.length+'.png';
    ghost.style.transform='translate(-50%,-50%) rotate('+ship.direction*90+'deg)';
    drag.offsetX=0;drag.offsetY=0;
    if(!fromTray){
     const hull=host.querySelector('[data-hull-ship="'+index+'"] .fleet-hull');
     const rect=hull.getBoundingClientRect();
     ghost.style.width=hull.clientWidth+'px';ghost.style.height=hull.clientHeight+'px';
     ghost.style.objectFit=ship.length===1?'contain':'fill';
     drag.offsetX=rect.left+rect.width/2-drag.x;
     drag.offsetY=rect.top+rect.height/2-drag.y;
    }
    document.body.append(ghost);drag.ghost=ghost;suppressClick=true;
   }
   drag.ghost.style.left=(e.clientX+drag.offsetX)+'px';drag.ghost.style.top=(e.clientY+drag.offsetY)+'px';
  };
  button.onpointerup=e=>{
   if(drag?.button!==button||drag.id!==e.pointerId)return;
   const {ghost,grabbed}=drag;cancel();if(!ghost)return;
   const target=document.elementFromPoint(e.clientX,e.clientY);
   if(!target||!host.contains(target))return;
   if(!fromTray&&tray.contains(target)){selectTray(index);return}
   const cell=target.closest('['+attr+']')||target.closest('.fleet-square')?.querySelector('['+attr+']');
   if(cell)drop(index,startCell(fleet[index],grabbed,Number(cell.getAttribute(attr))));
  };
  button.onlostpointercapture=button.onpointercancel=e=>{
   if(drag?.button===button&&drag.id===e.pointerId)cancel();
  };
 });
}

export function returnShip(fleet,index){
 fleet[index].cells=[];
 fleet[index].direction=0;
}

export function shipsFromCells(cells){
 let start=0;
 return [3,2,1].map(length=>{
  const group=cells.slice(start,start+length);start+=length;
  return {length,cells:group,direction:Math.max(0,[1,5,-1,-5].indexOf(group[1]-group[0]))};
 });
}
