const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;
const server = http.createServer((req,res) => {
  const name = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if (name === '/' || name === '/index.html') { res.setHeader('Content-Type','text/html;charset=utf-8'); res.end(fs.readFileSync(path.join(dir,'index.html'))); }
  else { res.statusCode=404;res.end('Not found'); }
});
server.listen(8789,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:8789/'));
