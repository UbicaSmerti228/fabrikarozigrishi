'use strict';
const byId=id=>catalog.find(r=>r[0]===+id);
const photoCrop=id=>[55,56,57].includes(id)?{x:0,y:40,zoom:119}:{zoom:byId(id)?.[2]==='pizza'?106:100,x:50,y:67};
const product=(id,size)=>({id,name:byId(id)[1],size:size||byId(id)[3][0]||'',...photoCrop(id)});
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
function initial(){return {products:[product(27),product(17),product(95)],date:sunday(),serving:'board',shadow:100,scene:'wood',theme:0,ink:'#fff1d9',accent:'#ffa342',logo:100,
 text:{headline:'Розыгрыш',subtitle:'3 вкусных приза',brand:'от Фабрики Суши!',action:'Участвуй',benefit:'и выигрывай вкусные призы!',like:'Поставь лайк\nэтой записи',join:'Подпишись\nна нас в ВК',share:'Сделай репост\nк себе на страницу',result:'Итоги',wish:'Желаем удачи!'}}}
// Adapt local contrast in luminance only. Keep the original RGB differences, the
// alpha plane and the highlights intact. Ignore the background at the silhouette.
function refineTexture(a,w,h){
 const stride=w+1,rows=h+1;
 const values=new Float32Array(w*h),sum=new Float64Array(stride*rows),weight=new Uint32Array(stride*rows);
 for(let y=0;y<h;y++){
  let row=0,count=0;
  for(let x=0;x<w;x++){
   const k=y*w+x,i=k*4,j=(y+1)*stride+x+1;
   if(a[i+3]>=240){
    row+=values[k]=.26*a[i]+.65*a[i+1]+.09*a[i+2];count++;
   }
   sum[j]=sum[j-stride]+row;weight[j]=weight[j-stride]+count
  }
 }
 function average(x,y,r,center){
  const u=Math.max(0,x-r),v=Math.min(w,x+r+1),top=Math.max(0,y-r)*stride,bot=Math.min(h,y+r+1)*stride;
  const n=weight[bot+v]-weight[bot+u]-weight[top+v]+weight[top+u];
  return n?(sum[bot+v]-sum[bot+u]-sum[top+v]+sum[top+u])/n:center
 }
 const fine=Math.max(1,Math.round(w/540)),broad=Math.round(6*w/540);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=y*w+x,i=k*4;
  if(a[i+3]<240)continue;
  const center=values[k],near=average(x,y,fine,center),wide=average(x,y,broad,center);
  const texture=center-near,structure=near-wide;
  // Suppress compression noise and taper the boost at high-contrast boundaries.
  const fineGain=texture*.54*Math.min(1,Math.abs(texture)/6)/(1+(texture/33)**2);
  const coarseGain=structure*.225/(1+(structure/57)**2);
  const delta=Math.round(fineGain+coarseGain);
  const gain=Math.max(-Math.min(a[i],a[i+1],a[i+2]),Math.min(255-Math.max(a[i],a[i+1],a[i+2]),delta));
  a[i]+=gain;a[i+1]+=gain;a[i+2]+=gain
 }
}

// Treat texture and lighting separately so all catalogue items keep their original detail.
function makeDish(img,mask,dish){
 const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
 dish.width=w;dish.height=h;
 const ctx=dish.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingQuality='high';
 ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0);ctx.imageSmoothingEnabled=true;
 ctx.globalCompositeOperation='destination-in';
 ctx.drawImage(mask,0,0,w,h);
 ctx.globalCompositeOperation='source-over';
 const pixels=ctx.getImageData(0,0,w,h),a=pixels.data;
 if(a.length!==w*h*4)return dish;
 refineTexture(a,w,h);
 ctx.putImageData(pixels,0,0);dish.shade=softShadow(dish,a,w,h);
 // Preserve hue across the food as a broad key grazes the upper left and falls off to the right.
 const lit=dish.ownerDocument?dish.ownerDocument.createElement('canvas'):new dish.constructor(w,h);
 lit.width=w;lit.height=h;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;if(!a[i+3])continue;
  const f=.975+.13*(.5-x/w)+.18*(.52-y/h);
  const gain=Math.min(255-Math.max(a[i],a[i+1],a[i+2]),Math.max(-Math.min(a[i],a[i+1],a[i+2]),Math.round((f-1)*(.24*a[i]+.67*a[i+1]+.09*a[i+2]))));
  a[i]+=gain;a[i+1]+=gain;a[i+2]+=gain
 }
 lit.getContext('2d').putImageData(pixels,0,0);dish.lit=lit;return dish
}

