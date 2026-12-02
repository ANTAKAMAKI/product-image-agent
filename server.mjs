import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {handle} from './api/generate.js';
const server=http.createServer(async(req,res)=>{
  try {
    if(req.url==='/api/generate') {
      const request=new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,body:Readable.toWeb(req),duplex:'half'});
      const result=await handle(request);res.writeHead(result.status,Object.fromEntries(result.headers));
      for await(const chunk of result.body) res.write(chunk);res.end();return;
    }
    const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
    const file=files[req.url];if(!file){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':file[1]});res.end(await readFile(new URL('./public/'+file[0],import.meta.url)));
  }catch(error){res.writeHead(500);res.end('服务暂时不可用');console.error(error.message);}
});
server.listen(3000,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:3000'));
