// Alternative when a browser blocks the Google console's JSON download.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
const path='/'+randomBytes(24).toString('hex')
const server=createServer(async(req,res)=>{
 const origin='http://127.0.0.1:'+server.address().port
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self'; frame-ancestors 'none'; style-src 'unsafe-inline'")
 res.setHeader('Referrer-Policy','same-origin')
 if(req.url!==path||req.headers.host!==origin.slice(7)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type','text/html; charset=utf-8')
 if(req.method==='GET'){
 res.end(`<!doctype html><title>Sleigh The Code · Drive setup</title><style>body{margin:10vh auto;max-width:500px;background:#270812;color:#ffdfb0;font:17px system-ui;padding:20px} input,button{display:block;width:95%;padding:12px;margin:8px 0 20px;border-radius:8px}button{background:#ffcf81;font-weight:bold}</style><h1>Sleigh The Code</h1><p>Local Google Drive setup. This saves the Desktop client credentials on this computer only.</p><form method="post" autocomplete="off"><label>Client ID<input name="id" required></label><label>Client secret<input type="password" name="secret" required autocomplete="new-password"></label><button>Save locally</button></form>`)
 return
 }
 if(req.method!=='POST'||req.headers.origin!==origin||!(Number(req.headers['content-length'])<=3000)){res.writeHead(403);res.end();return}
 let data=''
 for await(const chunk of req)data+=chunk
 const params=new URLSearchParams(data)
 const client_id=params.get('id')?.trim(),client_secret=params.get('secret')?.trim()
 if(!client_id?.match(/^[\w-]+\.apps\.googleusercontent\.com$/)||!client_secret?.match(/^[\w-]{12,160}$/)){res.writeHead(400);res.end('Check the two values from the Desktop client.');return}
 try{
 mkdirSync('.data',{recursive:true})
 writeFileSync('.data/drive-client.json',JSON.stringify({installed:{client_id,client_secret}}),{flag:'wx',mode:0o600})
 res.end('Credentials saved locally. Return to the terminal to authorize Google Drive.')
 console.log('Saved. Run npm run drive:setup -- .data/drive-client.json')
 }catch{res.writeHead(409);res.end('Could not save. Check for an existing client file.')}
 server.close()
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+path))
setTimeout(()=>server.close(),600000).unref()
