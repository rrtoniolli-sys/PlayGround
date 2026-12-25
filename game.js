const boardCanvas = document.getElementById('board');
const ctx = boardCanvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nctx = nextCanvas.getContext('2d');
const COLS=10, ROWS=20, SIZE=30;
const COLORS={I:'#37dff5',J:'#526cff',L:'#ff9b38',O:'#ffde54',S:'#54df86',T:'#bc65e8',Z:'#ff5579'};
const SHAPES={I:[[1,1,1,1]],J:[[1,0,0],[1,1,1]],L:[[0,0,1],[1,1,1]],O:[[1,1],[1,1]],S:[[0,1,1],[1,1,0]],T:[[0,1,0],[1,1,1]],Z:[[1,1,0],[0,1,1]]};
let grid, piece, nextPiece, score, lines, level, dropCounter, lastTime, running=false, paused=false, gameOver=false;

function makePiece(type) { return {type, matrix:SHAPES[type].map(r=>[...r]), x:3, y:-1}; }
function randomPiece(){const keys=Object.keys(SHAPES);return makePiece(keys[Math.floor(Math.random()*keys.length)]);}
function reset(){grid=Array.from({length:ROWS},()=>Array(COLS).fill(null));piece=randomPiece();nextPiece=randomPiece();score=0;lines=0;level=1;dropCounter=0;lastTime=0;running=true;paused=false;gameOver=false;updateStats();drawNext();showOverlay(false);}

function collide(p,dx=0,dy=0,matrix=p.matrix){for(let y=0;y<matrix.length;y++)for(let x=0;x<matrix[y].length;x++)if(matrix[y][x]){const nx=p.x+x+dx, ny=p.y+y+dy;if(nx<0||nx>=COLS||ny>=ROWS)return true;if(ny>=0&&grid[ny][nx])return true;}return false;}
function merge(){piece.matrix.forEach((row,y)=>row.forEach((v,x)=>{if(v&&piece.y+y>=0)grid[piece.y+y][piece.x+x]=piece.type;}));}
function clearLines(){let count=0;outer:for(let y=ROWS-1;y>=0;y--){for(let x=0;x<COLS;x++)if(!grid[y][x])continue outer;grid.splice(y,1);grid.unshift(Array(COLS).fill(null));count++;y++;}if(count){lines+=count;score+=[0,100,300,500,800][count]*level;level=Math.floor(lines/10)+1;updateStats();}}
function spawn(){piece=nextPiece;piece.x=3;piece.y=-1;nextPiece=randomPiece();drawNext();if(collide(piece)){endGame();}}
function move(dx){if(!running||paused)return;if(!collide(piece,dx,0))piece.x+=dx;}
function softDrop(){if(!running||paused)return;if(!collide(piece,0,1)){piece.y++;score++;updateStats();}else lockPiece();dropCounter=0;}
function lockPiece(){merge();clearLines();spawn();}
function hardDrop(){if(!running||paused)return;let distance=0;while(!collide(piece,0,1)){piece.y++;distance++;}score+=distance*2;updateStats();lockPiece();dropCounter=0;}
function rotate(){if(!running||paused)return;const m=piece.matrix[0].map((_,i)=>piece.matrix.map(r=>r[i]).reverse());const old=piece.x;let kick=0;for(const k of [0,-1,1,-2,2]){piece.x=old+k;if(!collide(piece,0,0,m)){piece.matrix=m;return;}piece.x=old;}}

