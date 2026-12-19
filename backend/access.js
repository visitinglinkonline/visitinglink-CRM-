export function safePost(req){
 const origin=req.headers.get('origin')
 return !!origin&&new URL(origin).host===req.headers.get('host')&&req.headers.get('content-type')==='application/json'
}
