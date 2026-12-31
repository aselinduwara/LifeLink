import {initializeApp} from 'firebase/app'
import {getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut} from 'firebase/auth'
import {getFirestore, doc, collection, getDoc, getDocs, query, where, writeBatch, updateDoc, setDoc, serverTimestamp} from 'firebase/firestore'
import {DISTRICTS, BLOOD_GROUPS} from './districts.json'
import {makeDemo} from './demo'

const config={firebase:true,demo_mode:true,districts:DISTRICTS,blood_groups:BLOOD_GROUPS}
const staffSuffix='+lifelinkstaff@gmail.com'
function staffEmail(email){
  return email.toLowerCase().replace(/@gmail\.com$/,staffSuffix)
}
let connection, demo, current
async function connect(){
  if(!connection) connection=(async()=>{
    const settings=import.meta.env.VITE_FIREBASE_CONFIG
      ? JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG)
      : await fetch('/__/firebase/init.json').then(r=>r.json())
    const app=initializeApp(settings)
    const auth=getAuth(app)
    await auth.authStateReady()
    return {auth,db:getFirestore(app)}
  })().catch(()=>{connection=null;throw Error('Firebase connection unavailable. Please try again.')})
  return connection
}
const staff=u=>['staff','admin'].includes(u.role)
const date=()=>new Date().toISOString()
const short=id=>String(id).slice(0,8)
const order=rows=>rows.sort((a,b)=>b.created_at.localeCompare(a.created_at))
const clean=snap=>{
  const row={id:snap.id,...snap.data()}
  if(row.created_at)row.created_at=row.created_at.toDate().toISOString()
  return row
}
async function account(db,id){
  const [profile,contact]=await Promise.all([getDoc(doc(db,'users',id)),getDoc(doc(db,'contacts',id))])
  if(!profile.exists())return null
  const user={...clean(profile),...contact.data()}
  if(user.role==='staff'&&user.email?.endsWith(staffSuffix)){
    user.email=user.email.slice(0,-staffSuffix.length)+'@gmail.com'
  }
  return user
}
async function saveProfile(db,auth,body,register){
  const id=auth.currentUser.uid
  const role=register?body.role:current.role
  const fields={name:body.name.trim(),district:body.district||current?.district,
    blood_group:role==='donor'?body.blood_group:'',
    available:!!body.available,screening_ready:!!body.screening_ready}
  if(register)Object.assign(fields,{role,verified:false})
  const contact={email:auth.currentUser.email,phone:body.phone.trim()}
  const batch=writeBatch(db)
  batch.set(doc(db,'users',id),fields,{merge:true})
  batch.set(doc(db,'contacts',id),contact)
  await batch.commit()
  current={...current,...fields,...contact,id}
  return {user:current}
}
async function read(db,name,...filters){
  const rows=await getDocs(query(collection(db,name),...filters))
  return rows.docs.map(clean)
}
async function getData(db,path,user){
  const isStaff=staff(user),donor=user.role==='donor'
  const requests=()=>donor?[]:read(db,'requests',...(isStaff?[]:[where('requester_id','==',user.id)]))
  const invites=()=>read(db,'invitations',...(isStaff?[]:[where(donor?'donor_id':'requester_id','==',user.id)]))
  const people=async()=>{
    const filters=isStaff?[]:[where('role','==','donor'),where('verified','==',true),where('available','==',true)]
    const rows=await read(db,'users',...filters)
    if(!isStaff)return rows.map(u=>({...u,name:'Donor #'+short(u.id)}))
    const contacts=await read(db,'contacts')
    return rows.map(u=>({...u,...contacts.find(c=>c.id===u.id)}))
  }
  if(path==='/users')return (await people()).filter(u=>user.role==='admin'||!staff(u))
  if(path.startsWith('/donors?')){
    const args=new URLSearchParams(path.split('?')[1])
    return (await people()).filter(u=>u.role==='donor'&&['district','blood_group'].every(key=>!args.get(key)||u[key]===args.get(key)))
  }
  if(path==='/dashboard'||path==='/notifications'||path==='/invitations'||path==='/donations'||path==='/requests'||path.endsWith('/matches')){
    const [req,inv]=await Promise.all([requests(),invites()])
    const users=isStaff||path.endsWith('/matches')?await people():[]
    return view(path,user,req,inv,users)
  }
  throw Error('Unknown action.')
}
export function view(path,user,req,inv,users){
  const isStaff=staff(user),donor=user.role==='donor'
  const usersById=new Map(users.map(u=>[u.id,u]))
  const requestsById=new Map(req.map(r=>[r.id,r]))
  const rows=order(inv.map(i=>({...i,recorded:!!i.donation_date,
    request_status:requestsById.get(i.request_id)?.status||'open',
    donor_name:donor?'You':usersById.get(i.donor_id)?.name||'Donor #'+short(i.donor_id)})))
  if(path==='/requests')return order(req.map(r=>({...r,invitations:rows.filter(i=>i.request_id===r.id).length})))
  if(path==='/invitations')return rows
  if(path==='/donations')return rows.filter(i=>i.recorded)
  if(path==='/dashboard'){
    const count=(list,s)=>list.filter(r=>r.status===s).length
    const donations=rows.filter(i=>i.recorded).length
    if(donor)return {invitations:count(rows,'pending'),accepted:count(rows,'accepted'),donations,available:user.available}
    const stats={requests:req.length,open:count(req,'open'),pending:count(req,'pending'),fulfilled:count(req,'fulfilled')}
    if(!isStaff)return stats
    const donors=users.filter(u=>u.role==='donor')
    const available=donors.filter(u=>u.verified&&u.available)
    return {...stats,donors:donors.length,available:available.length,donations,
      groups:Object.fromEntries(BLOOD_GROUPS.map(b=>[b,available.filter(u=>u.blood_group===b).length]))}
  }
  if(path==='/notifications'){
    const seen=JSON.parse(localStorage.getItem('seen:'+user.id)||'[]')
    const notices=rows.map(i=>({id:i.id+i.status+(i.donation_date||''),created_at:i.created_at,
      message:i.recorded?'Donation recorded at '+i.hospital:'Invitation for '+i.hospital+' · '+i.status}))
    for(const r of req)notices.push({id:r.id+r.status,created_at:r.created_at,message:r.hospital+' · '+r.status})
    return order(notices).map(i=>({...i,read:seen.includes(i.id)}))
  }
  const r=requestsById.get(path.split('/')[2])
  if(!r||r.status!=='open')throw Error('Request unavailable.')
  return users.filter(u=>u.role==='donor'&&u.verified&&u.available&&u.blood_group===r.blood_group).map(u=>{
    const same=u.district===r.district
    const reasons=['Same recorded blood group','Available and verified']
    if(same)reasons.push('Same district')
    if(u.screening_ready)reasons.push('Willing to attend screening')
    return {...u,reasons,score:60+(same?30:0)+(u.screening_ready?10:0),
      invitation_status:rows.find(i=>i.request_id===r.id&&i.donor_id===u.id)?.status}
  }).sort((a,b)=>b.score-a.score)
}
async function write(db,path,body){
  const [,name,id,action]=path.split('/')
  if(path==='/notifications/read'){
    const items=await getData(db,'/notifications',current)
    localStorage.setItem('seen:'+current.id,JSON.stringify(items.map(i=>i.id)))
    return {}
  }
  if(path==='/requests'){
    const target=doc(collection(db,'requests'))
    const r={...body,requester_id:current.id,status:staff(current)?'open':'pending',created_at:serverTimestamp()}
    await setDoc(target,r)
    return {...r,id:target.id,created_at:date()}
  }
  if(action==='invite'){
    const r=clean(await getDoc(doc(db,'requests',id)))
    const {hospital,district,blood_group,urgency,requester_id}=r
    await setDoc(doc(db,'invitations',id+'_'+body.donor_id),{hospital,district,blood_group,urgency,requester_id,
      request_id:id,donor_id:body.donor_id,status:'pending',created_at:serverTimestamp()})
    return {}
  }
  if(path==='/donations'){
    const target=doc(db,'invitations',body.invitation_id)
    const invite=clean(await getDoc(target))
    if(!body.confirmed_by_staff||body.donation_date<invite.created_at.slice(0,10)||body.donation_date>date().slice(0,10))
      throw Error('Confirm the donation and check the date.')
    await updateDoc(target,{donation_date:body.donation_date})
    return {}
  }
  const target=doc(db,name,id)
  await updateDoc(target,body)
  return clean(await getDoc(target))
}
export async function webApi(path,method='GET',body={}){
  if(path==='/login'&&body.demoRole){
    demo=makeDemo(body.demoRole,view)
    return {user:demo.user}
  }
  if(demo){
    if(path==='/logout'){demo=null;return {}}
    return demo.run(path,method,body)
  }
  try{
    const {auth,db}=await connect()
    if(path==='/session'){
      current=auth.currentUser?await account(db,auth.currentUser.uid):null
      return {...config,user:current}
    }
    if(path==='/logout'){await signOut(auth);current=null;return {}}
    if(path==='/login'||path==='/register'){
      const register=path==='/register'
      if(register&&body.password.length<8)throw Error('Use at least eight characters.')
      const login=register?createUserWithEmailAndPassword:signInWithEmailAndPassword
      const email=body.email.trim()
      let result
      try{
        result=await login(auth,email,body.password)
      }catch(error){
        if(register||body.role!=='staff'||error.code!=='auth/invalid-credential'||!/@gmail\.com$/i.test(email))throw error
        result=await login(auth,staffEmail(email),body.password)
      }
      if(register)return await saveProfile(db,auth,body,true)
      try{
        current=await account(db,result.user.uid)
        if(!current)throw Error('Account setup incomplete. Contact an administrator.')
        if(current.role!==body.role)throw Error('This account belongs to a different role. Select the correct role and sign in again.')
      }catch(error){
        current=null
        await signOut(auth)
        throw error
      }
      return {user:current}
    }
    if(!current||auth.currentUser?.uid!==current.id)throw Error('Please sign in again.')
    if(path==='/profile')return await saveProfile(db,auth,body,false)
    return method==='GET'?await getData(db,path,current):await write(db,path,body)
  }catch(e){
    const errors={'auth/invalid-credential':'Incorrect email or password.','auth/email-already-in-use':'Email already registered.',
      'auth/operation-not-allowed':'Email sign-in is not enabled yet.','permission-denied':'This action requires permission or a verified account.'}
    throw Error(errors[e.code]||e.message)
  }
}