// Build soft penumbra once per cutout. Blurring an alpha plane avoids repainting the food
// at its transparent edge. A separable running sum keeps the work independent of radius.
function softShadow(dish,rgba,w,h){
 const sw=310,sh=400,base=new Float32Array(sw*sh);
 for(let y=0;y<360;y++)for(let x=0;x<270;x++){
  const i=(Math.floor((y+.5)*h/360)*w+Math.floor((x+.5)*w/270))*4;
  base[(y+20)*sw+x+20]=rgba[i+3]/255
 }
 const plane=dish.ownerDocument?dish.ownerDocument.createElement('canvas'):new dish.constructor(sw,sh);
 plane.width=sw;plane.height=sh;
 const ctx=plane.getContext('2d'),px=ctx.createImageData(sw,sh),a=px.data;
 function blur(input,r){
  const tmp=new Float32Array(input.length),out=new Float32Array(input.length),n=2*r+1;
  for(let y=0;y<sh;y++){
   let f=0;
   for(let x=-r;x<sw;x++){
    if(x+r<sw)f+=input[y*sw+x+r];
    if(x>r)f-=input[y*sw+x-r-1];
    if(x>=0)tmp[y*sw+x]=f/n
   }
  }
  for(let x=0;x<sw;x++){
   let f=0;
   for(let y=-r;y<sh;y++){
    if(y+r<sh)f+=tmp[(y+r)*sw+x];
    if(y>r)f-=tmp[(y-r-1)*sw+x];
    if(y>=0)out[y*sw+x]=f/n
   }
  }
  return out
 }
 const contact=blur(base,1),near=blur(blur(contact,2),2),far=blur(blur(near,4),5);
 for(let y=10;y<sh;y++)for(let x=6;x<sw;x++){
  const i=y*sw+x,j=4*i;
  const opacity=1-(1-.72*contact[i-sw-1])*(1-.54*near[i-3*sw-2])*(1-.38*far[i-7*sw-6]);
  a[j]=29;a[j+1]=9;a[j+2]=2;a[j+3]=opacity*255
 }
 ctx.putImageData(px,0,0);return plane
}

