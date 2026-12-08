// UniHub frontend for the current index.html. All optional DOM elements are guarded.
const DEFAULT_IMAGE='https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80';
const CATEGORIES=['All','Textbooks','Electronics','Dorm Life','Bicycles','Lab & Stationery','Other'];
const state={items:[],category:'All',search:'',sort:'latest',user:{id:'guest',name:'Campus Student'}};
const $=id=>document.getElementById(id);
const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(message,type){
  const host=$('toastContainer');
  if(!host){console.log(message);return;}
  const node=document.createElement('div');
  node.className='toast bg-white border border-slate-200 text-slate-800 px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold';
  node.textContent=message;host.appendChild(node);setTimeout(()=>node.remove(),3500);
}
async function api(url,options){
  const response=await fetch(url,Object.assign({},options||{},{headers:Object.assign({},options&&options.body?{'Content-Type':'application/json'}:{},options&&options.headers||{})}));
  const data=await response.json().catch(()=>({}));
  if(!response.ok||data.success===false)throw new Error(data.message||'Request failed ('+response.status+')');
  return data;
}
function renderCategories(){
  const host=$('categoryPillsContainer');if(!host)return;
  host.innerHTML=CATEGORIES.map(c=>'<button type="button" data-category="'+esc(c)+'" class="inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold shrink-0 '+(state.category===c?'bg-indigo-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200')+'">'+esc(c)+'</button>').join('');
}
async function loadItems(){
  const params=new URLSearchParams();
  if(state.category!=='All')params.set('category',state.category);
  if(state.search.trim())params.set('search',state.search.trim());
  params.set('sort',state.sort);
  try{const data=await api('/api/items?'+params.toString());state.items=Array.isArray(data.items)?data.items:[];renderItems();}
  catch(error){const grid=$('itemsGrid');if(grid)grid.innerHTML='<p class="col-span-full text-center text-rose-600 py-10">Could not load listings: '+esc(error.message)+'</p>';toast(error.message,'error');}
}
function renderItems(){
  const grid=$('itemsGrid');if(!grid)return;
  const empty=$('emptyState');const count=$('itemCountBadge');
  if(count)count.textContent=state.items.length+' item'+(state.items.length===1?'':'s');
  if(!state.items.length){grid.innerHTML=empty?'':'<p class="col-span-full text-center text-slate-500 py-10">No listings yet. Add the first campus listing.</p>';if(empty)empty.classList.remove('hidden');return;}
  if(empty)empty.classList.add('hidden');
  grid.innerHTML=state.items.map(item=>{
    const sold=item.status==='sold',reserved=item.status==='reserved';
    const image=esc(item.images&&item.images[0]||DEFAULT_IMAGE);
    const price=Number(item.price||0);
    const discount=Number(item.originalPrice)>price?Math.round((Number(item.originalPrice)-price)/Number(item.originalPrice)*100):0;
    return '<article class="item-card bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">'+
      '<img src="'+image+'" alt="'+esc(item.title)+'" class="w-full aspect-[4/3] object-cover" loading="lazy" onerror="this.src=\''+DEFAULT_IMAGE+'\'">'+
      '<div class="p-5 flex-1 flex flex-col gap-2"><div class="flex items-center justify-between gap-2"><span class="text-[10px] uppercase font-bold text-indigo-700">'+esc(item.category)+'</span><span class="text-[10px] font-bold '+(sold?'text-rose-600':reserved?'text-amber-600':'text-emerald-600')+'">'+(sold?'SOLD':reserved?'RESERVED':esc(item.condition||'Used'))+'</span></div>'+
      '<h3 class="font-bold text-slate-900">'+esc(item.title)+'</h3><p class="text-xs text-slate-500">'+esc(item.location||'Campus pickup')+'</p>'+
      '<div class="flex items-baseline gap-2"><strong class="text-xl">₹'+price.toLocaleString('en-IN')+'</strong>'+(discount?'<span class="text-xs text-emerald-600">'+discount+'% off</span>':'')+'</div>'+
      '<p class="text-xs text-slate-500 flex-1">'+esc(item.description||'No description provided.')+'</p><div class="flex flex-wrap gap-2 pt-2">'+
      (!sold&&!reserved?'<button type="button" data-action="buy" data-id="'+esc(item.id)+'" class="flex-1 rounded-xl px-3 py-2 text-xs font-bold bg-indigo-600 text-white">Reserve</button>':'<button type="button" disabled class="flex-1 rounded-xl px-3 py-2 text-xs font-bold bg-slate-100 text-slate-400">'+(sold?'Sold':'Reserved')+'</button>')+
      '<button type="button" data-action="sold" data-id="'+esc(item.id)+'" '+(sold||reserved?'disabled':'')+' class="rounded-xl px-3 py-2 text-xs font-bold bg-emerald-50 text-emerald-700">Mark sold</button>'+
      '<button type="button" data-action="delete" data-id="'+esc(item.id)+'" class="rounded-xl px-3 py-2 text-xs font-bold bg-rose-50 text-rose-600">Delete</button></div></div></article>';
  }).join('');
}
async function refreshStats(){
  try{const data=await api('/api/stats');const s=data.stats||{};
    if($('statsActiveListings'))$('statsActiveListings').textContent=(s.activeListings||0)+' Active Listings';
    if($('statsStudents'))$('statsStudents').textContent=(s.verifiedStudents||0)+' Verified Students';
    if($('statsTrades'))$('statsTrades').textContent=(s.tradesCompleted||0)+' Safe Campus Trades';
    if($('statsSavingsBadge'))$('statsSavingsBadge').textContent='₹'+Number(s.totalSavingsInr||0).toLocaleString('en-IN')+' Saved by Students';
  }catch(error){console.warn('Stats unavailable:',error.message);}
}
function openSell(){if($('sellModal'))$('sellModal').classList.remove('hidden');}
function closeSell(){if($('sellModal'))$('sellModal').classList.add('hidden');}
async function submitListing(event){
  event.preventDefault();const form=event.currentTarget;const values=Object.fromEntries(new FormData(form).entries());
  const price=Number(values.price),original=values.originalPrice?Number(values.originalPrice):null;
  if(!Number.isFinite(price)||price<=0)return toast('Enter a valid selling price.','error');
  if(original!==null&&(!Number.isFinite(original)||original<price))return toast('Original price must be at least the selling price.','error');
  const button=form.querySelector('[type="submit"]');if(button){button.disabled=true;button.textContent='Posting…';}
  try{await api('/api/items',{method:'POST',body:JSON.stringify(Object.assign({},values,{price:price,originalPrice:original,sellerId:state.user.id,sellerName:state.user.name,images:values.imageUrl?[values.imageUrl]:[]}))});form.reset();closeSell();toast('Listing posted.');await loadItems();await refreshStats();}
  catch(error){toast(error.message,'error');}
  finally{if(button){button.disabled=false;button.textContent='Post Listing';}}
}
async function updateListing(id,action){
  try{if(action==='delete'){if(!confirm('Delete this listing?'))return;await api('/api/items/'+encodeURIComponent(id),{method:'DELETE'});toast('Listing deleted.');}
  else{await api('/api/items/'+encodeURIComponent(id),{method:'PUT',body:JSON.stringify({status:'sold'})});toast('Listing marked as sold.');}
  await loadItems();await refreshStats();}catch(error){toast(error.message,'error');}
}
function openCheckout(item){
  const modal=$('checkoutModal'),body=$('checkoutModalBody');if(!modal||!body)return toast('Checkout is unavailable.','error');
  body.innerHTML='<div class="space-y-3"><p class="font-bold">'+esc(item.title)+' — ₹'+Number(item.price).toLocaleString('en-IN')+'</p>'+
    '<label class="block text-xs font-semibold">Meetup location<input id="meetupLocation" class="mt-1 w-full rounded-xl border p-2" value="'+esc(item.location||'Campus pickup')+'"></label>'+
    '<label class="block text-xs font-semibold">Preferred meetup time<input id="meetupTime" class="mt-1 w-full rounded-xl border p-2" placeholder="Arrange with seller"></label>'+
    '<div class="flex gap-2"><button id="confirmReserveBtn" class="flex-1 bg-indigo-600 text-white rounded-xl py-2 text-xs font-bold">Confirm reservation</button><button id="cancelReserveBtn" class="bg-slate-100 rounded-xl px-4 py-2 text-xs font-bold">Cancel</button></div>'+
    '<p class="text-[10px] text-slate-500">Demo reservation only. No payment is collected.</p></div>';
  modal.classList.remove('hidden');
  $('cancelReserveBtn').addEventListener('click',()=>modal.classList.add('hidden'));
  $('confirmReserveBtn').addEventListener('click',async()=>{
    const button=$('confirmReserveBtn');button.disabled=true;button.textContent='Saving…';
    try{const result=await api('/api/orders',{method:'POST',body:JSON.stringify({itemId:item.id,buyerId:state.user.id,buyerName:state.user.name,meetupLocation:$('meetupLocation').value,meetupTime:$('meetupTime').value})});modal.classList.add('hidden');toast('Reservation created. Handover PIN: '+result.order.otp);await loadItems();await refreshStats();}
    catch(error){toast(error.message,'error');button.disabled=false;button.textContent='Confirm reservation';}
  });
}
function init(){
  renderCategories();
  $('categoryPillsContainer')?.addEventListener('click',event=>{const b=event.target.closest('[data-category]');if(!b)return;state.category=b.dataset.category;renderCategories();loadItems();});
  $('itemsGrid')?.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b)return;const item=state.items.find(i=>i.id===b.dataset.id);if(!item)return;if(b.dataset.action==='buy')openCheckout(item);else updateListing(item.id,b.dataset.action);});
  $('openSellModalBtn')?.addEventListener('click',openSell);
  $('sellForm')?.addEventListener('submit',submitListing);
  $('sortBy')?.addEventListener('change',event=>{state.sort=event.target.value;loadItems();});
  $('searchInput')?.addEventListener('input',event=>{state.search=event.target.value;clearTimeout(window.__unihubSearchTimer);window.__unihubSearchTimer=setTimeout(loadItems,250);});
  document.querySelectorAll('[data-close-sell]').forEach(b=>b.addEventListener('click',closeSell));
  $('sellModal')?.addEventListener('click',event=>{if(event.target===$('sellModal'))closeSell();});
  $('checkoutModal')?.addEventListener('click',event=>{if(event.target===$('checkoutModal'))$('checkoutModal').classList.add('hidden');});
  loadItems();refreshStats();
}
document.addEventListener('DOMContentLoaded',init);