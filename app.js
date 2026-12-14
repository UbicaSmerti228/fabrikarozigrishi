'use strict';
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const icons={
 undo:'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v3',redo:'m15 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v3',
 file:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 0v6h6M8 12h8M8 16h6',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 upload:'M12 15V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
 cloud:'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13.5 1 4.5 4.5 0 0 1 .5 9M9 15l2 2 4-5',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',expand:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
 gift:'M3 8h18v4H3zm2 4v9h14v-9M12 8v13M12 8C1 8 5-5 12 8c11 0 7-13 0 0Z',
 type:'M4 7V4h16v3m-8-3v16m-4 0h8',palette:'M12 3a9 9 0 1 0 0 18c5 0-1-6 4-6h2c5 0 4-12-6-12ZM7.5 12v.2M10 8v.2M14 8v.2M17 11v.2',
 grip:'M9 6v.1M15 6v.1M9 12v.1M15 12v.1M9 18v.1M15 18v.1',
 chevron:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',x:'M6 6l12 12M6 18 18 6',
 calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18',
 paste:'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6m-6 4h4',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6',
 check:'m4 12 5 5L20 6',copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 hand:'M9 13V5a1.5 1.5 0 1 1 3 0v6-3a1.5 1.5 0 1 1 3 0v4-2a1.5 1.5 0 1 1 3 0v3-1a1.5 1.5 0 1 1 3 0v3a7 7 0 0 1-7 7c-4 0-6-3-10-8-1-2 1-3 3-2l2 2',
 cursor:'M4 4 20 10 13.5 13.5 10 20ZM14 14l6 6',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path stroke-width="'+(k==='grip'?3.4:1.85)+'" d="'+icons[k]+'"/></svg>';
$$('[data-icon]').forEach(n=>n.insertAdjacentHTML('afterbegin',icon(n.dataset.icon)));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let s=initial(),undo=[],redo=[],tab='prizes',zoom=1,timeout,revision=0,ready,group='',last=0;
const storage='fabrika.v1',panel=$('#panel'),dialog=$('#modal'),cache=new Map();
try{let stored=JSON.parse(localStorage.getItem(storage));if(stored?.products?.length===3)s=stored}catch{}
// Adopt the new scene only for uncustomised legacy colours.
function selectScene(scene){
 if(scene===s.scene)return;
 const palettes=s.palettes??={};
 palettes[s.scene]={ink:s.ink,accent:s.accent};
 const {ink,accent}=initial();
 Object.assign(s,{scene},palettes[scene]??(scene==='wood'?{ink,accent}:{ink:'#25100a',accent:'#bf4306'}))
}
if(!s.scene){
 s.scene='paper';
 if(!s.theme&&s.ink==='#25100a'&&s.accent==='#bf4306')selectScene('wood')
}
const surface=()=>load(s.scene==='wood'?'walnut.png':'paper.png');
function load(url){
 if(!cache.has(url))cache.set(url,new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{cache.delete(url);reject(Error(url))};im.src=url}));
 return cache.get(url)
}
// Store just the strokes, in the same 540 × 720 coordinate system as the masks.
function maskStroke(c,stroke){
 const [width,x,y,...xy]=stroke;
 c.save();c.lineWidth=Math.abs(width);c.lineJoin=c.lineCap='round';
 c.globalCompositeOperation=width<0?'destination-out':'source-over';
 c.beginPath();c.moveTo(x,y);c.lineTo(x+.01,y);
 for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
 c.stroke();c.restore()
}
function adjustedMask(mask,strokes){
 if(!strokes?.length)return mask;
 const layer=document.createElement('canvas');layer.width=540;layer.height=720;
 const c=layer.getContext('2d');c.drawImage(mask,0,0);
 for(const stroke of strokes)maskStroke(c,stroke);
 return layer
}

