import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const file=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../企业业务工作台-中文版.html')
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1')
 if(url.pathname==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end('{"app":"luz-standalone-chinese"}');return}
 if(!['/','/index.html','/企业业务工作台-中文版.html'].includes(decodeURIComponent(url.pathname))){res.writeHead(404);res.end('Not found');return}
 if(!fs.existsSync(file)){res.writeHead(503);res.end('HTML is being prepared');return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
 fs.createReadStream(file).pipe(res)
})
server.listen(5192,'127.0.0.1',()=>console.log('企业业务工作台中文版 http://127.0.0.1:5192'))
