const categories={sety:'Сеты',pizza:'Пицца',klassicheskie_rolly:'Классические роллы',zharenye_rolly:'Жареные роллы',zapechennye_rolly:'Запечённые роллы',zakuski_fastfud:'Закуски',wok:'Вок',salaty:'Салаты',deserty:'Десерты'};
const clean=v=>v.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]/gi,'');
function matches(raw,cat=''){
 let q=raw.toLowerCase().trim().replace(/^[123][.)\-:]\s*/,'').replace(/^(первое|второе|третье|[123])\s*(место|приз)\s*[:.—-]?\s*/,'').replace(/^(первое|второе|третье)\s*[:.—-]?\s*/,'').replace(/^(пицца|сет|роллы?)\s+/,'');
 let size=q.match(/(\d{2})\s*(см|cm)?\s*$/i);if(size)q=q.slice(0,size.index);
 const needle=clean(q);
 return catalog.filter(r=>(!cat||r[2]===cat)&&(!size||r[3].includes(size[1]+' см'))&&clean(r[1]).includes(needle)).map(r=>({p:product(r[0],size?size[1]+' см':null),exact:clean(r[1])===needle})).sort((a,b)=>+b.exact-+a.exact)
}
function bulk(){
 modal('Вставить список','<p class="muted">Напишите три названия по порядку, каждое с новой строки. Для пиццы можно указать диаметр в сантиметрах.</p><label>Призы<textarea rows="4" id="bulk" placeholder="1. Тет-а-тет&#10;2. Радуга вкуса&#10;3. Мясная 30"></textarea></label><div id="found"></div><div class="actions"><button class="button primary" disabled id="apply">Подставить призы</button></div>');
 let input=$('#bulk'),chosen;input.focus();
 input.oninput=()=>{
  const lines=input.value.split(/[\n;,]+/).map(x=>x.trim()).filter(x=>x&&!/^розыгрыш\s*:?$/i.test(x));chosen=[];
  $('#found').innerHTML=lines.length>3?'<p class="alert">Оставьте ровно три блюда.</p>':lines.map((l,i)=>{
   const m=matches(l);
   if(m.length===1||m[0]?.exact&&!m[1]?.exact){
    const p=m[0].p;chosen.push(p);return '<div class="pick" style="display:flex;margin-top:8px">'+thumb(p)+'<b>'+(i+1)+'. '+esc(title(p))+'</b>'+icon('check')+'</div>'
   }
   return '<p class="alert">'+(i+1)+'. '+(m.length?'Уточните название. Подходит несколько блюд.':'Проверьте название и размер. Такого варианта нет в меню.')+'</p>'
  }).join('');$('#apply').disabled=chosen.length!==3
 };
 $('#apply').onclick=()=>{if(chosen.length===3){change(()=>s.products=chosen);dialog.close();show('Три приза добавлены')}}
}
function choose(i){
 let current=s.products[i],cat='';
 modal('Приз за '+(i+1)+' место','<div class="search">'+icon('search')+'<input id="query" type="search" placeholder="Поиск по меню" aria-label="Поиск по меню" autocomplete="off"></div><div class="chips">'+Object.entries({'':'Все',...categories}).map(([id,label])=>'<button data-cat="'+id+'">'+label+'</button>').join('')+'</div><div class="results"></div><div class="actions"><button class="button" id="edit">Изменить приз</button><button class="button" id="new">'+icon('upload')+'Своё фото</button></div>');
 const input=$('#query'),res=$('.results');
 function results(){
  $$('[data-cat]').forEach(n=>n.classList.toggle('on',n.dataset.cat===cat));
  let rows=matches(input.value,cat);
  res.innerHTML=rows.map(({p})=>'<button class="pick '+(p.id===current.id?'selected':'')+'" data-id="'+p.id+'">'+thumb(p)+'<span class="itemtext"><b>'+esc(p.name)+'</b><small>'+categories[byId(p.id)[2]]+(p.size?' · '+byId(p.id)[3].join(' / '):'')+'</small></span>'+icon(p.id===current.id?'check':'chevron')+'</button>').join('')||'<p class="muted" style="padding:14px">Блюдо не найдено. Проверьте название или загрузите своё фото.</p>';
  res.scrollTop=0;$$('[data-id]').forEach((el,j)=>el.onclick=()=>{
   const p=rows[j].p;if(p.size){custom(i,p);return}
   change(()=>s.products[i]=p);dialog.close()
  })
 }
 $('#edit').onclick=()=>custom(i);$('#new').onclick=()=>custom(i,null,true);input.oninput=results;input.onkeydown=e=>{if(e.key==='Enter')res.querySelector('button')?.click()};
 $$('[data-cat]').forEach(n=>n.onclick=()=>{cat=n.dataset.cat;results()});results();if(innerWidth>800)input.focus()
}
function addBrush(parent,p,refresh){
 const tool=document.createElement('details');
 tool.className='retouch';
 tool.innerHTML='<summary>Вернуть детали</summary><p class="muted">Фон затемнён. Проведите по пропавшей части блюда, чтобы вернуть её из исходного фото.</p><div class="serving"><button type="button" aria-pressed="true">Вернуть</button><button type="button" aria-pressed="false">Стереть</button></div><label>Размер кисти <input type="range" min="5" max="90" value="34"></label><canvas width="540" height="720" aria-label="Ретушь границ блюда"></canvas><div class="row"><button type="button" class="link">Отменить штрих</button><button type="button" class="link">Сбросить кисть</button></div>';
 parent.append(tool);
 const canvas=tool.querySelector('canvas'),ctx=canvas.getContext('2d');
 const [restore,erase,undoStroke,reset]=tool.querySelectorAll('button'),size=tool.querySelector('input');
 const food=document.createElement('canvas');food.width=540;food.height=720;
 const fc=food.getContext('2d');
 let source,mask,sign=1,active=null,stroke;
 function select(v){
  sign=v;restore.setAttribute('aria-pressed',v>0);erase.setAttribute('aria-pressed',v<0)
 }
 restore.onclick=()=>select(1);erase.onclick=()=>select(-1);
 function draw(){
  undoStroke.disabled=reset.disabled=!p.strokes?.length;
  if(!mask)return;
  fc.clearRect(0,0,540,720);fc.drawImage(source,0,0,540,720);
  fc.globalCompositeOperation='destination-in';fc.drawImage(adjustedMask(mask,p.strokes),0,0);fc.globalCompositeOperation='source-over';
  ctx.fillStyle='#141820';ctx.fillRect(0,0,540,720);ctx.globalAlpha=.35;
  ctx.drawImage(source,0,0,540,720);ctx.globalAlpha=1;ctx.drawImage(food,0,0);
  if(active!==null){
   ctx.lineWidth=2;ctx.strokeStyle='white';ctx.beginPath();
   ctx.arc(stroke.at(-2),stroke.at(-1),Math.abs(stroke[0])/2,0,Math.PI*2);ctx.stroke()
  }
 }
 undoStroke.onclick=()=>{p.strokes=(p.strokes||[]).slice(0,-1);draw();refresh()};
 reset.onclick=()=>{p.strokes=[];draw();refresh()};
 tool.ontoggle=async()=>{
  if(!tool.open||mask)return;
  try{[source,mask]=await Promise.all([load(photo(p)),load(maskUrl(p))]);draw()}
  catch{tool.open=false;show('Не удалось загрузить фото. Откройте кисть ещё раз.')}
 };
 function point(e){
  const b=canvas.getBoundingClientRect();
  return [Math.round((e.clientX-b.left)*540/b.width),Math.round((e.clientY-b.top)*720/b.height)]
 }
 canvas.onpointerdown=e=>{
  if(!mask||active!==null||e.button!==0)return;
  active=e.pointerId;canvas.setPointerCapture(active);
  stroke=[sign*+size.value,...point(e)];p.strokes=[...(p.strokes||[]),stroke];draw()
 };
 canvas.onpointermove=e=>{
  if(active!==e.pointerId)return;
  const [x,y]=point(e);if(Math.hypot(x-stroke.at(-2),y-stroke.at(-1))<2)return;
  stroke.push(x,y);draw()
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
  if(active!==e.pointerId)return;
  active=null;draw();refresh()
 };
 draw()
}