function updateStats(){document.getElementById('score').textContent=String(score).padStart(6,'0');document.getElementById('lines').textContent=lines;document.getElementById('level').textContent=level;}
function drawBlock(c,x,y,color,size=SIZE,alpha=1){c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(x*size+1,y*size+1,size-2,size-2);c.fillStyle='rgba(255,255,255,.28)';c.fillRect(x*size+3,y*size+3,size-6,3);c.fillStyle='rgba(0,0,0,.18)';c.fillRect(x*size+size-5,y*size+4,3,size-7);c.globalAlpha=1;}
function draw(){ctx.clearRect(0,0,288,576);ctx.fillStyle='#08091d';ctx.fillRect(0,0,288,576);ctx.strokeStyle='rgba(99,170,205,.08)';ctx.lineWidth=1;for(let x=0;x<=COLS;x++){ctx.beginPath();ctx.moveTo(x*SIZE+.5,0);ctx.lineTo(x*SIZE+.5,576);ctx.stroke()}for(let y=0;y<=ROWS;y++){ctx.beginPath();ctx.moveTo(0,y*SIZE+.5);ctx.lineTo(288,y*SIZE+.5);ctx.stroke()}grid.forEach((row,y)=>row.forEach((type,x)=>{if(type)drawBlock(ctx,x,y,COLORS[type],SIZE);}));if(piece){let ghost=piece.y;while(!collide({...piece,y:ghost},0,1))ghost++;piece.matrix.forEach((row,y)=>row.forEach((v,x)=>{if(v){if(piece.y+y>=0)drawBlock(ctx,piece.x+x,ghost+y,COLORS[piece.type],SIZE,.18);if(piece.y+y>=0)drawBlock(ctx,piece.x+x,piece.y+y,COLORS[piece.type]);}}));}}
function drawNext(){nctx.clearRect(0,0,120,120);nctx.fillStyle='rgba(10,8,31,.1)';nctx.fillRect(0,0,120,120);const m=nextPiece.matrix,w=m[0].length,h=m.length,block=24,ox=(120-w*block)/2,oy=(120-h*block)/2;nctx.save();nctx.translate(ox,oy);m.forEach((row,y)=>row.forEach((v,x)=>{if(v){nctx.fillStyle=COLORS[nextPiece.type];nctx.fillRect(x*block+1,y*block+1,block-2,block-2);nctx.fillStyle='rgba(255,255,255,.25)';nctx.fillRect(x*block+3,y*block+3,block-6,3);}}));nctx.restore();}
function showOverlay(show){document.getElementById('overlay').classList.toggle('hidden',!show);}
function endGame(){running=false;gameOver=true;document.getElementById('overlay-kicker').textContent='FINAL SCORE';document.getElementById('overlay-title').textContent=String(score).padStart(6,'0');document.getElementById('startBtn').textContent='PLAY AGAIN';showOverlay(true);}
function togglePause(){if(!running||gameOver)return;paused=!paused;document.getElementById('pauseBtn').textContent=paused?'▶':'Ⅱ';if(paused){document.getElementById('overlay-kicker').textContent='GAME';document.getElementById('overlay-title').textContent='PAUSED';document.getElementById('startBtn').textContent='RESUME';showOverlay(true);}else{showOverlay(false);lastTime=performance.now();}}

function update(time=0){const delta=time-lastTime;lastTime=time;if(running&&!paused){dropCounter+=delta;if(dropCounter>Math.max(100,850-(level-1)*65)){softDrop();dropCounter=0;}draw();}requestAnimationFrame(update);} 

document.getElementById('startBtn').addEventListener('click',()=>{if(paused){togglePause();return;}reset();lastTime=performance.now();});
document.getElementById('pauseBtn').addEventListener('click',togglePause);
document.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' ','Escape','KeyP'].includes(e.code))e.prevent.preventDefault?.();if(e.code==='ArrowLeft')move(-1);if(e.code==='ArrowRight')move(1);if(e.code==='ArrowDown')softDrop();if(e.code==='ArrowUp'||e.code==='KeyX')rotate();if(e.code==='Space')hardDrop();if(e.code==='Escape'||e.code==='KeyP')togglePause();});
document.querySelectorAll('[data-action]').forEach(btn=>{const action=btn.dataset.action;const run=()=>({left:()=>move(-1),right:()=>move(1),down:softDrop,rotate,drop:hardDrop}[action]());btn.addEventListener('pointerdown',e=>{e.preventDefault();run();});});
reset();running=false;paused=false;document.getElementById('overlay-kicker').textContent='READY?';document.getElementById('overlay-title').textContent='TETRIS';document.getElementById('startBtn').textContent='START GAME';showOverlay(true);draw();requestAnimationFrame(update);