function stops(g,colors){colors.forEach(([p,color])=>g.addColorStop(p,color));return g}
function disk(c,x,y,r){c.beginPath();c.arc(x,y,r,0,2*Math.PI)}
// Boxes are photographed with their packaging at the edge of the frame.
function usePhoto(p){return !!p.img||(p.original??[55,56,57].includes(p.id))}
function placePrize(c,p,im,board,x,y,mode,strength=100,wood=false){
 const fit=!usePhoto(p)&&autoFit[p.id];
 const category=byId(p.id)?.[2],pizza=category==='pizza',plate=['salaty','wok'].includes(category);
 const showWood=mode!=='bare'&&!plate&&fit;
 const density=Math.abs(c.getTransform().a)||1,amount=strength/100;
 // Shadow lengths are specified in poster coordinates, even in the miniature crop preview.
 function cast(opacity,blur,dx,dy,warm=false){
  c.shadowColor='rgba('+(wood?'12,4,0,':warm?'85,32,5,':'37,12,2,')+Math.min(.96,opacity*amount)+')';
  c.shadowBlur=blur*density;c.shadowOffsetX=dx*density;c.shadowOffsetY=dy*density;
 }
 const depth=(p.depth||fit?.[3]||93)/100;
 const rim=7+Math.max(0,.94-depth)*24;
 c.save();c.translate(x,y);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(showWood){
  c.translate(0,(.94-depth)*25);
  c.save();
  c.scale(1,depth);
  // A thin dark seam follows the actual foot, with a broader pool of light falloff
  // on the side facing away from the window. Keep the centre under the board.
  if(amount){
   c.save();c.translate(2,rim/depth+2/depth);
   c.globalAlpha=Math.min(1,amount*.94);
   c.fillStyle=stops(c.createRadialGradient(0,0,180,4,4,227),[
    [0,'#100501db'],[.33,'#110602bd'],[.44,'#17090159'],[.68,'#1707001a'],[1,'#19060000']]);
   c.fillRect(-240,-240,480,480);c.restore()
  }
  c.fillStyle='#653211';
  // Wide reflected light, penumbra, then hard contact at the board's foot.
  disk(c,0,rim/depth,198);
  cast(.46,23,11,9,true);c.fill();
  cast(.66,8,4,4);c.fill();
  cast(.87,3.4,1.3,1.85);c.fill();
  cast(0,0,0,0);
  // Extend the real grain down the sawn edge and shade the visible side.
  c.save();disk(c,0,rim/depth,199);c.clip();c.fillRect(-201,-200,402,460);
  c.drawImage(board,-207,-199,417,410+rim/depth);
  c.fillStyle=stops(c.createLinearGradient(-201,0,201,0),[
   [0,'#2c10034a'],[.11,'#5d220452'],[.30,'#40130077'],[.62,'#2f0d029d'],[.94,'#240700bc'],[1,'#2f1209a8']]);
  c.fillRect(-202,-200,404,460);
  let seed=p.id*5551+7;
  for(let u=-197;u<199;u+=1.3){
   seed=seed*16807%2147483647;
   let j=seed/2147483647;
   c.fillStyle=j>.35?'#2a0d0413':'#ffce820e';
   c.fillRect(u,Math.sqrt(39601-u*u)-2,.6+3*j,3+rim/depth)
  }
  c.restore();
  // Oiled face with a rounded lip and a grazing highlight on the light side.
  c.save();disk(c,0,0,200);c.clip();
  c.fillStyle='#a95a27';c.fillRect(-201,-201,402,402);
  c.save();c.rotate((p.id%7-3)*.07);
  c.drawImage(board,-204,-206,411,411);c.restore();
  if(wood){
   c.fillStyle=stops(c.createLinearGradient(-153,-128,154,125),[[0,'#52190020'],[.51,'#37100247'],[1,'#21080394']]);
   c.fillRect(-201,-201,402,402)
  }
  c.fillStyle=stops(c.createLinearGradient(-128,-175,112,170),[
    [0,'#fff2c638'],[.36,'#ffdea511'],[.78,'#722c0015'],[1,'#4e170037']]);
  c.fillRect(-201,-201,402,402);
  c.fillStyle=stops(c.createRadialGradient(0,0,190,0,0,201),[
   [0,'#531b0000'],[.61,'#5526000a'],[.8,'#ffda8b35'],[1,'#4f1900ad']]);
  c.fillRect(-201,-201,402,402);
  disk(c,0,0,199);c.lineWidth=1.5;c.strokeStyle=stops(c.createLinearGradient(-120,-120,135,125),
   [[0,'#ffe2a573'],[.57,'#fff2a700'],[1,'#652600a8']]);c.stroke();
  c.restore();
  c.restore()
 }
 if(fit){
  // Tilt the support, never stretch a photographed dish. The two fits use distinct centres.
  const tall=showWood&&p.id>=44&&p.id<=49;
  const [mx,my,rad]=showWood&&!tall?fit:fit.slice(5);
  const relief=showWood&&!tall?fit[4]:0;
  const scale=(tall?161:showWood?(pizza?188:187):189)/rad*(p.scale||100)/100;
  const offX=(p.moveX||0)*.62,offY=(p.moveY||0)*.62;
  const lift=plate?1.26:pizza?.58:p.id>=44&&p.id<=49?1.36:category==='sety'?1:.87;
  c.translate(offX,offY-relief*.44*scale-(tall?21:0));
  c.scale(scale,scale);
  if(amount&&im.shade){
   c.save();
   const h=lift*(tall?1.12:1);
   c.globalAlpha=Math.min(1,amount);
   c.drawImage(im.shade,-mx-40,-my-40+(h-1)*5,620,800);
   if(amount>1){
    c.globalAlpha=amount-1;
    c.drawImage(im.shade,-mx-40,-my-40+(h-1)*5,620,800)
   }
   c.restore()
  }
  c.drawImage(wood&&im.lit?im.lit:im,-mx,-my,540,720)
 }else{
  const side=Math.min(im.width,im.height)*100/p.zoom;
  disk(c,0,0,190);c.fillStyle='#9b4f1f';
  cast(.35,21,6,13,true);c.fill();cast(.57,5,2,4);c.fill();
  c.clip();cast(0,0,0,0);
  c.drawImage(im,(im.width-side)*p.x/100,(im.height-side)*p.y/100,side,side,-190,-190,380,380)
 }
 c.restore()
}

