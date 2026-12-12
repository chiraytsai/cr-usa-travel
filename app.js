'use strict';
const trip=window.TRIP;
const $=id=>document.getElementById(id);
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function external(label,url,cls='action'){const a=node('a',cls,label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function map(q){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q+', USA');}
function photo(id,priority=false){const p=trip.photos[id];const figure=node('figure','photo-tile');if(!p)return figure;if(p.generated)figure.classList.add('generated-photo');const img=node('img');img.alt=p.name;img.loading=priority?'eager':'lazy';img.decoding='async';if(priority)img.fetchPriority=id==='coast'?'high':'auto';if(p.width&&p.height){img.width=p.width;img.height=p.height;}img.addEventListener('error',()=>{img.hidden=true;});img.src=p.src;figure.append(img,node('figcaption','',p.name));return figure;}
function showView(view,anchor){const ids=['home','itinerary','tools','shopping','info'];if(!ids.includes(view))return;$('site-update-open').hidden=view!=='home';$('masthead-tag').hidden=view==='home';ids.forEach(v=>{$('view-'+v).hidden=v!==view;const b=document.querySelector('[data-nav="'+v+'"]');if(v===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});if(view==='info')renderWeatherOverview();window.scrollTo({top:0,behavior:'auto'});if(anchor){requestAnimationFrame(()=>$(anchor)?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));}}
document.querySelectorAll('[data-nav],[data-goto]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.nav||b.dataset.goto,b.dataset.anchor)));
['coast','canyon','bend'].forEach(k=>$('hero-photos').append(photo(k,true)));
const sources=[...Object.values(trip.photos)];$('source-text').textContent=trip.source;$('lion-link').href=trip.sourceUrl;
sources.forEach(p=>{const d=node('div','credit');if(p.generated){d.append(node('span','',p.name+'：'+p.author+' 生成，非實景攝影。'));}else{d.append(external(p.name+'：'+p.author+'（'+p.license+'）',p.page,'credit-link'),node('span','',' · '),external('授權條款',p.licenseUrl||p.page,'credit-link'));}$('credits').append(d);});
// 行程使用旅行社日次及所在區域的時間邊界，不假設每日實際集合時間。
const edges=['2027-02-03T16:00:00Z','2027-02-05T08:00:00Z','2027-02-06T08:00:00Z','2027-02-07T08:00:00Z','2027-02-08T07:00:00Z','2027-02-09T07:00:00Z','2027-02-10T08:00:00Z','2027-02-11T08:00:00Z','2027-02-12T06:40:00Z','2027-02-12T16:00:00Z'];
const timestamps=edges.map(Date.parse);
const end=Date.parse('2027-02-13T16:00:00Z');
function tripIndex(now){const t=now.getTime();if(t<timestamps[0])return -1;if(t>=end)return 10;for(let i=9;i>=0;i--)if(t>=timestamps[i])return i;return 0;}
const clockFormat=zone=>new Intl.DateTimeFormat('zh-TW',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dateFormat=zone=>new Intl.DateTimeFormat('zh-TW',{timeZone:zone,month:'numeric',day:'numeric',weekday:'short'});
const twDay=now=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const o=Object.fromEntries(parts.map(p=>[p.type,p.value]));return o.year+'-'+o.month+'-'+o.day;};
function updateHome(){const now=new Date();const idx=tripIndex(now);$('home-time').textContent=clockFormat('America/Los_Angeles').format(now);$('home-date').textContent=dateFormat('America/Los_Angeles').format(now);
const card=$('today-card');card.replaceChildren();$('today-journey').hidden=idx<0;let d;
if(idx<0){const diff=Math.max(0,Math.round((Date.parse('2027-02-04')-Date.parse(twDay(now)))/86400000));$('trip-status').textContent=diff+' 天';$('trip-detail').textContent='距離 2/4 出發';return;}
else if(idx===10){$('trip-status').textContent='旅程結束';$('trip-detail').textContent='美西十日回顧';$('today-heading').textContent='旅程回顧';d=trip.days[9];card.append(node('h2','','十天美西之旅'),node('p','','回顧加州海岸、紅岩峽谷與好萊塢。'));}
else{d=trip.days[idx];$('trip-status').textContent='DAY '+d.day;$('trip-detail').textContent=d.region;$('today-heading').textContent='今日行程・依日次推算';card.append(node('h2','',d.title),node('p','route',d.route),node('p','fine',d.note));}
const btn=node('button','primary','查看詳細行程');btn.type='button';btn.addEventListener('click',()=>{activeDay=d.day-1;renderDay();showView('itinerary');});card.append(btn);}
let activeDay=Math.max(0,Math.min(9,tripIndex(new Date())));

// 站內路線圖只呈現旅行社順序，並非依比例的地理地圖或導航。
function minutes(m){return m>=60?Math.floor(m/60)+' 小時'+(m%60?' '+m%60+' 分鐘':''):m+' 分鐘';}
function routeDiagram(day){
 const steps=trip.routeSteps[day]||[],legs=trip.routeLegs[day]||[],root=node('div','route-compact'),list=node('ol','route-list');
 steps.forEach((name,i)=>{const li=node('li','route-stop');li.append(node('strong','',name));if(legs[i]){const [dist,time,mode]=legs[i];li.append(node('div','route-leg',mode+' · '+dist+' ｜ '+time));}list.append(li);});
 root.append(list);
 if(legs.length&&legs.length===steps.length-1&&legs.every(l=>l.length===7)){const lo=legs.reduce((a,l)=>a+l[3],0),hi=legs.reduce((a,l)=>a+l[4],0),km1=legs.reduce((a,l)=>a+l[5],0),km2=legs.reduce((a,l)=>a+l[6],0);root.append(node('div','route-total','合計：約 '+Math.round(km1)+(Math.round(km1)!==Math.round(km2)?'–'+Math.round(km2):'')+' km ｜ '+minutes(lo)+'～'+minutes(hi)));}
 root.append(node('p','fine',trip.routeNotes[day]||''));if(day>=2&&day<=8)root.append(node('p','fine','規劃估算，非 Google 即時或指定日期車程；不含用餐、景點停留、休息及未列接駁。以領隊安排為準。'));return root;
}
function localDay(date,zone){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);const val=k=>parts.find(x=>x.type===k)?.value;return val('year')+'-'+val('month')+'-'+val('day');}
function weatherLink(lat,lon,zone){return zone==='Asia/Taipei'?'https://www.cwa.gov.tw/V8/C/W/County/County.html?CID=68':'https://forecast.weather.gov/MapClick.php?lat='+lat+'&lon='+lon;}
const WX_PREFIX='cr-usa-travel:weather:v161:';
const WX_FIELDS=['weather_code','temperature_2m_max','temperature_2m_min','precipitation_probability_max','rain_sum','showers_sum','snowfall_sum'];
const wxPending=new Map();
function wxName(code){if(code===0)return '晴朗';if(code===1)return '大致晴朗';if(code===2)return '局部多雲';if(code===3)return '陰天';if([45,48].includes(code))return '霧／霧淞';if([51,53,55].includes(code))return '毛毛雨';if([56,57].includes(code))return '凍毛毛雨';if([61,63,65].includes(code))return '降雨';if([66,67].includes(code))return '凍雨';if([71,73,75,77].includes(code))return '降雪';if([80,81,82].includes(code))return '陣雨';if([85,86].includes(code))return '陣雪';if([95,96,99].includes(code))return '雷雨';return '未提供';}
function wxCache(key){try{return JSON.parse(localStorage.getItem(WX_PREFIX+key)||'null');}catch{return null;}}
function wxSave(key,value){try{localStorage.setItem(WX_PREFIX+key,JSON.stringify(value));}catch{}}
function wxValue(v){return typeof v==='number'&&Number.isFinite(v)?v:null;}
function wxDaily(data,date){const i=data?.daily?.time?.indexOf(date);if(!Number.isInteger(i)||i<0)return null;const d=data.daily;const rain=wxValue(d.rain_sum?.[i]),showers=wxValue(d.showers_sum?.[i]);return {code:wxValue(d.weather_code?.[i]),high:wxValue(d.temperature_2m_max?.[i]),low:wxValue(d.temperature_2m_min?.[i]),prob:wxValue(d.precipitation_probability_max?.[i]),rain:rain===null||showers===null?null:rain+showers,snow:wxValue(d.snowfall_sum?.[i])};}
async function wxFetch(key){if(wxPending.has(key))return wxPending.get(key);const task=(async()=>{const [,lat,lon,zone]=trip.weatherLocations[key],params=new URLSearchParams({latitude:String(lat),longitude:String(lon),daily:WX_FIELDS.join(','),current:'temperature_2m,weather_code',timezone:zone,forecast_days:'16',temperature_unit:'celsius',precipitation_unit:'mm'});const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{const response=await fetch('https://api.open-meteo.com/v1/forecast?'+params,{signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(!Array.isArray(data.daily?.time)||!Array.isArray(data.daily?.temperature_2m_max))throw Error('Invalid forecast');const entry={stamp:Date.now(),data};wxSave(key,entry);return entry;}finally{clearTimeout(timer);}})();wxPending.set(key,task);try{return await task;}finally{wxPending.delete(key);}}
function wxUnit(v,u){return v===null?'—':Number(v.toFixed(1)).toString()+u;}

function forecastRow(key,date,showName=true){
 const [name,lat,lon,zone]=trip.weatherLocations[key],row=node('div','wx-row'),heading=node('div','wx-title'),values=node('div','wx-values'),stamp=node('p','fine');
 const zoneName=zone==='Asia/Taipei'?'台灣時間':zone==='America/Phoenix'?'亞利桑那州時間':'美西太平洋時間';
 heading.append(node('strong','',showName?name:date.slice(5).replace('-','/')),external('天氣查詢 ↗',weatherLink(lat,lon,zone),'action'));row.append(heading,values,stamp);
 const now=localDay(new Date(),zone),delta=(Date.parse(date)-Date.parse(now))/86400000,cached=wxCache(key);
 function paint(entry,old){
  const v=wxDaily(entry?.data,date);if(!v)return false;
  values.replaceChildren(node('div','wx-temperature',wxUnit(v.low,'°C')+' ～ '+wxUnit(v.high,'°C')),node('div','wx-condition',wxName(v.code)),node('p','wx-precip','降水機率 '+wxUnit(v.prob,'%')+' ｜ 降雨 '+wxUnit(v.rain,' mm')+' ｜ 降雪 '+wxUnit(v.snow,' cm')));
  const cur=entry.data.current;
  if(date===now&&cur?.time?.slice(0,10)===now&&wxValue(cur.temperature_2m)!==null)values.append(node('p','wx-precip',(old?'上次取得氣溫 ':'目前模型氣溫 ')+wxUnit(cur.temperature_2m,'°C')+' · '+wxName(cur.weather_code)+'（'+cur.time.slice(11,16)+' 當地時間）'));
  stamp.textContent=(old?'上次保存，非最新：':'更新時間：')+new Date(entry.stamp).toLocaleString('zh-TW',{timeZone:zone})+'（'+zoneName+'）';return true;
 }
 const found=cached&&Number.isFinite(cached.stamp)&&paint(cached,delta<0||!navigator.onLine||Date.now()-cached.stamp>=1800000);
 if(delta<0||delta>15){if(!found)stamp.textContent=delta<0?'旅遊日期已過，無已保存預報。':'尚未進入 16 日預報範圍。';return row;}
 if(!navigator.onLine){if(!found)stamp.textContent='離線，尚無此日期預報。';return row;}
 if(found&&Date.now()-cached.stamp<1800000)return row;
 if(!found)stamp.textContent='正在取得當日預報…';
 wxFetch(key).then(entry=>{if(!paint(entry,false)){if(!found)stamp.textContent='暫無該日預報。';else stamp.textContent+='｜未取得新版';}}).catch(()=>{if(!found)stamp.textContent='預報取得失敗，可使用外部查詢。';else stamp.textContent+='｜更新失敗';});return row;
}
function renderWeatherOverview(){
 const root=$('weather-overview-list');root.replaceChildren();const groups=new Map();
 for(const day of trip.days)for(const key of trip.weatherDays[day.day]||[]){if(!groups.has(key))groups.set(key,[]);groups.get(key).push(day);}
 for(const [key,days] of groups){const block=node('details','wx-overview');block.append(node('summary','',trip.weatherLocations[key][0]+' · '+days.map(d=>'D'+d.day).join('／')));for(const d of days)block.append(forecastRow(key,d.date,false));root.append(block);}
}
function weatherCard(d){
 const root=node('article','card day-weather');root.id='day-weather';root.append(node('small','eyebrow','DAILY WEATHER'),node('h2','','當日沿途天氣'),node('p','fine',d.date+'｜各地當地日期'));
 const keys=trip.weatherDays[d.day]||[];
 for(const key of keys)root.append(forecastRow(key,d.date));
 if(!keys.length)root.append(node('p','fine','此日為飛行途中，未安排地面城市預報。'));
 if(keys.some(k=>trip.weatherLocations[k][3]!=='Asia/Taipei'))root.append(external('美國國家氣象局預報與警報 ↗','https://www.weather.gov/','action wx-official'));
 if(keys.some(k=>trip.weatherLocations[k][3]==='Asia/Taipei'))root.append(external('中央氣象署桃園市預報 ↗',weatherLink(0,0,'Asia/Taipei'),'action wx-official'));
 return root;
}

function renderDay(){const d=trip.days[activeDay];const tabBox=$('day-tabs');tabBox.replaceChildren();trip.days.forEach((day,i)=>{const b=node('button','day-tab'+(activeDay===i?' active':''),'DAY '+day.day);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(activeDay===i));b.append(node('small','',day.date.slice(5).replace('-','/')));b.addEventListener('click',()=>{activeDay=i;renderDay();});tabBox.append(b);});
const selected=tabBox.children[activeDay];if(selected){tabBox.scrollLeft=selected.offsetLeft-tabBox.offsetLeft-8;}
const overview=$('day-overview');overview.replaceChildren();const banner=node('div','day-banner');if(d.image)banner.append(photo(d.image));const bc=node('div','banner-copy');bc.append(node('small','eyebrow','DAY '+d.day+' · '+d.date),node('h2','',d.title),node('p','',d.region+'｜'+(d.zone==='Asia/Taipei'?'台灣時間參考':d.day===5||d.day===6?'跨時區：以領隊通知為準':'太平洋時間')));banner.append(bc);overview.append(weatherCard(d),banner);const detail=node('article','card');detail.append(node('h2','','當日路線'),routeDiagram(d.day));const meals=node('div','meal-grid');['早餐','午餐','晚餐'].forEach((label,i)=>{const div=node('div');div.append(node('small','',label),node('strong','',d.meals[i]));meals.append(div);});detail.append(meals);const hotel=node('div','hotel');hotel.append(node('small','','住宿・候選名單'),node('span','',d.hotel));detail.append(hotel);if(d.note)detail.append(node('p','notice',d.note));overview.append(detail);
const list=$('stop-list');list.replaceChildren();d.stops.forEach(id=>{const s=trip.stops[id];const card=node('article','card stop-card');if(s[6])card.append(photo(s[6]));const c=node('div','stop-content');c.append(node('span','tag'+(s[2].includes('未載明')?' pending':''),s[2]),node('h3','',s[0]),node('p','stop-en',s[1]),node('p','',s[3]));const story=node('details','story');story.append(node('summary','','景點故事・歷史文化（展開閱讀）'),node('p','',s[4]),external(s[0]+'・官方／背景資料 ↗',s[5],'story-link'));c.append(story);if(trip.deepHistory?.[id]){const deep=node('details','story');deep.append(node('summary','','延伸歷史・科學時間軸'));for(const [title,body,url] of trip.deepHistory[id]){const item=node('div','visit-item');item.append(node('strong','',title),node('p','',body),external('資料來源 ↗',url,'story-link'));deep.append(item);}c.append(deep);}const tips=trip.highlights?.[id];if(tips){const guide=node('div','visit-guide');if(tips.photo){const p=node('div','visit-item');p.append(node('strong','','必拍點'),node('p','',tips.photo));guide.append(p);}if(tips.brands){const p=node('div','visit-item');p.append(node('strong','','推薦品牌・購物重點'),node('p','',tips.brands));guide.append(p);}if(tips.food){const p=node('div','visit-item');p.append(node('strong','','甜點／飲料／小吃'),node('p','',tips.food));guide.append(p);}if(tips.source)guide.append(external((tips.sourceLabel||'景點官方資訊')+' ↗',tips.source,'story-link'));if(tips.foodSource)guide.append(external((tips.foodLabel||'餐飲官方資訊')+' ↗',tips.foodSource,'story-link'));c.append(guide);}if(id==='universal'&&trip.universalGuide){const rides=node('details','story');rides.append(node('summary','','環球影城人氣設施・展開攻略'));trip.universalGuide.forEach(([title,desc])=>{const item=node('div','visit-item');item.append(node('strong','',title),node('p','',desc));rides.append(item);});rides.append(node('p','fine','團體預計 11:00–17:00，依當天營業及排隊狀況、個人狀況選擇；不保證能完成全部設施。'),external('環球影城官方網站 ↗','https://www.universalstudioshollywood.com/web/en/us','story-link'),external('園方安全與無障礙指南 ↗','https://www.universalstudioshollywood.com/contentdata/ush/en/us/files/documents/universal_riders_guide.pdf','story-link'));c.append(rides);}c.append(external('Google Maps 地點 ↗',map(s[1])));card.append(c);list.append(card);});if(!d.stops.length)list.append(node('p','notice','此日為飛行／返抵台灣，未列額外景點。'));}
function renderShopping(){const root=$('shopping-list');root.replaceChildren();for(const s of trip.shopping||[]){const item=node('article','shopping-item');item.append(node('small','eyebrow',s.day),node('h3','',s.name),node('span','tag'+(s.included?'':' pending'),(s.included?'原訂行程｜':'額外參考｜')+s.kind),node('p','fine',s.address));const dist=node('div','shopping-distance');dist.append(node('strong','',s.distance),node('span','','起點：'+s.originLabel));item.append(dist,node('p','',s.desc));const links=node('div','shop-links');const route='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(s.origin)+'&destination='+encodeURIComponent(s.address)+'&travelmode='+encodeURIComponent(s.mode);links.append(external('Google Maps 路線 ↗',s.originLabel.includes('當日安排的 Outlet')?map(s.address):route),external('官方網站 ↗',s.official));if(s.brandSource)links.append(external('品牌名錄 ↗',s.brandSource,'story-link'));if(s.distanceSource)links.append(external('距離參考來源 ↗',s.distanceSource,'story-link'));item.append(links);root.append(item);}}
updateHome();renderDay();renderShopping();
// 匯率僅使用公開參考值，手動輸入可在離線時使用。
const STORE='usa-travel-v1';const defaultChecks=[
['證件與入境','確認護照有效期限及入境文件'],['證件與入境','確認適用 ESTA 或簽證與核准狀態'],['證件與入境','備妥機票、旅遊保險與行前說明會資料'],['行李與衣物','確認航空公司實際行李額度'],['行李與衣物','準備保暖外套、防滑鞋、帽子及手套'],['行李與衣物','準備洋蔥式穿搭、常用個人用品'],['電子設備','確認手機漫遊／SIM 相容性'],['電子設備','準備充電線、美規插座及相容電壓充電器'],['電子設備','確認行動電源航空攜帶規定'],['出發前','確認集合時間、地點、領隊聯絡方式'],['出發前','確認飯店地址與緊急聯絡資訊'],['出發前','備妥少量美元及付款卡片'],['出發前','查看峽谷及國家公園冬季天候與官方公告']];
function defaultState(){return {checks:defaultChecks.map(([group,text],i)=>({id:'c'+i,group,text,done:false})),rate:null,rateDate:''};}
function readStore(){try{const saved=JSON.parse(localStorage.getItem(STORE));if(saved&&Array.isArray(saved.checks))return {checks:saved.checks.filter(x=>x&&typeof x.text==='string'),rate:Number.isFinite(saved.rate)&&saved.rate>0?saved.rate:null,rateDate:String(saved.rateDate||'')};}catch{}return defaultState();}
const state=readStore();function save(){try{localStorage.setItem(STORE,JSON.stringify(state));return true;}catch{return false;}}
const money=(n,c)=>new Intl.NumberFormat('zh-TW',{style:'currency',currency:c,maximumFractionDigits:c==='TWD'?0:2}).format(n);
function numberInput(id){return $(id).value.trim()===''?NaN:Number($(id).value);}
function fx(){bill();refreshSale();}
if(state.rate){$('fx-rate').value=state.rate;$('fx-status').textContent='上次設定 · '+state.rateDate;}
let rateEdit=0;
async function refreshRate(){const b=$('fx-refresh'),edit=rateEdit;b.disabled=true;$('fx-status').textContent='查詢參考匯率中…';try{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);let res;try{res=await fetch('https://api.frankfurter.dev/v2/rate/USD/TWD',{signal:controller.signal});}finally{clearTimeout(timer);}if(!res.ok)throw Error('HTTP');const data=await res.json();const r=Number(data.rate);if(!Number.isFinite(r)||r<=0)throw Error('rate');if(edit!==rateEdit)return;state.rate=r;state.rateDate=String(data.date||'未提供日期');$('fx-rate').value=r.toFixed(4);$('fx-status').textContent='Frankfurter · '+state.rateDate;save();fx();}catch{if(edit===rateEdit)$('fx-status').textContent=state.rate?'更新失敗，保留上次設定（'+state.rateDate+'）':'無法讀取，請手動輸入參考匯率';}finally{b.disabled=false;}}
$('fx-refresh').addEventListener('click',refreshRate);$('fx-rate').addEventListener('input',()=>{rateEdit++;const v=numberInput('fx-rate');state.rate=Number.isFinite(v)&&v>0?v:null;state.rateDate='手動設定';save();$('fx-status').textContent='手動設定 · 非即時報價';fx();});fx();refreshRate();
const units={fc:[x=>(x-32)*5/9,'°C'],cf:[x=>x*9/5+32,'°F'],mk:[x=>x*1.609344,'km'],km:[x=>x/1.609344,'mi'],lk:[x=>x*.45359237,'kg'],kl:[x=>x/.45359237,'lb'],om:[x=>x*29.5735295625,'mL'],mo:[x=>x/29.5735295625,'fl oz']};
function unit(){const x=numberInput('unit-number'),[f,s]=units[$('unit-kind').value];$('unit-out').textContent=Number.isFinite(x)?f(x).toLocaleString('zh-TW',{maximumFractionDigits:3})+' '+s:'—';}
['unit-kind','unit-number'].forEach(id=>$(id).addEventListener('input',unit));unit();
function bill(){const a=numberInput('bill'),t=numberInput('tax'),p=numberInput('tip'),rate=numberInput('fx-rate');$('bill-twd').textContent='';if(![a,t,p].every(x=>Number.isFinite(x)&&x>=0)||t>100||p>100){$('bill-out').textContent='—';$('bill-detail').textContent='請輸入有效金額與百分比';return;}if(!Number.isFinite(rate)||rate<=0){$('bill-out').textContent='—';$('bill-detail').textContent='請先設定有效匯率';return;}const round=n=>Math.round((n+Number.EPSILON)*100)/100,tax=round(a*t/100),tip=round(a*p/100),total=round(a+tax+tip),twd=n=>'NT$'+Math.round(n*rate).toLocaleString('zh-TW');$('bill-out').textContent=twd(total);$('bill-detail').textContent='稅額 '+twd(tax)+' · 小費 '+twd(tip);}
['bill','tax','tip'].forEach(id=>$(id).addEventListener('input',bill));bill();
const clocks=[['台灣','Asia/Taipei'],['加州・舊金山／洛杉磯','America/Los_Angeles'],['內華達州・拉斯維加斯','America/Los_Angeles'],['亞利桑那州・佩姬鎮','America/Phoenix']].map(([name,zone])=>{const n=node('div'),time=node('strong'),date=node('span');n.append(node('small','',name),time,date);$('clocks').append(n);return{time,date,zone};});
function clockUpdate(){const n=new Date();clocks.forEach(({time,date,zone})=>{time.textContent=clockFormat(zone).format(n);date.textContent=dateFormat(zone).format(n);});}
clockUpdate();setInterval(()=>{clockUpdate();updateHome();},30000);

const phrases=[
['入境與機場','We’re here on vacation.','我們是來度假的。'],['入境與機場','We’re traveling with a tour group.','我們跟旅行團一起旅行。'],['入境與機場','Where is baggage claim?','行李提領處在哪裡？'],['飯店','We have a reservation under this name.','我們用這個名字訂了房。'],['飯店','Could we leave our bags here until check-in?','可以先寄放行李到入住時間嗎？'],['飯店','What time is breakfast?','早餐幾點開始？'],['餐廳','Could we get a table, please?','請問可以幫我們安排座位嗎？'],['餐廳','Could you check on our order?','可以幫我們確認餐點進度嗎？'],['餐廳','Could we get the check, please?','可以請你幫我們結帳嗎？'],['交通與問路','Where’s the restroom?','洗手間在哪裡？'],['交通與問路','How do we get to this address?','我們怎麼到這個地址？'],['需要協助','Could you say that again, a little more slowly?','可以請你再說一次，稍微慢一點嗎？'],['需要協助','I need some help.','我需要協助。']];
let currentPhrase='';
phrases.forEach(([g,en,zh],i)=>{if(i===0||phrases[i-1][0]!==g)$('phrases').append(node('h3','phrase-group',g));const b=node('button','phrase-btn');b.type='button';b.append(node('strong','',en),node('small','',zh));b.addEventListener('click',()=>{currentPhrase=en;$('phrase-en').textContent=en;$('phrase-zh').textContent=zh;$('copy-status').textContent='';$('phrase-dialog').showModal();});$('phrases').append(b);});
$('phrase-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(currentPhrase);$('copy-status').textContent='已複製英文';}catch{$('copy-status').textContent='請長按英文句子手動複製';}});$('phrase-dialog').addEventListener('click',e=>{if(e.target===$('phrase-dialog'))$('phrase-dialog').close();});
// V1.6.1：取消清單介面；保留既有 STORE、readStore、save 及 checks 資料，不刪除本機紀錄。

const saleRates={"barstow":8.75,"vegas":8.375,"sf":8.625,"carmel":9.25,"la":10.25,"commerce":11.25,"custom":null};
function saleCalc(price,first,extra,tax,rate){
 if(![price,first,extra,tax].every(Number.isFinite)||price<0||first<0||first>100||extra<0||extra>100||tax<0||tax>100)return null;
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const net=round(price*(1-first/100)*(1-extra/100)),taxAmount=round(net*tax/100),total=round(net+taxAmount);
 return {net,taxAmount,total,off:100*(1-(1-first/100)*(1-extra/100)),twd:Number.isFinite(rate)&&rate>0?Math.round(total*rate):null};
}
function refreshSale(){const rate=numberInput('fx-rate'),v=saleCalc(numberInput('sale-price'),numberInput('sale-first'),numberInput('sale-extra'),numberInput('sale-tax'),rate);$('sale-twd').textContent='';if(!v){$('sale-usd').textContent='—';$('sale-detail').textContent='請輸入有效金額及百分比';return;}if(v.twd===null){$('sale-usd').textContent='—';$('sale-detail').textContent='請先於上方設定有效匯率';return;}const twd=n=>'NT$'+Math.round(n*rate).toLocaleString('zh-TW');$('sale-usd').textContent=twd(v.total);$('sale-detail').textContent='折後未稅 '+twd(v.net)+'｜稅額 '+twd(v.taxAmount)+'｜實際折扣 '+v.off.toFixed(1)+'% OFF';}
$('bill-place').addEventListener('change',()=>{const r=saleRates[$('bill-place').value];$('tax').value=r===null?'':r;bill();});$('tax').addEventListener('input',()=>{$('bill-place').value='custom';});
$('sale-place').addEventListener('change',()=>{const rate=saleRates[$('sale-place').value];$('sale-tax').value=rate===null?'':rate;refreshSale();});
$('sale-tax').addEventListener('input',()=>{$('sale-place').value='custom';refreshSale();});
['sale-price','sale-first','sale-extra','fx-rate'].forEach(id=>$(id).addEventListener('input',refreshSale));$('fx-refresh').addEventListener('click',()=>{setTimeout(refreshSale,300);});
refreshSale();
for(const [where,en,zh,phrase,translation,url] of trip.foodGuide||[]){const item=node('article','visit-item');item.append(node('small','eyebrow',where),node('h3','food-title',en+'｜'+zh),node('p','',phrase),node('p','fine',translation));if(url)item.append(external('菜單／介紹 ↗',url,'story-link'));$('food-items').append(item);}
// V1.6.1：美西專屬離線管理，不清除 localStorage 或其他網站的快取。
const SITE_VERSION='V1.6.1';
const SITE_CACHE='cr-usa-travel:offline:v161';
const SITE_SCOPE=new URL('./',location.href).href;
const SITE_FILES=['./','./index.html','./styles.css','./app.js','./itinerary.js','./manifest.webmanifest','./assets/app-icon.svg',...Object.values(trip.photos).map(p=>'./'+p.src)];
let updateBusy=false;
function deadline(p,ms,message){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms);})]).finally(()=>clearTimeout(timer));}
function cacheStatus(text){$('site-cache-status').textContent=text;$('offline-status').textContent=text;$('home-offline').textContent=text;}
function updateMessage(text){$('site-update-message').textContent=text;}
async function siteRegistration(){const sw=navigator.serviceWorker;let reg=await sw.getRegistration(SITE_SCOPE);if(reg?.scope!==SITE_SCOPE)reg=null;if(!reg){reg=await sw.register('./sw.js',{scope:'./',updateViaCache:'none'});}if(reg.scope!==SITE_SCOPE)throw Error('網站離線範圍不符');return reg;}
function supportedOffline(){return 'serviceWorker' in navigator&&'caches' in window;}
async function inspectOffline(){if(!supportedOffline()){cacheStatus('此瀏覽器不支援離線快取');return false;}try{if(!await caches.has(SITE_CACHE)){cacheStatus('離線資料尚未完成');return false;}const cache=await caches.open(SITE_CACHE);const found=await Promise.all(SITE_FILES.map(p=>cache.match(new URL(p,SITE_SCOPE).href)));const complete=found.every(Boolean);cacheStatus(complete?'離線快取完成':'離線資料未完整');return complete;}catch{cacheStatus('無法檢查離線資料');return false;}}
function waitInstalled(worker){if(!worker)return Promise.resolve();return deadline(new Promise((resolve,reject)=>{const done=()=>{if(['installed','activating','activated'].includes(worker.state)){worker.removeEventListener('statechange',done);resolve();}else if(worker.state==='redundant'){worker.removeEventListener('statechange',done);reject(Error('新版下載失敗'));}};worker.addEventListener('statechange',done);done();}),45000,'下載尚未完成，請保持連網再檢查');}
function workerRequest(worker,type){if(!worker)return Promise.reject(Error('離線服務尚未啟用'));let channel;return deadline(new Promise((resolve,reject)=>{channel=new MessageChannel();channel.port1.onmessage=e=>{const data=e.data||{};data.ok?resolve(data):reject(Error(data.error||'離線更新失敗'));};worker.postMessage({type},[channel.port2]);}),45000,'離線服務未回應，請重新開啟網站再試').finally(()=>channel?.port1.close());}
async function activateWaiting(reg){if(!reg.waiting)return false;const waiting=reg.waiting;updateMessage('新版已下載，正在啟用…');const changed=new Promise((resolve)=>{const cb=()=>{if(navigator.serviceWorker.controller){navigator.serviceWorker.removeEventListener('controllerchange',cb);resolve();}};navigator.serviceWorker.addEventListener('controllerchange',cb);});waiting.postMessage({type:'ACTIVATE_UPDATE'});await deadline(changed,15000,'新版已下載，請關閉本站所有頁籤後重新開啟');location.reload();return true;}
async function manageUpdate(rebuild){if(updateBusy)return;if(!navigator.onLine){updateMessage('目前離線，請連網後再操作。');return;}if(!supportedOffline()){updateMessage('此瀏覽器不支援離線更新。');return;}if(rebuild&&!confirm('重新下載美西網站的離線資料？已保存的清單、匯率及其他網站資料不會刪除。'))return;
 updateBusy=true;$('site-check-update').disabled=true;$('site-rebuild-cache').disabled=true;
 try{const reg=await siteRegistration();updateMessage('正在檢查網站版本…');await deadline(reg.update(),20000,'無法完成版本檢查，請稍後再試');if(reg.installing)await waitInstalled(reg.installing);if(await activateWaiting(reg))return;
 const active=reg.active||navigator.serviceWorker.controller;if(!active)throw Error('離線服務尚未啟用，請重新開啟網站');
 const info=await workerRequest(active,'GET_VERSION');if(info.version!==SITE_VERSION){updateMessage('新版已啟用，重新載入網站…');location.reload();return;}
 if(rebuild){updateMessage('正在重新下載本站資料…');await workerRequest(active,'REBUILD_OFFLINE');}
 let ready=await inspectOffline();if(!ready&&!rebuild){updateMessage('目前版本離線資料不完整，正在補齊…');await workerRequest(active,'REBUILD_OFFLINE');ready=await inspectOffline();}
 updateMessage(ready?(rebuild?'重新下載完成；行前清單與匯率已保留。':'目前已是最新版本，離線資料完整。'):'離線資料未完整，請保持連網再試。');
 }catch(e){updateMessage((e.message||'更新未完成')+'。不會清除行前清單或匯率。');await inspectOffline();}finally{updateBusy=false;$('site-check-update').disabled=false;$('site-rebuild-cache').disabled=false;}
}
$('site-current-version').textContent=SITE_VERSION;$('site-version-label').textContent=SITE_VERSION;
$('site-update-open').addEventListener('click',()=>{$('site-update-dialog').showModal();inspectOffline();});
$('site-check-update').addEventListener('click',()=>manageUpdate(false));
$('site-rebuild-cache').addEventListener('click',()=>manageUpdate(true));
async function offlineReady(){if(!supportedOffline()){cacheStatus('此瀏覽器不支援離線快取');return;}try{const reg=await siteRegistration();await inspectOffline();const observe=w=>{if(w)w.addEventListener('statechange',()=>{inspectOffline();if(w.state==='installed'&&reg.waiting&&!updateBusy)updateMessage('有新版本待啟用，請點選「檢查並更新網站」。');});};observe(reg.installing);reg.addEventListener('updatefound',()=>observe(reg.installing));navigator.serviceWorker.addEventListener('controllerchange',()=>inspectOffline());if(navigator.onLine){reg.update().catch(()=>{});} }catch{await inspectOffline();}}
offlineReady();
