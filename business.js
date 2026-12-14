'use strict';
const bizKey='almumin-business-v1';
let biz={products:[],customers:[],payments:[],verified:[],newBills:[]};
try { const saved=JSON.parse(localStorage.getItem(bizKey)); if(saved) biz={...biz,...saved}; } catch(e){console.error(e)}
let bills=[], page='dashboard';
const norm=s=>String(s||'').trim().toLowerCase();
const customerKey=p=>norm(p.gstin)?'gst:'+norm(p.gstin):'name:'+norm(p.customer);
const total=b=>Math.round(paisa(b.payload.rows.reduce((s,r)=>s+lineCalc(r).gross,0)));
const paid=b=>paisa(biz.payments.filter(p=>p.bill===b.id).reduce((s,p)=>s+Number(p.amount),0));

const due=b=>paisa(total(b)-paid(b));
const persist=()=>localStorage.setItem(bizKey,JSON.stringify(biz));
let businessRevision=null, businessReady=false, businessBusy=false;
const businessTable=()=>db.from('billing_business_state');
const paymentState=()=>({payments:biz.payments,verified:biz.verified,newBills:biz.newBills});
function applyPaymentState(data){for(const k of ['payments','verified','newBills']){if(!Array.isArray(data[k]))throw Error('Invalid cloud business data');}Object.assign(biz,data);persist();}
async function loadPaymentState(){
 const row=checked(await businessTable().select('revision,data').eq('id',1).maybeSingle());
 if(!row){businessReady=false;throw Error('Cloud payment data not initialized. Open Dashboard on original laptop and initialize first.');}
 applyPaymentState(row.data);businessRevision=row.revision;businessReady=true;
}
async function initializePaymentState(){
 if(!confirm('Initialize cloud payment history from THIS browser? Use only the original laptop after backing up business data.'))return;
 const data=paymentState(), revision=crypto.randomUUID();
 checked(await businessTable().insert({id:1,revision,data}));await loadPaymentState();
}
async function savePaymentState(){
 if(!businessReady)throw Error('Cloud payment data unavailable');
 const revision=crypto.randomUUID();
 try{const rows=checked(await businessTable().update({revision,data:paymentState()}).eq('id',1).eq('revision',businessRevision).select('revision'));if(rows.length!==1)throw Error('Payment data changed on another device. Retry after refresh.');businessRevision=revision;persist();}
 catch(e){businessReady=false;try{await loadPaymentState();}catch(_){}throw e;}
}
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const dateOK=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d<=today();
const dateOrder=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.id.localeCompare(b.id);
function paymentRows(list,from='',to=''){const byId=new Map(list.map(b=>[b.id,b]));return grid(['Payment Date','Invoice','Customer','Received','Mode','Remarks','Action'],biz.payments.filter(p=>byId.has(p.bill)&&(!from||p.date>=from)&&(!to||p.date&&p.date<=to)).sort(dateOrder).map(p=>[esc(p.date||'Date not recorded'),esc(byId.get(p.bill).number),esc(byId.get(p.bill).payload.customer),cash(p.amount),esc(p.mode),esc(p.remarks),btn('Edit','editpay:'+p.id)+' '+btn('Delete','reverse:'+p.id)]));}
function summary(list){const t=paisa(list.reduce((s,b)=>s+total(b),0)),r=paisa(list.reduce((s,b)=>s+paid(b),0));return `<div class="bizcards">${[['Total Bill Amount',t],['Received Amount',r],['Pending Amount',paisa(t-r)]].map(([k,v])=>`<div><small>${k}</small><strong>${cash(v)}</strong></div>`).join('')}</div>`;}
const cash=n=>money(n);
const btn=(label,action)=>`<button type="button" data-act="${esc(action)}">${label}</button>`;
const options=(items)=>items.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
const grid=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const customerFields=['customer','gstin','address','mobile','email','supply'];
let mastersReady=false;
const masterTable=()=>db.from('billing_master_records');
function customers(){return biz.customers;}
function ledgerCustomers(){const m=new Map(bills.map(b=>[customerKey(b.payload),{...b.payload,key:customerKey(b.payload)}]));for(const c of customers())m.set(c.key,c);return [...m.values()];}
function customerRecord(p){return Object.fromEntries(customerFields.map(k=>[k,String(p[k]||'').trim()]));}
async function masterRows(){let rows=[],cursor;for(;;){let q=masterTable().select('kind,key,data,deleted').order('key').order('kind').range(rows.length,rows.length+99);const r=checked(await q);rows.push(...r);if(r.length<100)return rows;}}
async function putMaster(kind,key,data,deleted=false,ignore=false){checked(await masterTable().upsert({kind,key,data,deleted},{onConflict:'kind,key',ignoreDuplicates:ignore}));}
// Import only new descriptions; retain existing and deliberately deleted master records.
function invoiceProductCandidates(invoices, masterRecords){
 const known=new Set(masterRecords.filter(r=>r.kind==='product').flatMap(r=>[norm(r.key),norm(r.data?.name)]));
 const found=new Map();let skipped=0;
 const sorted=invoices.filter(b=>b.status==='saved').slice().sort((a,b)=>String(b.payload?.date||'').localeCompare(String(a.payload?.date||''))||compareInvoiceNumbers(a,b));
 for(const b of sorted)for(const r of (Array.isArray(b.payload?.rows)?b.payload.rows:[])){
  const name=String(r.desc??'').trim(),hsn=String(r.hsn??'').trim(),price=Number(r.rate),key=norm(name);
  if(!key||!hsn||r.rate==null||String(r.rate).trim()===''||!Number.isFinite(price)||price<0){skipped++;continue;}
  if(!known.has(key)&&!found.has(key))found.set(key,{name,hsn,price});
 }
 return {found,skipped};
}
async function importInvoiceProducts(){
 if(businessBusy)return;businessBusy=true;
 try{
  if(!mastersReady)throw Error('Master unavailable. Refresh and sign in again.');
  await refreshBusinessInvoices();
  const {found,skipped}=invoiceProductCandidates(bills,await masterRows());
  if(!found.size){alert('No new valid products found. Existing and deleted products are retained. Invalid rows skipped: '+skipped);return;}
  if(!confirm('Import '+found.size+' new products from saved invoices? Existing and deleted products will not be changed. Invalid rows skipped: '+skipped))return;
  const entries=[...found].map(([key,data])=>({kind:'product',key,data,deleted:false}));
  let added=0;
  try{for(let i=0;i<entries.length;i+=100){const rows=checked(await masterTable().upsert(entries.slice(i,i+100),{onConflict:'kind,key',ignoreDuplicates:true}).select('key'));added+=rows.length;}}
  catch(e){throw Error('Import stopped after '+added+' confirmed additions. Retry safely after refresh: '+e.message);}
  await loadMasters();if(page==='products'&&!$('businessPanel').hidden)renderBusiness();
  alert(added+' products imported into cloud. Existing records retained.');
 }catch(e){alert(e.message);}finally{businessBusy=false;}
}
async function loadMasters(){const rows=await masterRows();biz.customers=rows.filter(r=>r.kind==='customer'&&!r.deleted).map(r=>({...r.data,key:r.key}));biz.products=rows.filter(r=>r.kind==='product'&&!r.deleted).map(r=>({...r.data,id:r.key}));persist();refreshChoices();}
async function initializeMasters(){const rows=await masterRows();if(!rows.some(r=>r.kind==='meta'&&r.key==='initialized')){const existing=new Map();for(const b of bills){const p=b.payload;if(norm(p.customer)&&!existing.has(customerKey(p)))existing.set(customerKey(p),customerRecord(p));}for(const c of biz.customers)if(norm(c.customer))existing.set(customerKey(c),customerRecord(c));for(const [key,data] of existing)await putMaster('customer',key,data,false,true);for(const p of biz.products)await putMaster('product',norm(p.name),{name:p.name,hsn:p.hsn,price:Number(p.price)},false,true);await putMaster('meta','initialized',{},false,true);}await loadMasters();mastersReady=true;}
async function ensureCustomer(p){if(!norm(p.customer))return;if(!mastersReady)throw Error('Customer Master not loaded. Reload before saving.');await putMaster('customer',customerKey(p),customerRecord(p),false,true);await loadMasters();}
function refreshChoices(){ $('productChoices').innerHTML=options(biz.products.map(p=>[p.name,p.hsn])); $('customerChoices').innerHTML=options(customers().map(c=>[c.customer,c.gstin||''])); const cs=$('customerPick');if(cs)cs.innerHTML='<option value="">Choose customer…</option>'+options(customers().map(c=>[c.key,c.customer+(c.gstin?' — '+c.gstin:'')]));document.querySelectorAll('.productPick').forEach(x=>x.innerHTML='<option value="">Choose product…</option>'+options(biz.products.map(p=>[p.id,p.name]))); }
async function refreshBusinessInvoices(){ bills=(await readAll('id,number,status,payload,updated_at')).filter(b=>b.status==='saved'); if(mastersReady)await loadMasters(); refreshChoices(); }
async function showBusiness(p){page=p;$('businessPanel').hidden=false;$('billingMain').hidden=true;$('businessPanel').innerHTML='<p>Loading saved invoices…</p>';try{await refreshBusinessInvoices();try{await loadPaymentState();}catch(e){if(!e.message.startsWith('Cloud payment data not initialized'))throw e; $('businessPanel').textContent=e.message;const b=document.createElement('button');b.textContent='Initialize from original laptop';b.onclick=async()=>{try{await initializePaymentState();if(businessReady)await showBusiness(p);}catch(err){alert(err.message);}};$('businessPanel').append(b);return;}renderBusiness();}catch(e){$('businessPanel').textContent='Unable to load cloud invoices: '+e.message;} }
function showBilling(){ $('businessPanel').hidden=true;$('billingMain').hidden=false; }
function billRows(list){return grid(['Invoice / date','Customer','Total','Received','Pending','Status'],list.map(b=>[`${esc(b.number)}<br>${esc(b.payload.date)}`,esc(b.payload.customer),cash(total(b)),cash(paid(b)),cash(due(b)),due(b)===0?'Paid':paid(b)>0?'Partial':'Unpaid']));}
const monthlyNames=['April','May','June','July','August','September','October','November','December','January','February','March'];
const fiscalYear=d=>Number(d.slice(0,4))-(Number(d.slice(5,7))<4?1:0);
let monthlyYear=fiscalYear(today());
function monthlyData(list,year){
 const rows=monthlyNames.map(name=>({name,billing:0,received:0,pending:0}));
 for(const b of list){const d=String(b.payload.date||'');if(!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(d)||fiscalYear(d)!==year)continue;const r=rows[(Number(d.slice(5,7))+8)%12];r.billing+=Math.round(total(b)*100);r.received+=Math.round(paid(b)*100);}
 return rows.map(r=>({...r,billing:r.billing/100,received:r.received/100,pending:(r.billing-r.received)/100}));
}
function monthlyGraph(rows){
 const max=Math.max(1,...rows.map(r=>r.billing)),raw=max/5,power=10**Math.floor(Math.log10(raw)),step=power*([1,2,2.5,5,10].find(n=>n*power>=raw)||10),top=step*5;
 const x=i=>104+i*62,y=v=>290-v/top*230;
 const ticks=Array.from({length:6},(_,i)=>{const v=i*step;return `<path class="monthly-grid" d="M73 ${y(v)} H850"/><path d="M67 ${y(v)} H73"/><text x="62" y="${y(v)+4}" text-anchor="end">${esc(v.toLocaleString('en-IN',{maximumFractionDigits:2}))}</text>`;}).join('');
 return `<div class="monthly-chart-scroll"><svg class="monthly-chart" viewBox="0 0 890 350" role="img" aria-label="Monthly sales bar and line graph in rupees"><g fill="none" stroke="currentColor">${ticks}${rows.map((r,i)=>`<rect class="monthly-bar" x="${x(i)-19}" y="${y(r.billing)}" width="38" height="${290-y(r.billing)}" rx="2"><title>${r.name}: ${cash(r.billing)}</title></rect><path d="M${x(i)} 290 v5"/><text x="${x(i)}" y="310" text-anchor="middle">${r.name.slice(0,3)}</text>`).join('')}<polyline class="monthly-trend" points="${rows.map((r,i)=>`${x(i)},${y(r.billing)}`).join(' ')}"/>${rows.map((r,i)=>`<circle class="monthly-point" cx="${x(i)}" cy="${y(r.billing)}" r="4"><title>${r.name}: ${cash(r.billing)}</title></circle>`).join('')}<path stroke-width="2" d="M73 290 V32 M73 290 H866"/><path fill="currentColor" d="M67 43 L73 29 L79 43 Z M855 284 L869 290 L855 296 Z"/><text x="73" y="20" text-anchor="middle">Y</text><text x="875" y="278">X</text><text transform="translate(14 175) rotate(-90)" text-anchor="middle">Total Sales Amount (₹)</text><text x="460" y="340" text-anchor="middle">Months</text></g></svg></div><div class="monthly-legend"><span>■ Monthly Sales</span><span>● Sales Trend</span></div>`;
}
function monthlyDashboard(){
 const years=[...new Set([fiscalYear(today()),monthlyYear,...bills.map(b=>String(b.payload.date||'')).filter(d=>/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(d)).map(fiscalYear)])].sort((a,b)=>b-a);
 const rows=monthlyData(bills,monthlyYear),sum=k=>paisa(rows.reduce((s,r)=>s+r[k],0));
 return `<section class="monthly-section"><div class="monthly-heading"><h3>Monthly Billing Summary</h3><label>Financial Year<select id="monthlyYear">${years.map(y=>`<option value="${y}" ${y===monthlyYear?'selected':''}>${y}–${String(y+1).slice(-2)}</option>`).join('')}</select></label></div><p class="hint">Payments are grouped by invoice month; actual payment dates remain in Payment Reports.</p><div class="scroll monthly-table"><table><thead><tr>${['Sr. No.','Months','Total Billing','Total Received Payment','Total Pending Amount'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td>${r.name}</td><td>${cash(r.billing)}</td><td>${cash(r.received)}</td><td>${cash(r.pending)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="2">Total</th>${['billing','received','pending'].map(k=>`<th>${cash(sum(k))}</th>`).join('')}</tr></tfoot></table></div></section><section class="monthly-section"><h3>Monthly Sales Performance</h3>${monthlyGraph(rows)}</section>`;
}