function render(canvas,s,paper,brand,imgs,board){
 const c=canvas.getContext('2d'),N=1254,white='#fff4d8',ink=s.ink,t=s.text;
 c.setTransform(canvas.width/N,0,0,canvas.width/N,0,0);c.imageSmoothingQuality='high';
 c.save();if(s.scene!=='wood'&&s.theme)c.filter='hue-rotate('+themes[s.theme][2]+'deg) saturate(.72)';c.drawImage(paper,0,0,N,N);c.restore();
 if(s.scene==='wood'){
  c.fillStyle=stops(c.createLinearGradient(0,0,0,N),[[0,'#12080327'],[.26,'#1b08035b'],[.49,'#2f100100'],[.66,'#240c0226'],[.9,'#0c050382'],[1,'#1607034d']]);
  c.fillRect(0,0,N,N);
  c.fillStyle=stops(c.createRadialGradient(468,532,220,570,526,852),[[0,'#ffce8211'],[.67,'#380f020c'],[1,'#1506005a']]);
  c.fillRect(0,0,N,N);
 }else{
 // Keep the paper and the food in the same soft directional light.
 c.save();
 c.fillStyle=stops(c.createRadialGradient(371,310,64,419,354,1050),
 [[0,'#fff8df33'],[.48,'#fff1c31b'],[.84,'#bd531711'],[1,'#93420a27']]);
 c.fillRect(0,0,N,N);
 c.restore();
 }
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
  let seed=893+Math.floor(x+y),rand=()=>((seed=seed*16807%2147483647)/2147483647);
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
  }
  for(let j=0;j<68;j++){
   c.globalAlpha=.016+rand()*.046;c.fillStyle=rand()>.42?'#ffd293':'#5a210a';
   c.fillRect(-w*.41+rand()*w*.45,(rand()-.5)*h,w*(.1+rand()*.29),.4+rand()*1.1)
  }
  c.restore()
 }
 if(s.scene==='wood')return walnutLayout();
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
 // A single continuous walnut surface with directional light across the three servings.
 function walnutLayout(){
  const gold=s.accent,ivory=ink,night='#241306';
  function rule(x1,x2,y,col){
   c.fillStyle=stops(c.createLinearGradient(x1,0,x2,0),[[0,col+'00'],[.46,col+'ce'],[1,col+'00']]);
   c.fillRect(x1,y,x2-x1,1.7)
  }
  function titleLine(key,x,y,h,w,col){
   c.save();c.shadowColor='#180701a6';c.shadowBlur=6;c.shadowOffsetY=4;
   letters(t[key],x,y,h,w,col,'left',t[key]===initial().text[key]);c.restore();
   zone(key,x-3,y-h*.61,w+6,h*1.22)
  }
  titleLine('headline',57,134,144,777,ivory);
  titleLine('subtitle',62,261,40,400,gold);
  titleLine('brand',480,261,40,430,ivory);
  const logoW=268*s.logo/100,logoH=logoW*192/512;
  c.drawImage(brand,0,164,512,192,1198-logoW,117-logoH/2,logoW,logoH);
  zone('logo',1198-logoW,117-logoH/2,logoW,logoH,'logo');
  const spots=[[218,641,.948],[627,663,1.025],[1036,641,.948]];
  const labelPositions=[];
  // Align the point of contact, allowing for different camera heights.
  for(const i of [0,2,1]){
   const p=s.products[i],data=autoFit[p.id],hasBoard=s.serving!=='bare'&&!usePhoto(p)&&data&&!['wok','salaty'].includes(byId(p.id)?.[2]);
   const [x,y,baseScale]=spots[i],depth=hasBoard?(p.depth||data[3])/100:.92;
   const z=i===1&&depth>.89?.978:baseScale;
   labelPositions[i]=depth;
   const cy=y+Math.max(-3,(.855-depth)*22);
   c.save();c.translate(x,cy);c.scale(z,z);placePrize(c,p,imgs[i],board,0,0,s.serving,s.shadow,true);c.restore();
   zone('photo'+i,x-z*196,cy-188*z,392*z,376*z,'pic')
  }
  s.products.forEach((p,i)=>{
   const x=spots[i][0],y=401+(i===1?10:0)+Math.max(0,.82-labelPositions[i])*54;
   const label=title(p).trim(),rows=label.length<=18?[label]:prizeName(p,i);
   if(rows.length>1)rows[0]=rows[0].replace(/^\d+\. /,'');
   const numberY=y-48-(rows.length>1?12:0);
   c.save();c.shadowColor='#210700b0';c.shadowBlur=6;c.shadowOffsetY=3;
   rule(x-124,x-16,numberY,gold);rule(x+16,x+124,numberY,gold);
   letters('0'+(i+1),x,numberY,22,44,gold);
   rows.forEach((r,j)=>letters(r,x,y+(j-(rows.length-1)/2)*33,rows.length>1?27:34,347,ivory));
   c.restore();
   zone('name'+i,x-174,numberY-16,348,rows.length>1?106:91)
  });
  const a=912;
  rule(113,406,a,gold);rule(848,1141,a,gold);
  letters(t.action,627,a,52,402,gold);
  zone('action',416,a-38,422,75);
  letters(t.benefit,627,970,28,604,ivory);zone('benefit',312,948,630,46);
  const heart='M0 19 C-5 14 -25 1 -23 -12 C-21 -23 -8 -24 0 -14 C8 -24 21 -23 23 -12 C25 1 5 14 0 19';
  for(let i=0;i<3;i++){
   const x=263+i*364,y=1053,key=['like','join','share'][i];
   disk(c,x,y,36);c.fillStyle='#25120ab0';c.fill();c.strokeStyle=gold;c.lineWidth=2.2;c.stroke();
   if(i===0)pen(heart,x,y+1,.88,gold);
   if(i===1)pen('M0 1 H7 C8 9 12 13 15 14 V1 H22 V9 C25 9 29 5 30 1 H37 C36 6 33 10 29 13 C33 15 37 19 39 24 H31 C29 20 25 17 22 17 V24 C10 24 2 17 0 1',x-24,y-15,1.23,gold);
   if(i===2)pen('M-21 17 Q-22 -6 3 -8 L3 -16 Q3 -20 7 -17 L23 -2 Q25 0 22 2 L7 16 Q3 19 3 14 L3 7 Q-11 6 -19 18Z',x,y,.9,gold);
   let rows=t[key].split('\n').slice(0,2);
   if(rows.length===1&&rows[0].length>19)rows=rows[0].replace(/^(.{1,18})\s/,'$1\n').split('\n');
   rows.forEach((r,j)=>letters(r,x,1129+(j-(rows.length-1)/2)*29,21,302,ivory));
   zone(key,x-156,1008,312,157);
  }
  c.fillStyle=stops(c.createLinearGradient(0,0,N,0),[[0,'#e75b11'],[.45,'#ff9b37'],[1,'#ed6313']]);
  c.fillRect(0,1181,N,73);
  letters([t.result,formatDate(s.date)].filter(Boolean).join(': '),377,1217,30,467,night);
  c.fillStyle='#48200ab5';c.fillRect(626,1200,2,35);
  letters(t.wish,855,1217,27,321,night);
  pen(heart,1029,1219,.63,'#962915');
  zone('date',118,1181,489,73);zone('wish',676,1181,375,73);
  return zones
 }
 s.products.forEach((p,i)=>{
  let x=214+413*i,y=[412,402,391][i],ang=-.065;
  brush(x,y,326,105,ang,['#897818','#bf3726','#cd5100'][i]);
  c.save();c.translate(x,y);c.rotate(ang);
  let rows=prizeName(p,i);rows.forEach((r,j)=>letters(r,0,(j-(rows.length-1)/2)*44,rows.length>1?34:39,264,white));c.restore();
  zone('name'+i,x-157,y-55,314,110);
  let cy=[698,688,680][i];placePrize(c,p,imgs[i],board,x,cy,s.serving,s.shadow);
  zone('photo'+i,x-197,cy-190,394,380,'pic');
  let ax=x+[69,36,81][i],ay=y+48,k=[1.06,1.05,1.19][i];
  if(s.serving!=='bare'&&!usePhoto(p)&&autoFit[p.id])k+=p.id>=44&&p.id<=49?-.13:Math.max(0,.91-(p.depth||autoFit[p.id][3])/100)*1.45;
  pen('M0 0 Q14 19 0 39 M-4 28 L0 40 L10 33',ax,ay,k,ink,3.2)
 });
 brush(627,941,486,78,-.045,'#d45100');c.save();c.translate(627,943);c.rotate(-.045);letters(t.action,0,0,50,406,white);c.restore();
 zone('action',388,894,478,91);
 letters(t.benefit,627,1009,28,576);zone('benefit',327,986,600,43);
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