const dishes=new Map();
const maskUrl=p=>'masks/'+p.id+'.png?v=6';
async function dish(p){
 if(usePhoto(p)||!autoFit[p.id])return load(photo(p));
 const strokes=p.strokes?.length?JSON.stringify(p.strokes):'';
 const key=p.id+':'+strokes;
 if(!dishes.has(key)){
  if(dishes.size>=7)dishes.delete(dishes.keys().next().value);
  dishes.set(key,Promise.all([load(photo(p)),load(maskUrl(p))]).then(([image,mask])=>{
   const matte=strokes?adjustedMask(mask,JSON.parse(strokes)):mask;
   return makeDish(image,matte,document.createElement('canvas'))
  }).catch(err=>{dishes.delete(key);throw err}))
 }
 return dishes.get(key)
}
const core=Promise.all([load('board.png'),load('brand.png').then(im=>brandLayer(im,document.createElement('canvas'))),document.fonts.load('700 100px Poster','РОЗЫГРЫШ')]);
function paint(){
 const r=++revision;$('#download').disabled=true;
 ready=Promise.all([surface(),core,...s.products.map(dish)]).then(([paper,[board,logo],...images])=>{
  if(r!==revision)return;
  const zones=render($('#canvas'),s,paper,logo,images,board);
  $('#targets').innerHTML=zones.map(({key,x,y,w,h,kind})=>'<button class="zone '+kind+'" data-key="'+key+'" title="'+(keys[key]||({logo:'Размер логотипа',date:'Дата итогов'})[key]||(kind==='pic'?'Выбрать приз ':'Название приза ')+(+key.slice(-1)+1))+'" style="left:'+x/12.54+'%;top:'+y/12.54+'%;width:'+w/12.54+'%;height:'+h/12.54+'%"></button>').join('');
  $('#download').disabled=false
 }).catch(()=>show('Не удалось загрузить макет. Обновите страницу.'))
}
function show(msg){$('#toast').textContent=msg;$('#toast').className='on';clearTimeout(timeout);timeout=setTimeout(()=>$('#toast').className='',3000)}
function update(redraw=true){
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length;
 try{localStorage.setItem(storage,JSON.stringify(s));$('#saved').innerHTML=icon('check')+'Сохранено'}catch{$('#saved').textContent='Не сохранено'}
 paint();if(redraw)side()
}
function change(fn,g='',redraw=true){
 if(!g||group!==g||Date.now()-last>900){undo.push(JSON.stringify(s));if(undo.length>35)undo.shift()}
 group=g;last=Date.now();redo=[];fn();update(redraw)
}
function historyStep(a,b){if(!a.length)return;group='';b.push(JSON.stringify(s));s=JSON.parse(a.pop());update()}
$('#undo').onclick=()=>historyStep(undo,redo);$('#redo').onclick=()=>historyStep(redo,undo);
document.addEventListener('keydown',e=>{
 if(dialog.open)return;
 if(e.key==='Escape'&&document.body.classList.contains('large'))$('#full').click();
 if(e.target.matches('input,textarea'))return;
 if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();$(e.shiftKey||e.code==='KeyY'?'#redo':'#undo').click()}
});
function fit(){
 let el=$('#space'),css=getComputedStyle(el),b=Math.min(el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight),el.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom));
 $('#art').style.width=Math.max(50,Math.round(b*zoom))+'px';$('#scale').textContent=Math.round(zoom*100)+'%';$('#minus').disabled=zoom<=.5;$('#plus').disabled=zoom>=2.5;
 el.scrollLeft=(el.scrollWidth-el.clientWidth)/2;el.scrollTop=(el.scrollHeight-el.clientHeight)/2
}
new ResizeObserver(fit).observe($('#studio'));
$('#minus').onclick=()=>{zoom-=.25;fit()};$('#plus').onclick=()=>{zoom+=.25;fit()};$('#scale').onclick=()=>{zoom=1;fit()};
$('#full').onclick=()=>{const on=document.body.classList.toggle('large');$('#full').innerHTML=icon(on?'x':'expand');$('#full').title=on?'Закрыть просмотр':'Посмотреть целиком';zoom=1;fit()};
$('#download').onclick=async()=>{
 await ready;$('#canvas').toBlob(blob=>{if(!blob)return show('Ошибка экспорта');const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='fabrika-sushi-'+s.date+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);show('Афиша готова • PNG, 1600 × 1600')},'image/png')
};
function modal(title,content){
 dialog.innerHTML='<div class="row top"><h2>'+esc(title)+'</h2><button class="icon close" aria-label="Закрыть">'+icon('x')+'</button></div>'+content;
 $('.close').onclick=()=>dialog.close();
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
dialog.onclick=e=>{if(e.target===dialog){let b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}};
const thumb=p=>'<img class="thumb" loading="lazy" src="'+esc(photo(p))+'" alt="">';
function field(key){let many=['like','join','share'].includes(key);return '<label>'+keys[key]+(many?'<textarea rows="2" data-text="'+key+'" maxlength="55">'+esc(s.text[key])+'</textarea>':'<input data-text="'+key+'" maxlength="'+(key==='headline'?26:42)+'" value="'+esc(s.text[key])+'">')+'</label>'}
function switchTab(name){tab=name;side();panel.scrollTop=0}
$$('[data-tab]').forEach(el=>el.onclick=()=>switchTab(el.dataset.tab));
function range(label,k,val,min,max){return '<label for="'+k+'">'+label+'</label><div class="adjust"><input type="range" id="'+k+'" min="'+min+'" max="'+max+'" value="'+val+'"><output>'+val+'%</output></div>'}
function side(){
 $$('[data-tab]').forEach(el=>{el.classList.toggle('active',el.dataset.tab===tab);el.setAttribute('aria-pressed',el.dataset.tab===tab)});
 if(tab==='prizes'){
  panel.innerHTML='<div class="row"><h2>Призы розыгрыша</h2><button id="list" class="link">'+icon('paste')+'Вставить список</button></div><div class="cards">'+s.products.map((p,i)=>'<div class="card" data-index="'+i+'"><button class="handle" aria-label="Переместить приз '+(i+1)+'" title="Перетащите или нажмите, чтобы изменить порядок">'+icon('grip')+'</button><button class="pick">'+thumb(p)+'<span class="itemtext"><small>'+(i+1)+' место</small><b>'+esc(title(p))+'</b></span>'+icon('chevron')+'</button></div>').join('')+'</div><p class="hint">'+icon('hand')+'Перетащите призы, чтобы изменить порядок</p><hr><div class="row"><h3>Дата итогов</h3><button class="link" id="sunday">Ближайшее воскресенье</button></div><div class="date">'+icon('calendar')+formatDate(s.date,true)+icon('down')+'<input id="date" aria-label="Дата итогов" type="date" min="2000-01-01" max="2099-12-31" value="'+s.date+'"></div><div class="note">'+icon('cursor')+'<span>Нажмите на фото или текст на афише, чтобы изменить их.</span></div>';
  $('#list').onclick=bulk;$('#date').onchange=e=>{let v=e.target.value;if(v&&e.target.validity.valid)change(()=>s.date=v)};
  $('#sunday').onclick=()=>{change(()=>s.date=sunday());show('Итоги в воскресенье, '+formatDate(s.date))};
  $$('.card').forEach((el,i)=>{el.querySelector('.pick').onclick=()=>choose(i);drag(el.querySelector('.handle'),i)})
 }else if(tab==='text'){
  panel.innerHTML='<h2>Текст на афише</h2>'+Object.keys(keys).map((k,i)=>([3,5,8].includes(i)?'<hr>':'')+field(k)).join('')+'<hr><button class="button full" id="resetText">'+icon('reset')+'Вернуть исходный текст</button>';
  $$('[data-text]').forEach(el=>el.oninput=()=>{const k=el.dataset.text;change(()=>s.text[k]=el.value.split('\n').slice(0,2).join('\n'),k,false)});
  $('#resetText').onclick=()=>change(()=>s.text=initial().text)
 }else{
  panel.innerHTML='<h2>Дизайн афиши</h2><label>Оформление</label><div class="serving"><button data-scene="wood">Кино</button><button data-scene="paper">Классика</button></div><label>Подача блюд</label><div class="serving"><button data-style="board">На досках</button><button data-style="bare">На фоне</button></div>'+range('Интенсивность теней','shadowPower',s.shadow??100,0,150)+(s.scene==='paper'?'<hr><label>Цвет фона</label><div class="swatches">'+themes.map(([label,col],i)=>'<button aria-label="'+label+'" title="'+label+'" data-theme="'+i+'" style="background:'+col+'" class="'+(s.theme===i?'chosen':'')+'"></button>').join('')+'</div>':'')+'<hr><div class="row"><b>Основной текст</b><input type="color" class="color" aria-label="Основной текст" id="ink" value="'+s.ink+'"></div><div class="row"><b>Цвет подзаголовка</b><input type="color" class="color" aria-label="Цвет подзаголовка" id="accent" value="'+s.accent+'"></div><hr><h3>Логотип</h3>'+range('Размер','logoSize',s.logo,65,123)+'<hr><h3>Положение блюд</h3><div class="stack">'+s.products.map((p,i)=>'<button class="pick" data-crop="'+i+'">'+thumb(p)+'<span class="itemtext"><small>'+(i+1)+' место</small><b>'+esc(title(p))+'</b></span>'+icon('chevron')+'</button>').join('')+'</div><hr><button id="resetDesign" class="button full">'+icon('reset')+'Сбросить оформление</button>';
  $$('[data-scene]').forEach(el=>{el.setAttribute('aria-pressed',el.dataset.scene===s.scene);el.onclick=()=>change(()=>selectScene(el.dataset.scene))});
  $$('[data-style]').forEach(el=>{el.setAttribute('aria-pressed',el.dataset.style===(s.serving||'board'));el.onclick=()=>change(()=>s.serving=el.dataset.style)});
  $$('[data-theme]').forEach(el=>el.onclick=()=>change(()=>s.theme=+el.dataset.theme));
  for(let k of ['ink','accent'])$('#'+k).oninput=e=>change(()=>s[k]=e.target.value,k,false);
  $('#shadowPower').oninput=e=>{e.target.nextElementSibling.textContent=e.target.value+'%';change(()=>s.shadow=+e.target.value,'shadow',false)};
  $('#logoSize').oninput=e=>{e.target.nextElementSibling.textContent=e.target.value+'%';change(()=>s.logo=+e.target.value,'logo',false)};
  $$('[data-crop]').forEach(el=>el.onclick=()=>custom(+el.dataset.crop));
  $('#resetDesign').onclick=()=>change(()=>{delete s.palettes;for(let k of ['scene','theme','ink','accent','logo','serving','shadow'])s[k]=initial()[k]})
 }
}
function move(i,j){change(()=>s.products.splice(j,0,s.products.splice(i,1)[0]))}
function drag(el,i){
 let start,moved=false,j;
 el.onpointerdown=e=>{start=e.clientY;moved=false;j=i;el.setPointerCapture(e.pointerId)};
 el.onpointermove=e=>{if(start==null||Math.abs(e.clientY-start)<4&&!moved)return;moved=true;
 $$('.card').forEach((card,k)=>{let b=card.getBoundingClientRect();if(e.clientY>=b.top-6&&e.clientY<=b.bottom+6)j=k;card.classList.toggle('over',j===k)})};
 el.onpointerup=()=>{start=null;$$('.over').forEach(n=>n.classList.remove('over'));if(moved&&j!==i)move(i,j)};
 el.onpointercancel=()=>{start=null;side()};el.onclick=()=>{if(moved){moved=false;return}
 modal('Переместить приз','<div class="stack">'+[0,1,2].filter(j=>j!==i).map(j=>'<button class="button" data-to="'+j+'">На '+(j+1)+' место</button>').join('')+'</div>');$$('[data-to]').forEach(b=>b.onclick=()=>{move(i,+b.dataset.to);dialog.close()})}
}
$('#targets').onclick=e=>{
 let k=e.target.dataset.key;if(!k)return;let i=+k.slice(-1);
 if(k.startsWith('photo'))return choose(i);
 if(k.startsWith('name'))return custom(i);
 if(k==='logo'){switchTab('design');$('#logoSize').focus();return}
 if(k==='date'){modal('Дата итогов','<input type="date" id="dt" min="2000-01-01" max="2099-12-31" value="'+s.date+'"><div class="actions"><button id="apply" class="button primary">Применить</button></div>');$('#apply').onclick=()=>{if($('#dt').value&&$('#dt').validity.valid){change(()=>s.date=$('#dt').value);dialog.close()}};return}
 modal('Изменить текст',field(k)+'<div class="actions"><button class="button primary" id="apply">Применить</button></div>');
 let input=$('#modal [data-text]');input.select();$('#apply').onclick=()=>{change(()=>s.text[k]=input.value.split('\n').slice(0,2).join('\n'));dialog.close()};input.onkeydown=e=>{if(e.key==='Enter'&&input.tagName==='INPUT')$('#apply').click()}
};
