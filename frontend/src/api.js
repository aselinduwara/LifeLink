let csrf = ''
async function flaskApi(path, method='GET', body) {
  let res
  try {
    res = await fetch('/api' + path, {
      method, credentials:'same-origin',
      headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},
      ...(body !== undefined ? {body: JSON.stringify(body)} : {})
    })
  } catch { throw new Error('Cannot connect to LifeLink. Ensure the backend is running.') }
  const result = await res.json().catch(()=>({error:'Unexpected server response.'}))
  if (!res.ok) throw new Error(result.error || 'Something went wrong. Try again.')
  if (result.csrf) csrf=result.csrf
  return result
}


export async function api(...args){
  if(import.meta.env.VITE_BACKEND==='firebase'){
    const {webApi}=await import('./webApi')
    return webApi(...args)
  }
  return flaskApi(...args)
}
