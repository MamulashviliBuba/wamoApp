// Original, offline mini-game sketches.
let pauseGame=()=>{},moveGame=()=>{}
function previewGame(){
 const canvas=$('canvas'),ctx=canvas.getContext('2d')
 const snake=page.endsWith('snake')
 function circle(x,y,r,color){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
 }
 for(let i=0;i<256;i++)circle(i%16*20+10,(i>>4)*20+10,1.4,'#473442')
 if(snake)for(const [x,y] of [[5,9],[6,9],[7,9],[7,8],[7,7],[8,7]])circle(x*20+10,y*20+10,8,'#be426b')
 circle(190,150,snake?10:15,'#ff90ae')
 circle(250,150,9,'#ffc35c')
 $('main button[onclick^="pauseGame"]').disabled=true
}
function startGame(){
 if(stopGame)stopGame()
 const pause=$('main button[onclick^="pauseGame"]')
 pause.disabled=false;pause.innerHTML=icon('pause');icons()
 $('main button.cta').textContent=tr('თავიდან','Restart','Заново')
 const canvas=$('canvas'),ctx=canvas.getContext('2d'),snake=page.endsWith('snake')
 let trail=[[7,8],[6,8],[5,8]],dir=3,target=[12,8],points=0,interval
 function dot([x,y],r,color){ctx.beginPath();ctx.arc(x*20+10,y*20+10,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
 function draw(){
 ctx.clearRect(0,0,320,320)
 for(let i=0;i<256;i++)dot([i%16,i>>4],1,'#423b45')
 dot(target,8,'#ffc35c');trail.forEach((p,i)=>dot(p,i?7:9,i?'#bc446e':'#ff90ae'))
 $('#score').textContent='★ '+points
 }
 let paused=false
 pauseGame=el=>{paused=!paused;el.innerHTML=icon(paused?'play':'pause');icons()}
 function tick(){
 if(paused)return
 let [x,y]=trail[0],n=[x+[-1,0,0,1][dir],y+[0,-1,1,0][dir]]
 if(n.some(a=>a<0||a>15)||snake&&trail.some(p=>String(n)===String(p))){
 if(snake){stopGame();$('#score').textContent+=tr(' · თამაში დასრულდა',' · Game over',' · Игра окончена')}return
 }
 trail.unshift(n)
 if(String(n)===String(target)){
 points++;db.scores[page]=Math.max(points,db.scores[page]||0);save()
 if(trail.length===256){draw();stopGame();return}
 do{target=[Math.floor(Math.random()*16),Math.floor(Math.random()*16)]}while(trail.some(p=>String(p)===String(target)))
 }else trail.pop()
 if(!snake)trail.length=1
 draw()
 }
 moveGame=i=>{if(paused)return;if(!snake||i!==3-dir)dir=i;if(!snake)tick()}
 const keydown=e=>{let i=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].indexOf(e.key);if(i>=0){e.preventDefault();moveGame(i)}}
 window.addEventListener('keydown',keydown)
 let x,y
 canvas.onpointerdown=e=>{x=e.clientX;y=e.clientY;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointerup=e=>{let dx=e.clientX-x,dy=e.clientY-y;moveGame(Math.abs(dx)>Math.abs(dy)?dx<0?0:3:dy<0?1:2)}
 stopGame=()=>{pause.disabled=true;pauseGame=()=>{};clearInterval(interval);window.removeEventListener('keydown',keydown);moveGame=()=>{};stopGame=null}
 if(snake)interval=setInterval(tick,[215,145,107][+$('[name=speed]').value]);else trail.length=1
 draw()
}