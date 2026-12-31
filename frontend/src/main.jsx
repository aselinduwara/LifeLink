import React, {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Eye, EyeOff, Mail, LockKeyhole, Activity, ArrowDownRight, ArrowLeft, ArrowRight, Bell, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, ClipboardList, Clock3, Droplet, Heart, HeartHandshake, History, House, LayoutDashboard, LogOut, MapPin, Menu, Plus, Search, ShieldCheck, Users, UserRound, X, Send, SlidersHorizontal, AlertCircle, Map, Hospital, HandHeart, RefreshCw} from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './styles.css'
import {api} from './api'

const roleLabel={admin:'Administrator',staff:'Blood bank staff',requester:'Requester',donor:'Blood donor'}
const titleCase=s=>s?.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())||''
const ref=id=>'LL-'+String(id).slice(0,8).padStart(4,'0')
const dateFormat=s=>s? new Date(s).toLocaleDateString('en-LK',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Colombo'}):'—'
const initials=name=>name?.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()
const today=()=>new Date().toISOString().slice(0,10)
const navItems=[
 ['dashboard','Overview',LayoutDashboard],['requests','Blood requests',ClipboardList],
 ['donors','Donor directory',Users],['invitations','Invitations',HeartHandshake],
 ['donations','Donation history',History],['users','User management',ShieldCheck],
 ['notifications','Notifications',Bell],['profile','My profile',UserRound]
]
function Brand(){return <div className="brand"><span className="brand-mark"><Droplet size={25} fill="currentColor"/><Heart size={11} fill="#a52b43" stroke="#a52b43" className="brand-heart"/></span><span>Life<span className="brand-accent">Link</span><small>DONATION NETWORK</small></span></div>}
function Button({children,icon:Icon,variant='primary',...props}){return <button className={'btn '+variant} {...props}>{Icon&&<Icon size={17}/>} {children}</button>}
function Badge({value}){return <span className={'badge '+value}><span className="status-dot"/>{titleCase(value)}</span>}
function Blood({group}){return <span className="blood-badge"><Droplet size={15} fill="currentColor"/>{group||'—'}</span>}
function Field({label,children,...props}){return <label className="field"><span>{label}</span>{children||<input {...props}/>}</label>}
function Select({options,placeholder,...props}){return <select {...props}>{placeholder&&<option value="">{placeholder}</option>}{options.map(x=><option key={typeof x==='string'?x:x.value} value={typeof x==='string'?x:x.value}>{typeof x==='string'?x:x.label}</option>)}</select>}
function Notice({children,kind='info'}){return <div className={'notice '+kind}><AlertCircle size={19}/><div>{children}</div></div>}
function Empty({title='Nothing to show yet',text='Records will appear here as they become available.',icon:Icon=ClipboardList}){return <div className="empty"><span><Icon size={28}/></span><h3>{title}</h3><p>{text}</p></div>}
function Loading(){return <div className="empty"><span className="spinner"/><p>Loading LifeLink…</p></div>}
function useResource(path,version=0){
  const [state,setState]=useState({data:null,error:'',loading:true})
  useEffect(()=>{let alive=true; if(!path){setState({data:null,error:'',loading:false});return} setState(s=>({...s,loading:true,error:''}));api(path).then(data=>alive&&setState({data,error:'',loading:false})).catch(e=>alive&&setState({data:null,error:e.message,loading:false}));return()=>{alive=false}},[path,version])
  return state
}
function Resource({resource,children}){if(resource.loading&&!resource.data)return <Loading/>;if(resource.error)return <Notice kind="error">{resource.error}</Notice>;return children(resource.data)}
function Modal({title,children,onClose}){const dialog=useRef(null);useEffect(()=>{dialog.current.showModal();return()=>dialog.current?.close()},[]);return <dialog ref={dialog} className="modal" onCancel={onClose} onClick={e=>{if(e.target===dialog.current)onClose()}}><div className="modal-inner"><div className="modal-head"><h2>{title}</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><X/></button></div>{children}</div></dialog>}

function Auth({config,onLogin}){
 const [mode,setMode]=useState('login'),[form,setForm]=useState({name:'',email:'',password:'',role:'donor',district:'',phone:'',blood_group:''}),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const update=e=>setForm(f=>({...f,[e.target.name]:e.target.value}))
 const [show,setShow]=useState(false)
 const [loginRole,setLoginRole]=useState('donor')
 const registering=mode==='register'
 async function submit(e,demoRole){
   e.preventDefault()
   setError('')
   setBusy(true)
   const credentials=demoRole&&config.firebase ? {demoRole} : demoRole
     ? {email:demoRole+'@lifelink.test',password:'LifeLinkDemo123!'}
     : {email:form.email,password:form.password,role:loginRole}
   try{
     const result=await api(registering?'/register':'/login','POST',registering?form:credentials)
     onLogin(result.user)
   }catch(e){setError(e.message)}
   finally{setBusy(false)}
 }
 function switchMode(){
   setMode(registering?'login':'register')
   setForm(f=>({...f,password:''}))
   setShow(false)
   setError('')
 }
 return <main className={registering?"auth-layout registering":"auth-layout"}>
   <aside className="auth-visual">
     <Brand/>
     <div className="auth-message">
       <div className="auth-art" aria-hidden="true">
         <div className="ripple"/>
         <div className="drop"><Heart size={72} fill="white" stroke="white"/></div>
         <span className="bubble first">A+</span>
         <span className="bubble second">O−</span>
         <span className="bubble third">B+</span>
       </div>
       <h1>Give blood.<br/>Give someone a future.</h1>
       <p>Connecting donors and blood banks across Sri Lanka.</p>
     </div>
   </aside>
   <section className="auth-panel">
     <div className="auth-content">

       <h2>{registering?'Create account':'Welcome back'}</h2>
       <p className="muted">{registering?'Choose how you want to use LifeLink.':'Sign in to LifeLink'}</p>
       <form className="form-stack" onSubmit={submit}>
         {!registering&&<fieldset className="login-roles" disabled={busy}>
           <legend>Sign in as</legend>
           {Object.entries({donor:Droplet,requester:ClipboardList,staff:Hospital,admin:ShieldCheck}).map(([role,Icon])=>
             <label key={role}>
               <input type="radio" name="loginRole" value={role} checked={loginRole===role}
                 onChange={()=>{setLoginRole(role);setError('')}}/>
               <span><Icon size={18} aria-hidden="true"/>{roleLabel[role]}</span>
             </label>)}
         </fieldset>}
         {error&&<div role="alert"><Notice kind="error">{error}</Notice></div>}
         {registering&&<>
           <Field label="Account type"><Select name="role" value={form.role} onChange={update}
             options={[{value:'donor',label:'Donate blood'},{value:'requester',label:'Request blood'}]}/></Field>
           <Field label="Full name" name="name" value={form.name} onChange={update} required maxLength={100}/>
           <div className="form-grid">
             <Field label="District"><Select name="district" value={form.district} onChange={update}
               options={Object.keys(config.districts)} placeholder="Select district" required/></Field>
             {form.role==='donor'&&<Field label="Blood group"><Select name="blood_group" value={form.blood_group}
               onChange={update} options={config.blood_groups} placeholder="Select group" required/></Field>}
           </div>
           <Field label="Phone (optional)" type="tel" name="phone" value={form.phone} onChange={update} maxLength={30}/>
         </>}
         <Field label="Email address">
           <div className="auth-input"><Mail size={18}/>
             <input type="email" name="email" value={form.email} onChange={update} placeholder="you@example.com" required autoComplete="email"/>
           </div>
         </Field>
         <div>
           <label htmlFor="auth-password" className="password-label">Password</label>
           <div className="auth-input"><LockKeyhole size={18}/>
             <input id="auth-password" type={show?'text':'password'} name="password" value={form.password}
               onChange={update} required minLength={registering?8:undefined}
               autoComplete={registering?'new-password':'current-password'}
               placeholder={registering?'At least 8 characters':'Enter your password'}/>
             <button type="button" className="icon-btn" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>
               {show?<EyeOff size={19}/>:<Eye size={19}/>}
             </button>
           </div>
         </div>
         <Button disabled={busy} type="submit">{busy?'Please wait…':registering?'Create account':'Sign in'} <ArrowRight size={17}/></Button>
       </form>
       <p className="auth-switch">{registering?'Already registered?':'New to LifeLink?'}{' '}
         <button className="text-btn" disabled={busy} onClick={switchMode}>{registering?'Sign in':'Create account'}</button>
       </p>
       {!registering&&config.demo_mode&&<details className="demo-box">
         <summary>Try a demo account <ChevronDown size={16}/></summary>
         <div className="demo-buttons">
           {['donor','requester','staff','admin'].map(role=>
             <button className="demo-chip" key={role} disabled={busy} onClick={e=>submit(e,role)}>{roleLabel[role]}</button>)}
         </div>
       </details>}
     </div>
   </section>
 </main>
}
function Sidebar({user,page,setPage,unread,logout,open,close}){
 const allowed={donor:['dashboard','invitations','donations','notifications','profile'],requester:['dashboard','requests','donors','invitations','notifications','profile'],staff:navItems.map(n=>n[0]),admin:navItems.map(n=>n[0])}[user.role]
 const items=navItems.filter(n=>allowed.includes(n[0]))
 return <><div className={'mobile-overlay '+(open?'show':'')} onClick={close}/><aside className={'sidebar '+(open?'open':'')}><Brand/><button className="icon-btn close-menu" aria-label="Close menu" onClick={close}><X/></button><div className="side-workspace"><div className="workspace-icon"><HeartHandshake size={21}/></div><div><small>{roleLabel[user.role]}</small></div></div><nav>{items.slice(0,-2).map(([key,label,Icon])=><button key={key} className={'nav-item '+(page===key?'active':'')} onClick={()=>{setPage(key);close()}}><Icon size={19}/><span>{label}</span>{page===key&&<span className="nav-indicator"/>}</button>)}</nav><div className="side-label secondary">ACCOUNT</div><nav>{items.slice(-2).map(([key,label,Icon])=><button className={'nav-item '+(page===key?'active':'')} key={key} onClick={()=>{setPage(key);close()}}><Icon size={19}/><span>{label}</span>{key==='notifications'&&unread>0&&<span className="count">{unread}</span>}</button>)}</nav><div className="side-bottom"><div className="safe-card"><ShieldCheck size={22}/><strong>Safe coordination</strong><p>All donor matches require qualified staff verification.</p></div><div className="side-user"><div className="avatar">{initials(user.name)}</div><div><strong>{user.name}</strong><small>{roleLabel[user.role]}</small></div><button title="Sign out" className="icon-btn" aria-label="Sign out" onClick={logout}><LogOut size={18}/></button></div></div></aside></>
}
const pageTitles={dashboard:'Overview',requests:'Blood requests',donors:'Donor directory',invitations:'Invitations',donations:'Donation history',users:'User management',notifications:'Notifications',profile:'My profile'}
function Header({user,page,unread,onNav,refresh,toggle}){return <header className="topbar"><div className="breadcrumb"><button className="icon-btn mobile-menu" onClick={toggle} aria-label="Open menu"><Menu/></button><House size={17}/><ChevronRight size={14}/><span>{pageTitles[page]}</span></div><div className="top-actions"><span className={'verified '+(!user.verified?'pending':'')}><ShieldCheck size={15}/>{user.verified?'Verified account':'Verification pending'}</span><button className="icon-btn refresh-button" title="Refresh data" onClick={refresh}><RefreshCw size={19}/></button><button className="icon-btn bell-button" aria-label="Notifications" onClick={()=>onNav('notifications')}><Bell size={21}/>{unread>0&&<i/>}</button><button className="top-avatar avatar" aria-label="My profile" onClick={()=>onNav('profile')}>{initials(user.name)}</button></div></header>}
function PageHead({title,subtitle,children}){return <div className="page-head"><div><h1>{title}</h1><p>{subtitle}</p></div>{children}</div>}
function Stat({label,value,icon:Icon,description,color}){return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={'stat-icon '+color}><Icon size={21}/></span></div><strong>{value??'—'}</strong><div className="stat-description">{description}</div></div>}
function RequestTable({rows,onSelect,compact=false}){return rows.length?<div className="table-wrap"><table><thead><tr><th>Request ID</th><th>Blood group</th><th>Hospital / district</th><th>Units</th><th>Urgency</th><th>Status</th>{!compact&&<th>Date</th>}<th></th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td data-label="Request ID"><strong>{ref(r.id)}</strong></td><td data-label="Blood group"><Blood group={r.blood_group}/></td><td data-label="Hospital / district"><strong>{r.hospital}</strong><small>{r.district}</small></td><td data-label="Units">{r.units}</td><td data-label="Urgency"><Badge value={r.urgency}/></td><td data-label="Status"><Badge value={r.status}/></td>{!compact&&<td data-label="Date">{dateFormat(r.created_at)}</td>}<td data-label="Action"><button className="icon-btn" title="View request" aria-label={'View '+ref(r.id)} onClick={()=>onSelect(r)}><ChevronRight size={19}/></button></td></tr>)}</tbody></table></div>:<Empty title="No blood requests" text="Blood requests will appear here once submitted."/>}
function Dashboard({user,version,nav,openRequest,newRequest}){
 const staff=['staff','admin'].includes(user.role),isDonor=user.role==='donor'
 const dash=useResource('/dashboard',version),requests=useResource(!isDonor?'/requests':null,version),invs=useResource(isDonor?'/invitations':null,version)
 return <div>
   <PageHead title={'Welcome, '+user.name.split(' ')[0]}>
     <Button icon={isDonor?UserRound:Plus} disabled={!user.verified&&!isDonor}
       onClick={isDonor?()=>nav('profile'):newRequest}>
       {isDonor?'Update availability':'New blood request'}
     </Button>
   </PageHead>
   {!user.verified&&<Notice>Your account is awaiting staff verification. You can update your profile while you wait.</Notice>}
 <Resource resource={dash}>{d=><><div className="stat-grid">{isDonor?<><Stat label="Pending invitations" value={d.invitations} icon={HeartHandshake} description="Awaiting your response" color="rose"/><Stat label="Accepted invitations" value={d.accepted} icon={CheckCircle2} description="Accepted by you" color="green"/><Stat label="Donations recorded" value={d.donations} icon={Droplet} description="Confirmed by staff" color="blue"/><Stat label="Availability" value={d.available?'Available':'Unavailable'} icon={Activity} description="Your current profile" color="amber"/></>:staff?<><Stat label="Registered donors" value={d.donors} icon={Users} description={d.available+' currently available'} color="rose"/><Stat label="Open requests" value={d.open} icon={ClipboardList} description={d.pending+' pending review'} color="amber"/><Stat label="Fulfilled requests" value={d.fulfilled} icon={CheckCircle2} description="Closed by staff" color="green"/><Stat label="Donations recorded" value={d.donations} icon={Droplet} description="Verified records" color="blue"/></>:<><Stat label="Total requests" value={d.requests} icon={ClipboardList} description="Your submitted requests" color="rose"/><Stat label="Open requests" value={d.open} icon={Activity} description="Ready for donor search" color="amber"/><Stat label="Pending review" value={d.pending} icon={Clock3} description="Awaiting staff approval" color="blue"/><Stat label="Fulfilled requests" value={d.fulfilled} icon={CheckCircle2} description="Completed by staff" color="green"/></>}</div>
 {staff&&d.groups&&<section className="panel blood-panel"><div className="panel-head"><div><h2>Available donors by blood group</h2><p>Verified accounts with availability enabled</p></div><button className="text-btn" onClick={()=>nav('donors')}>View directory <ArrowRight size={16}/></button></div><div className="group-grid">{Object.entries(d.groups).map(([group,count])=><div className="group-card" key={group}><div className="group-drop"><Droplet fill="currentColor" size={34}/><b>{group}</b></div><div><strong>{count}</strong><small>Available</small></div><div className="group-meter"><span style={{width:Math.min(100,count/Math.max(1,...Object.values(d.groups))*100)+'%'}}/></div></div>)}</div></section>}</>}</Resource>
 <section className="panel"><div className="panel-head"><div><h2>{isDonor?'Recent invitations':'Recent blood requests'}</h2><p>{isDonor?'Review and respond to your donation invitations.':'Monitor requests and their current status.'}</p></div><button className="text-btn" onClick={()=>nav(isDonor?'invitations':'requests')}>View all <ArrowRight size={16}/></button></div>{isDonor?<Resource resource={invs}>{rows=><InvitationTable rows={rows.slice(0,5)} user={user} onAction={()=>nav('invitations')}/>}</Resource>:<Resource resource={requests}>{rows=><RequestTable rows={rows.slice(0,5)} onSelect={openRequest} compact/>}</Resource>}</section></div>
}
function NewRequest({config,close,success,notify}){
 const [f,setF]=useState({hospital:'',district:'',blood_group:'',units:1,urgency:'routine',notes:''}),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const update=e=>setF(v=>({...v,[e.target.name]:e.target.value}))
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{await api('/requests','POST',{...f,units:Number(f.units)});notify('Blood request submitted.');success();close()}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <Modal title="New blood request" onClose={close}><form className="form-stack" onSubmit={submit}><p className="muted">Enter the details supplied by the hospital or blood bank. Do not include patient names or medical records.</p>{error&&<Notice kind="error">{error}</Notice>}<Field label="Hospital / blood bank" required name="hospital" value={f.hospital} onChange={update} maxLength={140}/><div className="form-grid"><Field label="District"><Select options={Object.keys(config.districts)} name="district" placeholder="Select district" required value={f.district} onChange={update}/></Field><Field label="Blood group"><Select options={config.blood_groups} name="blood_group" placeholder="Select group" required value={f.blood_group} onChange={update}/></Field><Field label="Requested units" name="units" type="number" min="1" max="100" required value={f.units} onChange={update}/><Field label="Urgency"><Select options={['routine','urgent','critical'].map(x=>({value:x,label:titleCase(x)}))} name="urgency" value={f.urgency} onChange={update}/></Field></div><Field label="Coordination notes (optional)"><textarea name="notes" maxLength={500} value={f.notes} onChange={update} placeholder="Non-sensitive logistics only." rows={3}/></Field><Notice>For urgent clinical care, contact your hospital or blood bank directly. This application does not arrange transfusions.</Notice><div className="form-actions"><Button variant="secondary" type="button" onClick={close}>Cancel</Button><Button disabled={busy} type="submit" icon={Plus}>{busy?'Submitting…':'Submit request'}</Button></div></form></Modal>
}
function RequestsPage({version,user,newRequest,openRequest}){
 const resource=useResource('/requests',version);const [status,setStatus]=useState(''),[query,setQuery]=useState('')
 return <><PageHead title="Blood requests" subtitle="Submit, review and track requests from one workspace."><Button icon={Plus} disabled={!user.verified} onClick={newRequest}>New request</Button></PageHead><section className="panel"><div className="filters"><div className="search"><Search size={18}/><input aria-label="Search requests" placeholder="Search by hospital or request ID" value={query} onChange={e=>setQuery(e.target.value)}/></div><Select aria-label="Request status" options={[{value:'',label:'All statuses'},...['pending','open','fulfilled','cancelled','rejected'].map(x=>({value:x,label:titleCase(x)}))]} value={status} onChange={e=>setStatus(e.target.value)}/></div><Resource resource={resource}>{rows=><RequestTable rows={rows.filter(r=>(!status||r.status===status)&&[ref(r.id),r.hospital,r.district,r.blood_group].join(' ').toLowerCase().includes(query.toLowerCase()))} onSelect={openRequest}/>}</Resource></section></>
}
function RequestDetail({request:initial,user,close,notify,refresh,version}){
 const [r,setR]=useState(initial),[error,setError]=useState(''),[busy,setBusy]=useState(false),[local,setLocal]=useState(0)
 const staff=['staff','admin'].includes(user.role)
 const matches=useResource(r.status==='open'&&user.verified?'/requests/'+r.id+'/matches':null,version+local)
 async function status(s){setBusy(true);setError('');try{setR(await api('/requests/'+r.id+'/status','PATCH',{status:s}));refresh();notify('Request status updated.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function invite(id){setBusy(true);setError('');try{await api('/requests/'+r.id+'/invite','POST',{donor_id:id});setLocal(v=>v+1);refresh();notify('Donation invitation sent.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <Modal title={'Request '+ref(r.id)} onClose={close}><div className="detail-summary"><Blood group={r.blood_group}/><Badge value={r.status}/><Badge value={r.urgency}/></div><h3 className="detail-hospital">{r.hospital}</h3><div className="detail-meta"><span><MapPin size={16}/>{r.district}</span><span><Droplet size={16}/>{r.units} requested unit(s)</span><span><CalendarDays size={16}/>{dateFormat(r.created_at)}</span></div>{r.notes&&<p className="notes">{r.notes}</p>}{error&&<Notice kind="error">{error}</Notice>}<div className="form-actions">{r.status==='pending'&&staff&&<><Button disabled={busy} onClick={()=>status('open')} icon={Check}>Approve</Button><Button variant="secondary" disabled={busy} onClick={()=>status('rejected')}>Reject</Button></>}{r.status==='open'&&staff&&<Button disabled={busy} onClick={()=>status('fulfilled')} icon={CheckCircle2}>Mark fulfilled</Button>}{['pending','open'].includes(r.status)&&<Button variant="secondary" disabled={busy} onClick={()=>status('cancelled')}>Cancel request</Button>}</div>{r.status==='open'&&user.verified&&<><hr/><div className="section-head"><h2>Potential donor matches</h2></div><Notice>Ranking is based on recorded blood group, availability, district and willingness to attend screening. Staff must verify all clinical suitability.</Notice><Resource resource={matches}>{rows=>rows.length?<div className="match-list">{rows.map(m=><div className="match-card" key={m.id}><div className="avatar">{initials(m.name)}</div><div className="match-info"><strong>{m.name}</strong><small>{m.blood_group} · {m.district}</small><p>{m.reasons.join(' · ')}</p></div><div className="match-right"><span className="score">{m.score}/100</span>{m.invitation_status?<Badge value={m.invitation_status}/>:<Button icon={Send} disabled={busy} onClick={()=>invite(m.id)}>Invite</Button>}</div></div>)}</div>:<Empty icon={Users} title="No potential matches" text="Try again as donor availability changes."/>}</Resource></>}</Modal>
}
function DonorMap({rows,districts}){
 const ref=useRef(null),map=useRef(null),layer=useRef(null)
 useEffect(()=>{const m=L.map(ref.current,{scrollWheelZoom:false}).setView([7.8,80.7],7);map.current=m;L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(m);layer.current=L.layerGroup().addTo(m);return()=>m.remove()},[])
 useEffect(()=>{if(!layer.current)return;layer.current.clearLayers();let counts={};rows.forEach(r=>{if(r.available&&r.verified)counts[r.district]=(counts[r.district]||0)+1});Object.entries(counts).forEach(([d,count])=>{if(!districts[d])return;L.circleMarker(districts[d],{radius:10+Math.min(count,8),color:'#fff',weight:3,fillColor:'#a52b43',fillOpacity:.93}).bindTooltip(d+': '+count+' available', {permanent:false}).addTo(layer.current)});},[rows,districts])
 return <div className="map-container" ref={ref} aria-label="Map of district-level donor availability"/>
}
function DonorsPage({config,user,version}){
 const [group,setGroup]=useState(''),[district,setDistrict]=useState(''),[search,setSearch]=useState(''),[availability,setAvailability]=useState(false)
 const resource=useResource('/donors?'+new URLSearchParams({blood_group:group,district}),version)
 return <><PageHead title="Donor directory" subtitle="Find potential donors by recorded group and approximate district."/><Notice>District centres are approximate, not donor addresses. This directory does not determine eligibility or compatibility.</Notice><section className="panel"><div className="filters"><div className="search"><Search size={18}/><input aria-label="Search donors" placeholder="Search donors" value={search} onChange={e=>setSearch(e.target.value)}/></div><Select aria-label="Blood group" options={['',...config.blood_groups].map(x=>({value:x,label:x||'All blood groups'}))} value={group} onChange={e=>setGroup(e.target.value)}/><Select aria-label="District" options={['',...Object.keys(config.districts)].map(x=>({value:x,label:x||'All districts'}))} value={district} onChange={e=>setDistrict(e.target.value)}/><label className="check"><input type="checkbox" checked={availability} onChange={e=>setAvailability(e.target.checked)}/> Available only</label></div><Resource resource={resource}>{data=>{const rows=data.filter(r=>r.name.toLowerCase().includes(search.toLowerCase())&&(!availability||r.available&&r.verified));return <><div className="directory-grid"><div><div className="panel-subhead"><h3>{rows.length} donor{rows.length===1?'':'s'}</h3><span className="small muted">District-level results</span></div>{rows.length?<div className="donor-list">{rows.map(d=><div className="donor-row" key={d.id}><div className="avatar">{initials(d.name)}</div><div className="donor-info"><strong>{d.name}</strong><small><MapPin size={13}/>{d.district}</small>{d.email&&<small>{d.email}</small>}</div><Blood group={d.blood_group}/><Badge value={d.verified?(d.available?'available':'unavailable'):'pending'}/></div>)}</div>:<Empty icon={Users} title="No matching donors" text="Try another blood group or district."/>}</div><div className="map-panel"><h3><Map size={18}/> Donor locations</h3><DonorMap rows={rows} districts={config.districts}/><p className="small muted">Map markers aggregate verified, available donors. Map tiles require an internet connection.</p></div></div></>}}</Resource></section></>
}
function InvitationTable({rows,user,onAction,respond,record}){
 if(!rows.length)return <Empty icon={HeartHandshake} title="No invitations yet" text="Matching requests will appear here when invitations are sent."/>
 return <div className="table-wrap"><table><thead><tr><th>Request</th><th>Hospital</th><th>Blood group</th><th>Donor</th><th>Response</th><th>Action</th></tr></thead><tbody>{rows.map(i=><tr key={i.id}><td data-label="Request"><strong>{ref(i.request_id)}</strong></td><td data-label="Hospital"><strong>{i.hospital}</strong><small>{i.district}</small></td><td data-label="Blood group"><Blood group={i.blood_group}/></td><td data-label="Donor">{i.donor_name}</td><td data-label="Response"><Badge value={i.status}/></td><td data-label="Action">{onAction?<Button variant="secondary" onClick={onAction}>View</Button>:i.status==='pending'&&i.request_status==='open'&&user.role==='donor'&&user.verified?<div className="cell-actions"><Button onClick={()=>respond(i.id,'accepted')}>Accept</Button><Button variant="secondary" onClick={()=>respond(i.id,'declined')}>Decline</Button></div>:i.status==='accepted'&&['admin','staff'].includes(user.role)&&!i.recorded&&i.request_status==='open'?<Button variant="secondary" onClick={()=>record(i)}>Record donation</Button>:i.recorded?<span className="small muted">Recorded</span>:<span className="small muted">—</span>}</td></tr>)}</tbody></table></div>
}
function Invitations({user,version,refresh,notify}){
 const resource=useResource('/invitations',version);const [error,setError]=useState(''),[selected,setSelected]=useState(null),[day,setDay]=useState(today()),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false)
 async function respond(id,status){setError('');try{await api('/invitations/'+id,'PATCH',{status});refresh();notify('Invitation '+status+'.')}catch(e){setError(e.message)}}
 async function record(e){e.preventDefault();setBusy(true);setError('');try{await api('/donations','POST',{invitation_id:selected.id,donation_date:day,confirmed_by_staff:confirm});notify('Donation recorded.');setSelected(null);refresh()}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <><PageHead title="Donation invitations" subtitle="Track donor responses and coordinate the next steps."/><Notice>{user.role==='donor'?'Accepting an invitation expresses interest only. The blood bank must conduct its own screening.':'An accepted invitation is not a confirmed donation. Staff may record a donation only after hospital confirmation.'}</Notice>{error&&!selected&&<Notice kind="error">{error}</Notice>}<section className="panel"><div className="panel-head"><h2>All invitations</h2></div><Resource resource={resource}>{rows=><InvitationTable rows={rows} user={user} respond={respond} record={i=>{setSelected(i);setConfirm(false);setDay(today());setError('')}}/>}</Resource></section>{selected&&<Modal title="Record completed donation" onClose={()=>setSelected(null)}><form className="form-stack" onSubmit={record}>{error&&<Notice kind="error">{error}</Notice>}<p>{selected.donor_name} · {selected.hospital}</p><Field label="Donation date" type="date" value={day} required max={today()} onChange={e=>setDay(e.target.value)}/><label className="check"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} required/> Hospital staff have confirmed the donation was completed.</label><Button disabled={busy||!confirm} type="submit">{busy?'Recording…':'Save donation'}</Button></form></Modal>}</>
}
function Donations({version}){const resource=useResource('/donations',version);return <><PageHead title="Donation history" subtitle="View completed donations recorded by authorized staff."/><section className="panel"><div className="panel-head"><h2>Donation records</h2></div><Resource resource={resource}>{rows=>rows.length?<div className="table-wrap"><table><thead><tr><th>Record</th><th>Request</th><th>Donor</th><th>Hospital / district</th><th>Group</th><th>Donation date</th></tr></thead><tbody>{rows.map(d=><tr key={d.id}><td data-label="Record">#{d.id}</td><td data-label="Request">{ref(d.request_id)}</td><td data-label="Donor">{d.donor_name}</td><td data-label="Hospital / district"><strong>{d.hospital}</strong><small>{d.district}</small></td><td data-label="Group"><Blood group={d.blood_group}/></td><td data-label="Donation date">{dateFormat(d.donation_date+'T00:00:00Z')}</td></tr>)}</tbody></table></div>:<Empty icon={Heart} title="No donation records yet" text="Completed donations will appear after staff record them."/>}</Resource></section></>}
function UsersPage({version,refresh,notify,user}){const resource=useResource('/users',version);const [filter,setFilter]=useState(''),[search,setSearch]=useState(''),[err,setErr]=useState('')
 async function verify(u){setErr('');try{await api('/users/'+u.id+'/verification','PATCH',{verified:!u.verified});refresh();notify('Account verification updated.')}catch(e){setErr(e.message)}}
 return <><PageHead title="User management" subtitle="Review registered accounts and manage platform verification."/><Notice>Account verification confirms access authorization only. It does not verify medical eligibility.</Notice>{err&&<Notice kind="error">{err}</Notice>}<section className="panel"><div className="filters"><div className="search"><Search size={18}/><input aria-label="Search accounts" placeholder="Search names or emails" value={search} onChange={e=>setSearch(e.target.value)}/></div><Select aria-label="Verification" options={[{value:'',label:'All accounts'},{value:'pending',label:'Pending verification'},{value:'verified',label:'Verified'}]} value={filter} onChange={e=>setFilter(e.target.value)}/></div><Resource resource={resource}>{data=>{const rows=data.filter(u=>(!filter||(filter==='verified')===u.verified)&&(u.name+' '+u.email).toLowerCase().includes(search.toLowerCase()));return rows.length?<div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>District</th><th>Verification</th><th>Action</th></tr></thead><tbody>{rows.map(u=><tr key={u.id}><td data-label="User"><div className="user-cell"><div className="avatar">{initials(u.name)}</div><div><strong>{u.name}</strong><small>{u.email}</small></div></div></td><td data-label="Role">{roleLabel[u.role]}</td><td data-label="District">{u.district||'—'}</td><td data-label="Verification"><Badge value={u.verified?'verified':'pending'}/></td><td data-label="Action">{u.role!=='admin'&&(u.role!=='staff'||user.role==='admin')?<Button variant={u.verified?'secondary':'primary'} onClick={()=>verify(u)}>{u.verified?'Withdraw':'Verify account'}</Button>:<span className="small muted">Protected</span>}</td></tr>)}</tbody></table></div>:<Empty title="No matching accounts" icon={Users}/>}}</Resource></section></>
}
function Notifications({version,refresh,notify}){const resource=useResource('/notifications',version);const [error,setError]=useState('');async function mark(){try{await api('/notifications/read','POST');refresh();notify('Notifications marked as read.')}catch(e){setError(e.message)}}return <><PageHead title="Notifications" subtitle="Keep up with account updates, requests and invitations."><Button variant="secondary" icon={Check} onClick={mark}>Mark all as read</Button></PageHead>{error&&<Notice kind="error">{error}</Notice>}<section className="panel"><Resource resource={resource}>{rows=>rows.length?<div className="notification-list">{rows.map(n=><div key={n.id} className={'notification '+(!n.read?'unread':'')}><div className="notification-icon"><Bell size={20}/></div><div><strong>{n.message}</strong><small>{dateFormat(n.created_at)}</small></div>{!n.read&&<span className="unread-dot"/>}</div>)}</div>:<Empty icon={Bell} title="You're all caught up"/>}</Resource></section></>}
function Profile({user,config,onUser,notify,refresh}){
 const [form,setForm]=useState({name:user.name,phone:user.phone||'',district:user.district||'',blood_group:user.blood_group,available:user.available,screening_ready:user.screening_ready}),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const changes=e=>setForm(f=>({...f,[e.target.name]:e.target.type==='checkbox'?e.target.checked:e.target.value}))
 async function save(e){e.preventDefault();setError('');setBusy(true);try{const payload={name:form.name,phone:form.phone,...(form.district?{district:form.district}:{}),...(user.role==='donor'?{blood_group:form.blood_group,available:form.available,screening_ready:form.screening_ready}:{})};const r=await api('/profile','PATCH',payload);onUser(r.user);refresh();notify('Profile saved.')}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <><PageHead title="My profile" subtitle="Manage your contact information and donor preferences."/><div className="profile-grid"><section className="panel profile-summary"><div className="avatar big">{initials(user.name)}</div><h2>{user.name}</h2><p>{roleLabel[user.role]}</p><Badge value={user.verified?'verified':'pending'}/><hr/><p className="small muted">{user.email}</p>{user.role==='donor'&&<Blood group={user.blood_group}/>}</section><section className="panel"><div className="panel-head"><div><h2>Personal information</h2><p>Keep your information up to date.</p></div></div><form className="profile-form form-stack" onSubmit={save}>{error&&<Notice kind="error">{error}</Notice>}<div className="form-grid"><Field label="Full name" name="name" value={form.name} required onChange={changes}/><Field label="Email address" value={user.email} disabled/><Field label="Phone" name="phone" value={form.phone} onChange={changes}/><Field label="District"><Select options={Object.keys(config.districts)} placeholder="Select district" name="district" value={form.district} onChange={changes} required={user.role==='donor'||user.role==='requester'}/></Field>{user.role==='donor'&&<Field label="Recorded blood group"><Select options={config.blood_groups} name="blood_group" value={form.blood_group} onChange={changes} required/></Field>}</div>{user.role==='donor'&&<><hr/><h3>Donation preferences</h3><label className="toggle-row"><div><strong>Available for invitations</strong><small>Let verified requesters and staff discover your account.</small></div><input type="checkbox" className="switch" name="available" checked={form.available} onChange={changes}/></label><label className="toggle-row"><div><strong>Willing to attend staff screening</strong><small>This is a preference, not an eligibility confirmation.</small></div><input className="switch" type="checkbox" name="screening_ready" checked={form.screening_ready} onChange={changes}/></label></>}<div className="form-actions"><Button type="submit" disabled={busy} icon={Check}>{busy?'Saving…':'Save changes'}</Button></div></form></section></div></>}
function App(){
 const [config,setConfig]=useState(null),[user,setUser]=useState(null),[error,setError]=useState(''),[page,setPage]=useState('dashboard'),[version,setVersion]=useState(0),[modal,setModal]=useState(null),[toast,setToast]=useState(''),[mobile,setMobile]=useState(false)
 const refresh=()=>setVersion(v=>v+1)
 const notes=useResource(user?'/notifications':null,version)
 useEffect(()=>{api('/session').then(r=>{setConfig(r);setUser(r.user)}).catch(e=>setError(e.message))},[])
 useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),3800);return()=>clearTimeout(t)}},[toast])
 const openRequest=r=>setModal({type:'detail',request:r}),newRequest=()=>setModal({type:'new'}),close=()=>setModal(null)
 useEffect(()=>{
   if(!mobile)return
   const dismiss=e=>{if(e.key==='Escape')setMobile(false)}
   document.addEventListener('keydown',dismiss)
   return ()=>document.removeEventListener('keydown',dismiss)
 },[mobile])
 const nav=p=>{setPage(p);setModal(null);setMobile(false);window.scrollTo(0,0)}
 const logout=async()=>{try{await api('/logout','POST');setUser(null);setPage('dashboard');setModal(null);setMobile(false);refresh()}catch(e){setToast(e.message)}}
 if(error)return <div className="connection-error"><Brand/><Notice kind="error">{error}</Notice><Button onClick={()=>location.reload()}>Retry</Button></div>
 if(!config)return <Loading/>
 if(!user)return <Auth config={config} onLogin={u=>{setUser(u);setPage('dashboard');refresh()}}/>
 const unread=notes.data?.filter(n=>!n.read).length||0
 const props={config,user,version,refresh,notify:setToast,newRequest,openRequest,nav}
 return <div className="app-shell"><Sidebar user={user} page={page} setPage={nav} unread={unread} logout={logout} open={mobile} close={()=>setMobile(false)}/><div className="main-shell"><Header user={user} page={page} unread={unread} onNav={nav} refresh={refresh} toggle={()=>setMobile(!mobile)}/><main className="main-content">{user.demo&&<Notice>Demo account · Sample data for this session only.</Notice>}{page==='dashboard'&&<Dashboard {...props}/>} {page==='requests'&&<RequestsPage {...props}/>} {page==='donors'&&<DonorsPage {...props}/>} {page==='invitations'&&<Invitations {...props}/>} {page==='donations'&&<Donations {...props}/>} {page==='users'&&<UsersPage {...props}/>} {page==='notifications'&&<Notifications {...props}/>} {page==='profile'&&<Profile {...props} onUser={setUser}/>}<footer><span>© {new Date().getFullYear()} LifeLink · ICT Expo 5.0</span><span>Donor coordination, not clinical advice</span></footer></main></div>{modal?.type==='new'&&<NewRequest {...props} close={close} success={()=>{refresh();nav('requests')}}/>}{modal?.type==='detail'&&<RequestDetail {...props} request={modal.request} close={close}/ >}{toast&&<div className="toast" role="status"><CheckCircle2 size={22}/>{toast}<button className="icon-btn" onClick={()=>setToast('')} aria-label="Dismiss"><X size={18}/></button></div>}</div>
}
createRoot(document.getElementById('root')).render(<App/>)
