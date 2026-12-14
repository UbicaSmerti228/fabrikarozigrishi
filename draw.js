'use strict';
const byId=id=>catalog.find(r=>r[0]===+id);
const product=(id,size)=>({id,name:byId(id)[1],size:size||byId(id)[3][0]||'',zoom:byId(id)[2]==='pizza'?106:100,x:50,y:67});
const photo=p=>p.img||'menu/'+p.id+'.webp';
const title=p=>[p.name,p.size].filter(Boolean).join(' ');
const keys={headline:'Заголовок',subtitle:'Подзаголовок',brand:'Организатор',action:'Призыв к участию',benefit:'Вторая строка',like:'Условие 1',join:'Условие 2',share:'Условие 3',result:'Подпись перед датой',wish:'Пожелание'};
const themes=[['Классика','#ffb54c',0],['Лайм','#c8cf7a',35],['Персик','#ff9670',-21],['Роза','#f19dbb',-55],['Небо','#82cbed',168]];
function sunday(){
 const dt=new Date();dt.setDate(dt.getDate()+7-dt.getDay());
 return [dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-')
}
function formatDate(str,year=false){
 return new Date(str+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:year?'numeric':undefined}).replace(' г.','')
}
function initial(){return {products:[product(27),product(17),product(95)],date:sunday(),serving:'board',theme:0,ink:'#25100a',accent:'#bf4306',logo:100,
 text:{headline:'Розыгрыш',subtitle:'3 вкусных приза',brand:'от Фабрики Суши!',action:'Участвуй',benefit:'и выигрывай вкусные призы!',like:'Поставь лайк\nэтой записи',join:'Подпишись\nна нас в ВК',share:'Сделай репост\nк себе на страницу',result:'Итоги',wish:'Желаем удачи!'}}}
function makeDish(img,mask,dish){
 dish.width=540;dish.height=720;
 const ctx=dish.getContext('2d');ctx.filter='saturate(1.16) contrast(1.055)';ctx.drawImage(img,0,0,540,720);ctx.filter='none';
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0,540,720);
 return dish
}
function placePrize(c,p,im,board,x,y,mode){
 const fit=!p.img&&autoFit[p.id];
 const category=byId(p.id)?.[2],pizza=category==='pizza',plate=['salaty','wok'].includes(category);
 const showWood=mode!=='bare'&&!plate&&fit;
 const density=c.getTransform().a;
 function shadow(color,blur,dy,dx=0){
  c.shadowColor=color;c.shadowBlur=blur*density;c.shadowOffsetY=dy*density;c.shadowOffsetX=dx*density
 }
 c.save();c.translate(x,y);
 if(showWood){
  c.save();
  c.scale(1,.944);
  // A soft shadow under the board and a thin contact shadow at the edge.
  c.beginPath();c.arc(0,7,200,0,Math.PI*2);const rim=c.createLinearGradient(-200,0,200,0);['#713816','#ab632d','#663411','#a65a25','#763b11','#b57330','#753807'].forEach((a,i)=>rim.addColorStop(i/6,a));c.fillStyle=rim;
  shadow('#4616048f',17,12,2);c.fill();shadow('#592209ad',6,6);c.fill();
  shadow('transparent',0,0);
  c.beginPath();c.arc(0,0,200,0,Math.PI*2);c.clip();
  c.fillStyle='#ad6426';c.fillRect(-201,-201,402,402);
  c.rotate((p.id%9-4)*.045);
  c.drawImage(board,-209,-211,421,421);
  let edge=c.createLinearGradient(0,-195,0,200);
  edge.addColorStop(0,'#ffecbc12');edge.addColorStop(.85,'#73330116');edge.addColorStop(1,'#651d0060');c.fillStyle=edge;c.fillRect(-280,-280,560,560);
  c.restore()
 }
 if(fit){
  const [mx,my,rad]=fit,scale=(showWood?(pizza?190:186):194)/rad*(p.scale||100)/100;
  const offX=(p.moveX||0)*.62,offY=(p.moveY||0)*.62;
  c.translate(offX,offY+(showWood?-4:-1));
  c.scale(scale,scale*(pizza?.96:plate?.935:.967));
  const draw=()=>c.drawImage(im,-mx,-my,540,720);
  shadow('#3b1506bb',showWood?10:17,showWood?9:13,3);draw();
  shadow('#3e1203b0',3.3,3,1);draw();
 }else{
  const side=Math.min(im.width,im.height)*100/p.zoom;
  shadow('#5423088a',18,12);c.beginPath();c.arc(0,0,190,0,Math.PI*2);c.fillStyle='#a95a27';c.fill();c.clip();shadow('transparent',0,0);
  c.drawImage(im,(im.width-side)*p.x/100,(im.height-side)*p.y/100,side,side,-190,-190,380,380)
 }
 c.restore()
}