function custom(i,item,blank=false){
 const p=blank?{name:'',img:'',size:'',x:50,y:50,zoom:100}:{...(item||s.products[i])};
 const sizes=byId(p.id)?.[3]||[];
 modal('Настроить приз','<div class="selectedItem"><div id="crop" style="width:min(37vw,178px);height:min(37vw,178px);overflow:hidden;border-radius:50%;background:#f4f4f5;flex:none"><canvas id="sample" width="270" height="270" style="width:100%"></canvas></div><div><label class="button upload">'+icon('upload')+'Загрузить фото<input type="file" id="upload" accept="image/png,image/webp,image/jpeg"></label><p class="muted">JPG, PNG или WebP</p></div></div><label>Название приза<input maxlength="60" id="productName" value="'+esc(p.name)+'"></label>'+(sizes.length?'<label>Размер пиццы<select id="size">'+sizes.map(v=>'<option '+(p.size===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label>':'')+'<div id="sourceMode"></div><div id="settings"></div><p class="alert" id="error"></p><div class="actions"><button class="button" id="other">Открыть меню</button><button class="button primary" id="apply">Применить</button></div>');
 const sample=$('#sample'),apply=$('#apply'),err=$('#error');
 let stamp=0;
 function isDish(){return !usePhoto(p)&&!!autoFit[p.id]}
 function controls(){
  const auto=isDish();
  $('#crop').classList.toggle('live',auto);
  const controlList=auto?[['Масштаб','dishSize',p.scale||100,65,112],['По горизонтали','moveX',p.moveX||0,-40,40],['По вертикали','moveY',p.moveY||0,-40,40]]:
  [['Масштаб','zoom',p.zoom,100,210],['По горизонтали','x',p.x,0,100],['По вертикали','y',p.y,0,100]];
  const source=$('#sourceMode');
  source.innerHTML='';
  if(!p.img&&autoFit[p.id]){
   source.innerHTML='<div class="serving"><button type="button" id="cutout" aria-pressed="'+auto+'">Блюдо</button><button type="button" id="photoOriginal" aria-pressed="'+!auto+'">Исходное фото</button></div>';
   $('#cutout').onclick=()=>{p.original=false;controls();crop()};
   $('#photoOriginal').onclick=()=>{p.original=true;controls();crop()};
   if(auto)addBrush(source,p,crop);
   if(auto&&s.serving!=='bare'&&!['salaty','wok'].includes(byId(p.id)[2]))
    controlList.push(['Ракурс доски','depth',p.depth||autoFit[p.id][3],55,100])
  }
  $('#settings').innerHTML=controlList.map(args=>range(...args)).join('')+'<button class="link" id="center" style="margin-top:16px">'+icon('reset')+(auto?'Вернуть авторасстановку':'Сбросить кадрирование')+'</button>';
  $('#center').onclick=()=>{Object.assign(p,{scale:100,moveX:0,moveY:0,depth:null,...(p.img?{zoom:100,x:50,y:50}:photoCrop(p.id))});controls();crop()};
  for(let [,k] of controlList)$('#'+k).oninput=e=>{p[k==='dishSize'?'scale':k]=+e.target.value;e.target.nextElementSibling.textContent=e.target.value+'%';crop()}
 }
 async function crop(){
  if(!p.id&&!p.img)return;
  const now=++stamp,auto=isDish(),[m,paper,[board]]=await Promise.all([dish(p),surface(),core]);
  if(now!==stamp)return;
  let ctx=sample.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,270,270);
  if(auto){
   if(s.scene==='wood')ctx.drawImage(paper,0,paper.height*.32,paper.width*.36,paper.height*.36,0,0,270,270);else ctx.drawImage(paper,90,120,160,160,0,0,270,270);ctx.setTransform(.60,0,0,.60,135,135);
   placePrize(ctx,p,m,board,0,0,s.serving,s.shadow,s.scene==='wood')
  }else{
   const w=m.width,h=m.height,d=Math.min(w,h)*100/p.zoom;
   ctx.drawImage(m,(w-d)*p.x/100,(h-d)*p.y/100,d,d,0,0,270,270)
  }
 }
 controls();crop();$('#other').onclick=()=>choose(i);
 $('#upload').onchange=async e=>{
  let f=e.target.files[0];if(!f)return;apply.disabled=true;err.textContent='';
  try{
   if(!['image/webp','image/jpeg','image/png'].includes(f.type)||f.size>30000000)throw Error();
   let im=await createImageBitmap(f),a=document.createElement('canvas'),scale=Math.min(1,1100/Math.max(im.width,im.height));
   a.width=Math.max(1,im.width*scale);a.height=Math.max(1,im.height*scale);a.getContext('2d').drawImage(im,0,0,a.width,a.height);im.close();p.img=a.toDataURL('image/webp',.88);Object.assign(p,{zoom:100,x:50,y:50});controls();await crop()
  }catch{err.textContent='Выберите JPG, PNG или WebP до 30 МБ.'}finally{apply.disabled=false}
 };
 apply.onclick=()=>{
  p.name=$('#productName').value.trim();p.size=$('#size')?.value||'';
  if(!p.name||(!p.id&&!p.img)){err.textContent='Укажите название и добавьте фото.';return}
  change(()=>s.products[i]=p);dialog.close()
 }
}
function caption(){
 const day=new Date(s.date+'T12:00:00').getDay();
 const when=['в воскресенье','в понедельник','во вторник','в среду','в четверг','в пятницу','в субботу'][day];
 const near=['в ближайшее воскресенье','в ближайший понедельник','в ближайший вторник','в ближайшую среду','в ближайший четверг','в ближайшую пятницу','в ближайшую субботу'][day];
 const now=new Date(),date=new Date(s.date+'T12:00:00');
 now.setHours(12,0,0,0);
 const days=Math.round((date-now)/86400000);
 return `У НАС ОЧЕРЕДНОЙ БЫСТРЫЙ РОЗЫГРЫШ! 🎁

Не нужно ждать неделями результатов. Победителей объявим уже ${days>0&&days<=7?near:when} ${formatDate(s.date).toUpperCase()}.

Всего лишь нужно:
✅ Подписаться на нашу группу
✅ Поставить лайк этому посту
✅ И сделать репост этого поста к себе на страницу.

Внимание! На момент розыгрыша Ваш профиль должен быть открытым. Выигрыш можно будет забрать самовывозом в течении 3-ех дней после объявления результатов.
Итоги подведем ${when} с помощью рандомайзера.

Всем удачи`
}
$('#caption').onclick=()=>{
 modal('Текст поста для ВК','<p class="muted">Дата и день недели взяты с афиши. Перед копированием текст можно отредактировать.</p><label><textarea class="post" id="post" aria-label="Текст поста">'+esc(caption())+'</textarea></label><div class="actions"><button class="button primary" id="copy">'+icon('copy')+'Скопировать текст</button></div>');
 $('#copy').onclick=async()=>{
  let t=$('#post');t.select();
  try{await navigator.clipboard.writeText(t.value)}catch{if(!document.execCommand('copy')){$('#copy').textContent='Выделено — скопируйте вручную';return}}
  $('#copy').innerHTML=icon('check')+'Текст скопирован'
 }
};
update();fit();
