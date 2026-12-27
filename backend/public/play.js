const $=s=>document.querySelector(s),tr=s=>s,icons=()=>{},icon=x=>x==='pause'?'Ⅱ':'▶'
let page,stopGame,db={scores:{}}
try{db.scores=JSON.parse(localStorage.getItem('wamoGameScores'))||{}}catch{}
function save(){try{localStorage.setItem('wamoGameScores',JSON.stringify(db.scores))}catch{}}
function show(){
 if(stopGame)stopGame()
 page=location.hash==='#marble'?'marble':'snake'
 $('h2').textContent=page==='snake'?'გველი':'ბურთი'
 $('.cta').textContent='დაწყება'
 $('#score').textContent='★ '+(db.scores[page]||0)
 $('canvas').width=320
 previewGame()
}
window.onhashchange=show
show()
async function install(){
 const state=$('#offline-state')
 try{
  await navigator.serviceWorker.register('/offline/sw.js')
  await navigator.serviceWorker.ready
  state.textContent='ოფლაინ რეჟიმი მზადაა. შეინახე ეს გვერდი სანიშნეებში.'
 }catch{state.textContent='ამ მოწყობილობაზე ოფლაინ რეჟიმი მიუწვდომელია.'}
}
install()