function render(canvas,s,paper,brand,imgs,board){
 const c=canvas.getContext('2d'),N=1254,white='#fff4d8',ink=s.ink,t=s.text;
 c.setTransform(canvas.width/N,0,0,canvas.width/N,0,0);c.imageSmoothingQuality='high';
 c.save();if(s.theme)c.filter='hue-rotate('+themes[s.theme][2]+'deg) saturate(.72)';c.drawImage(paper,0,0,N,N);c.restore();
 const zones=[];
 function zone(key,x,y,w,h,kind=''){zones.push({key,x,y,w,h,kind})}
 function circle(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 function pen(path,x,y,scale,color,stroke=0){
  c.save();c.translate(x,y);c.scale(scale,scale);c.fillStyle=c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';
  if(stroke){c.lineWidth=stroke;c.stroke(new Path2D(path))}else c.fill(new Path2D(path));c.restore()
 }
 function letters(str,x,y,height,width,color=ink,align='center',stretch=0){
  if(!str.trim())return;
  c.save();c.font='700 100px Poster';c.fillStyle=color;c.textAlign=align;c.textBaseline='alphabetic';
  const cap=c.measureText('Н').actualBoundingBoxAscent||81, txt=str.trim().toUpperCase(),len=c.measureText(txt).width;
  c.translate(x,y);c.scale(stretch?width/len:Math.min(height/cap*.94,width/len),height/cap);
  c.fillText(txt,0,cap/2);c.restore()
 }
 function brush(x,y,w,h,angle,color){
  let seed=893,rand=()=>((seed=seed*16807%2147483647)/2147483647);
  c.save();c.translate(x,y);c.rotate(angle);
  for(let i=0;i<2;i++){
   c.fillStyle=color;c.globalAlpha=i?.26:.95;
   for(let j=0;j<h;j+=1.2){
    let edge=Math.pow(Math.abs(2*j/h-1),3)*w*.075;
    let left=-w*.5+edge+rand()*21+(i?-13:0),right=w*.5-edge-rand()*21+(i?14:0);
    c.fillRect(left,j-h/2,right-left,1.4+rand()*3);
   }
   for(let k=0;k<49;k++){
    c.globalAlpha=rand()*.55;c.fillRect((rand()-.5)*w*.7-w*.1,(rand()>.5?1:-1)*(h/2+rand()*5),rand()*w*.25,rand()*2);
   }
  }c.restore()
 }
 const lw=286*s.logo/100,lh=lw*192/512;
 c.save();c.shadowColor='#88410633';c.shadowBlur=3;c.shadowOffsetY=2;c.drawImage(brand,0,164,512,192,1216-lw,81-lh/2,lw,lh);c.restore();
 zone('logo',1216-lw,81-lh/2,lw,lh,'logo');
 for(let [key,x,y,h,w,col] of [['headline',50,119,135,720,ink],['subtitle',54,239,48,491,ink],['brand',54,304,44,500,s.accent]]){
  letters(t[key],x,y,h,w,col,'left',t[key]===initial().text[key]);zone(key,x-4,y-h*.6,w+8,h*1.22)
 }
 function prizeName(p,i){
  let words=p.name.trim().split(/\s+/),a=(i+1)+'. ',rows=[a+p.name];
  if(p.size)rows=[a+p.name,p.size];
  else if(p.name.length>9&&words.length>1){
   const j=words.slice(1).map((_,k)=>[k+1,Math.max(words.slice(0,k+1).join(' ').length+2,words.slice(k+1).join(' ').length)]).sort((a,b)=>a[1]-b[1])[0][0];
   rows=[a+words.slice(0,j).join(' '),words.slice(j).join(' ')]
  }
  return rows
 }
 s.products.forEach((p,i)=>{
  let x=214+413*i,y=[412,402,391][i],ang=-.065;
  brush(x,y,326,105,ang,['#91801b','#c73b2b','#dd5d00'][i]);
  c.save();c.translate(x,y);c.rotate(ang);
  let rows=prizeName(p,i);rows.forEach((r,j)=>letters(r,0,(j-(rows.length-1)/2)*44,rows.length>1?34:39,264,white));c.restore();
  zone('name'+i,x-157,y-55,314,110);
  let cy=693;placePrize(c,p,imgs[i],board,x,cy,s.serving);
  zone('photo'+i,x-197,cy-190,394,380,'pic');
  let ax=x+[69,36,81][i],ay=y+48,k=[1,1.06,1.32][i];
  pen('M0 0 Q14 19 0 39 M-4 28 L0 40 L10 33',ax,ay,k,ink,3.2)
 });
 brush(627,942,488,83,-.045,'#df5f02');c.save();c.translate(627,944);c.rotate(-.045);letters(t.action,0,0,50,406,white);c.restore();
 zone('action',388,894,478,91);
 letters(t.benefit,627,1010,28,576);zone('benefit',327,986,600,43);
 const heart='M0 19 C-5 14 -25 1 -23 -12 C-21 -23 -8 -24 0 -14 C8 -24 21 -23 23 -12 C25 1 5 14 0 19';
 for(let i=0;i<3;i++){
  const x=309+i*318,y=1078,key=['like','join','share'][i];circle(x,y,41,'#fff0ceaa');
  if(i===0)pen(heart,x,y+1,1,'#c52522');
  if(i===1)pen('M0 1 H7 C8 9 12 13 15 14 V1 H22 V9 C25 9 29 5 30 1 H37 C36 6 33 10 29 13 C33 15 37 19 39 24 H31 C29 20 25 17 22 17 V24 C10 24 2 17 0 1',x-29,y-18,1.5,ink);
  if(i===2)pen('M-21 17 Q-22 -6 3 -8 L3 -16 Q3 -20 7 -17 L23 -2 Q25 0 22 2 L7 16 Q3 19 3 14 L3 7 Q-11 6 -19 18Z',x,y,1,ink);
  let rows=t[key].split('\n').slice(0,2);if(rows.length===1&&rows[0].length>19)rows=rows[0].replace(/^(.{1,18})\s/,'$1\n').split('\n');
  rows.forEach((row,j)=>letters(row,x,1153+(j-(rows.length-1)/2)*27,21,286));zone(key,x-140,1120,280,62)
 }
 c.fillStyle='#ed6b05';c.fillRect(0,1196,N,58);c.fillStyle=ink;c.fillRect(622,1213,2,24);
 letters([t.result,formatDate(s.date)].filter(Boolean).join(': '),375,1224,25,444);
 letters(t.wish,822,1224,25,305);pen(heart,998,1226,.57,'#be2920');
 zone('date',142,1197,458,56);zone('wish',655,1197,329,56);
 return zones
}
function brandLayer(image,layer){
 layer.width=layer.height=512;const ctx=layer.getContext('2d');ctx.drawImage(image,0,0);
 const buf=ctx.getImageData(0,0,512,512);
 for(let i=0;i<buf.data.length;i+=4){
  buf.data[i+3]=buf.data[i+2];buf.data[i]=buf.data[i+1]=buf.data[i+2]=255
 }
 ctx.putImageData(buf,0,0);return layer
}