function renderBusiness(){const el=$('businessPanel');const previousCustomer=$('bizCustomer')?.value;let html=`<h2>${({dashboard:'Business Dashboard',ledger:'Customer Ledger',payments:'Receive Payment',old:'Update Old Payments',products:'Product Master',customers:'Customer Master',outstanding:'Outstanding Payments',reports:'Sales Reports'})[page]}</h2><p class="hint">Invoices and masters: secure cloud. Payment records: secure cloud. Refresh to load latest changes.</p>`;const sum=(a,f)=>paisa(a.reduce((s,b)=>s+f(b),0));
if(page==='dashboard')html+=summary(bills)+monthlyDashboard();
if(page==='products'){html+=`<form id="productForm" class="fields"><input type="hidden" name="id"><label>Description<input name="name" required></label><label>HSN/SAC<input name="hsn" required></label><label>MRP / Rate ₹<input name="price" type="number" min="0" step="0.01" required></label><button>Save Product</button></form><p>${btn('Import Products from Saved Invoices','importproducts')}</p>`+grid(['Description','HSN/SAC','MRP / Rate ₹','Actions'],biz.products.map(p=>[esc(p.name),esc(p.hsn),cash(p.price),btn('Edit','editp:'+encodeURIComponent(p.id))+' '+btn('Delete','delp:'+encodeURIComponent(p.id))]));}
if(page==='customers'){html+=`<form id="customerForm" class="fields"><input type="hidden" name="originalKey">${['customer','gstin','address','mobile','email','supply'].map(k=>`<label>${k}<input name="${k}" ${k==='customer'?'required':''}></label>`).join('')}<button>Save Customer</button></form>`+grid(['Sr. No.','Customer','GSTIN','Mobile','Action'],customers().map((c,i)=>[i+1,esc(c.customer),esc(c.gstin),esc(c.mobile),btn('Edit','editc:'+encodeURIComponent(c.key))+' '+btn('Delete','delc:'+encodeURIComponent(c.key))]));}
if(page==='ledger'||page==='payments'){html+=`<label>Customer<select id="bizCustomer">${options(ledgerCustomers().map(c=>[c.key,c.customer]))}</select></label><div id="bizDetail"></div>`;}
if(page==='old'){html+=`<p>Record historical payments using the actual payment date. Existing payments are listed below.</p>`+bills.filter(b=>due(b)>0).map(b=>`<form class="oldForm panel" data-id="${esc(b.id)}"><b>${esc(b.number)} — ${esc(b.payload.customer)}</b><p>Pending: ${cash(due(b))}</p><label>Previously received<input name="amount" type="number" min="0.01" max="${due(b)}" step="0.01" required></label><label>Payment date<input name="date" type="date" max="${today()}" required></label><button>Save Payment</button></form>`).join('')+paymentRows(bills);}
if(page==='outstanding')html+=billRows(bills.filter(b=>due(b)>0));
if(page==='reports')html+=`<h3>Invoice report (bill date)</h3><label>From<input id="reportFrom" type="date"></label><label>To<input id="reportTo" type="date"></label><div id="reportRows">${billRows([...bills].sort(compareInvoiceNumbers))}</div><h3>Payment report (payment date)</h3><label>From<input id="payFrom" type="date"></label><label>To<input id="payTo" type="date"></label><div id="payRows">${paymentRows(bills)}</div>`;
el.innerHTML=html;if($('bizCustomer')){ if([...$('bizCustomer').options].some(o=>o.value===previousCustomer)) $('bizCustomer').value=previousCustomer; $('bizCustomer').onchange=renderDetail;renderDetail(); }if($('reportFrom'))for(const id of ['reportFrom','reportTo'])$(id).onchange=()=>{$('reportRows').innerHTML=billRows(bills.filter(b=>(!$('reportFrom').value||b.payload.date>=$('reportFrom').value)&&(!$('reportTo').value||b.payload.date<=$('reportTo').value)).sort(compareInvoiceNumbers));};}
$('businessPanel').addEventListener('change',e=>{if(e.target.id==='monthlyYear'){monthlyYear=Number(e.target.value);renderBusiness();return;}if(['payFrom','payTo'].includes(e.target.id))$('payRows').innerHTML=paymentRows(bills,$('payFrom').value,$('payTo').value);});
function renderDetail(){const k=$('bizCustomer').value,list=bills.filter(b=>customerKey(b.payload)===k).sort((a,b)=>String(a.payload.date).localeCompare(String(b.payload.date))||a.number.localeCompare(b.number));let html=summary(list)+billRows(list);if(page==='ledger')html+=paymentRows(list)+list.map(b=>`<details><summary>${esc(b.number)} — products and payments</summary>${grid(['Product','HSN','Qty','Rate','GST %','Discount %'],b.payload.rows.map(r=>[esc(r.desc),esc(r.hsn),esc(r.qty),cash(num(r.rate)),esc(r.tax),esc(r.disc)]))}${grid(['Date','Amount','Mode','Remarks','Action'],biz.payments.filter(p=>p.bill===b.id).sort(dateOrder).map(p=>[esc(p.date||'Unknown'),cash(p.amount),esc(p.mode),esc(p.remarks),btn('Edit','editpay:'+p.id)+' '+btn('Delete','reverse:'+p.id)]))}</details>`).join('');else html+=`<form id="paymentForm" class="fields"><label>Invoice<select name="bill">${options([['auto','Oldest pending bill first'],...list.filter(b=>due(b)>0).map(b=>[b.id,b.number+' — '+cash(due(b))])])}</select></label><label>Payment date<input name="date" type="date" value="${today()}" max="${today()}" required></label><label>Amount<input name="amount" type="number" min="0.01" step="0.01" required></label><label>Mode<select name="mode"><option>Bank Transfer</option><option>Cash</option><option>UPI</option><option>Cheque</option></select></label><label>Remarks<input name="remarks"></label><button>Save Payment</button></form>`;$('bizDetail').innerHTML=html;}
$('businessPanel').addEventListener('submit',async e=>{e.preventDefault();if(businessBusy)return;businessBusy=true;const f=e.target,d=Object.fromEntries(new FormData(f));try{await loadPaymentState();await refreshBusinessInvoices();if(f.id==='productForm'){if(!mastersReady)throw Error('Master unavailable');const key=norm(d.name);if(!key)throw Error('Enter description');if(biz.products.some(p=>p.id===key&&p.id!==d.id))throw Error('Duplicate product description');await putMaster('product',key,{name:d.name.trim(),hsn:d.hsn,price:Number(d.price)});if(d.id&&d.id!==key)await putMaster('product',d.id,{},true);await loadMasters();}else if(f.id==='customerForm'){if(!mastersReady)throw Error('Master unavailable');const key=customerKey(d);if(!norm(d.customer))throw Error('Enter customer name');if(biz.customers.some(c=>c.key===key&&c.key!==d.originalKey))throw Error('Duplicate customer');if(d.originalKey&&d.originalKey!==key){await putMaster('customer',key,customerRecord(d));await putMaster('customer',d.originalKey,{},true);}else await putMaster('customer',key,customerRecord(d));await loadMasters();}else if(f.classList.contains('oldForm')){const b=bills.find(b=>b.id===f.dataset.id);if(!b||!dateOK(d.date)||!Number.isFinite(Number(d.amount))||Number(d.amount)>due(b)||Number(d.amount)<=0)throw Error('Invalid amount');if(Number(d.amount)>0)biz.payments.push({id:crypto.randomUUID(),bill:b.id,amount:Number(d.amount),date:d.date,mode:'Historical',remarks:''});}else if(f.id==='paymentForm'){if(!dateOK(d.date))throw Error('Enter actual payment date');let n=Math.round(Number(d.amount)*100);const list=bills.filter(b=>customerKey(b.payload)===$('bizCustomer').value&&due(b)>0&&(d.bill==='auto'||b.id===d.bill)).sort((a,b)=>String(a.payload.date).localeCompare(String(b.payload.date))||a.number.localeCompare(b.number));if(!Number.isFinite(n)||n<=0||n>list.reduce((s,b)=>s+Math.round(due(b)*100),0))throw Error('Amount exceeds pending balance');for(const b of list){const a=Math.min(n,Math.round(due(b)*100));if(a){biz.payments.push({...d,id:crypto.randomUUID(),bill:b.id,amount:a/100});n-=a;}}}if(f.id==='paymentForm'||f.classList.contains('oldForm'))await savePaymentState();persist();refreshChoices();renderBusiness();}catch(err){alert(err.message);}finally{businessBusy=false;}});
$('businessPanel').addEventListener('click',async e=>{const a=e.target.closest('[data-act]')?.dataset.act;if(!a)return;const [op,...rest]=a.split(':'),id=rest.join(':');if(op==='importproducts'){await importInvoiceProducts();return;}if(op==='editp'){const p=biz.products.find(p=>p.id===decodeURIComponent(id));for(const k of ['id','name','hsn','price'])$('productForm').elements[k].value=p[k];return;}if(op==='editc'){const c=customers().find(c=>c.key===decodeURIComponent(id));$('customerForm').elements.originalKey.value=c.key;for(const k of ['customer','gstin','address','mobile','email','supply'])$('customerForm').elements[k].value=c[k]||'';return;}if(op==='editpay'){if(businessBusy)return;businessBusy=true;try{await loadPaymentState();await refreshBusinessInvoices();const p=biz.payments.find(p=>p.id===id),b=bills.find(b=>b.id===p?.bill);if(!p||!b)throw Error('Payment not found');const date=prompt('Actual payment date (YYYY-MM-DD)',p.date||'');if(date===null)return;const amount=prompt('Received amount',p.amount);if(amount===null)return;const n=Number(amount);if(!dateOK(date)||!Number.isFinite(n)||n<=0||paisa(n)>paisa(due(b)+Number(p.amount)))throw Error('Invalid date or amount exceeds balance');if(!confirm('Update this payment?'))return;p.date=date;p.amount=paisa(n);await savePaymentState();renderBusiness();}catch(err){alert(err.message);}finally{businessBusy=false;}return;}if(!confirm('Confirm this change?'))return;try{if(op==='delp'||op==='delc'){if(!mastersReady)throw Error('Master unavailable');await putMaster(op==='delp'?'product':'customer',decodeURIComponent(id),{},true);await loadMasters();}}catch(err){alert(err.message);return;}if(op==='reverse'){if(businessBusy)return;businessBusy=true;try{await loadPaymentState();biz.payments=biz.payments.filter(p=>p.id!==id);await savePaymentState();}catch(err){alert(err.message);return;}finally{businessBusy=false;}}persist();refreshChoices();renderBusiness();});
function applyProduct(tr,p){tr.querySelector('.desc').value=p.name;tr.querySelector('.hsn').value=p.hsn;tr.querySelector('.rate').value=p.price;calculate();queueDraftSave();}
function applyCustomer(c){for(const k of customerFields)$(k).value=c[k]||'';calculate();queueDraftSave();}
$('items').addEventListener('change',e=>{const tr=e.target.closest('tr');if(e.target.matches('.productPick')){const p=biz.products.find(p=>p.id===e.target.value);if(p)applyProduct(tr,p);e.target.value='';}else if(e.target.matches('.desc')){const p=biz.products.find(p=>norm(p.name)===norm(e.target.value));if(p)applyProduct(tr,p);}});
$('customerPick').addEventListener('change',e=>{const c=customers().find(c=>c.key===e.target.value);if(c)applyCustomer(c);e.target.value='';});
$('customer').addEventListener('change',()=>{const matches=customers().filter(c=>norm(c.customer)===norm($('customer').value));if(matches.length===1)applyCustomer(matches[0]);});
function attachProductChoices(){ $('items').querySelectorAll('.desc').forEach(x=>{x.setAttribute('list','productChoices');if(!x.parentElement.querySelector('.productPick')){const pick=document.createElement('select');pick.className='productPick';pick.setAttribute('aria-label','Choose product from master');x.after(pick);}});refreshChoices();}
new MutationObserver(attachProductChoices).observe($('items'),{childList:true});
function backupBusiness(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(biz)],{type:'application/json'}));a.download='business-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
async function restoreBusiness(input){input.value='';alert('Cloud payment history cannot be overwritten by local backup. Keep the backup for manual reconciliation.');}
attachProductChoices();
