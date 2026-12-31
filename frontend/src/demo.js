// The public demo works entirely in memory. It cannot change real accounts.
export function makeDemo(role,view){
  const users=['donor','requester','staff','admin'].map((r,i)=>({
    id:String(i+1),role:r,name:['Nimal Perera','Amaya Silva','Kavindi Dias','Ravi Fernando'][i],
    email:r+'@lifelink.test',phone:'',district:'Colombo',blood_group:r==='donor'?'A+':'',
    available:r==='donor',screening_ready:r==='donor',verified:true,demo:true
  }))
  const user=users.find(u=>u.role===role)
  const created_at=new Date().toISOString()
  const req=[{id:'101',requester_id:'2',hospital:'Colombo General Hospital',district:'Colombo',
    urgency:'urgent',units:2,blood_group:'A+',notes:'',status:'open',created_at}]
  const inv=[{...req[0],id:'101_1',request_id:'101',donor_id:'1',status:'pending'}]
  const staff=['admin','staff'].includes(role)
  function run(path,method,body){
    const [,name,id,action]=path.split('/')
    if(path==='/profile'){
      Object.assign(user,body)
      return {user}
    }
    if(path==='/users')return users.filter(u=>role==='admin'||!['staff','admin'].includes(u.role))
    if(path.startsWith('/donors?')){
      const a=new URLSearchParams(path.split('?')[1])
      return users.filter(u=>u.role==='donor'&&['district','blood_group'].every(k=>!a.get(k)||a.get(k)===u[k]))
    }
    if(method==='GET')return view(path,user,role==='donor'?[]:req,inv,users)
    if(path==='/notifications/read'){
      localStorage.setItem('seen:'+user.id,JSON.stringify(run('/notifications','GET').map(i=>i.id)))
      return {}
    }
    if(path==='/requests'){
      req.push({...body,id:String(101+req.length),created_at:new Date().toISOString(),requester_id:user.id,status:staff?'open':'pending'})
      return {}
    }
    if(action==='invite'){
      const r=req.find(r=>r.id===id)
      inv.push({...r,id:id+'_'+body.donor_id,request_id:id,donor_id:body.donor_id,status:'pending'})
      return {}
    }
    if(path==='/donations'){
      inv.find(i=>i.id===body.invitation_id).donation_date=body.donation_date
      return {}
    }
    const row=({requests:req,invitations:inv,users})[name].find(r=>r.id===id)
    return Object.assign(row,body)
  }
  return {user,run}
}
