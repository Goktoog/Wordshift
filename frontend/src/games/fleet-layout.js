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
  const index=fleet.findIndex(ship=>ship.cells.includes(cell)), ship=fleet[index],turn=ship?.direction||0;
  const label='Satır '+(Math.floor(cell/5)+1)+', sütun '+(cell%5+1)+(ship?', '+ship.length+' hücrelik gemi':', boş');
  const icon=ship?'<span class="ship-part '+(turn%2?'vertical':'')+'" style="transform:rotate('+turn*90+'deg)">⛴</span>':'';
  const rotate=ship?.cells[0]===cell?'<button type="button" class="hull-rotate" data-hull-rotate="'+index+'" aria-label="'+ship.length+' hücrelik gemiyi 90 derece döndür" title="90° döndür">↻</button>':'';
  return '<div class="fleet-square"><button '+attribute+'="'+cell+'" aria-label="'+label+'" class="'+(ship?(index===selected?'ship selected-ship':'ship'):'')+'">'+icon+'</button>'+rotate+'</div>';
 });
 return '<div class="board fleet-board">'+cells.join('')+'</div>';
}
