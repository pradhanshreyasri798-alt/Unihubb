// Local development server. Vercel serves static files and api/[...path].js.
const http=require('http');
const fs=require('fs');
const path=require('path');
const apiHandler=require('./api/[...path].js');
const PORT=Number(process.env.PORT)||8000;
const assets={
  '/':['index.html','text/html; charset=utf-8'],
  '/index.html':['index.html','text/html; charset=utf-8'],
  '/app.js':['app.js','text/javascript; charset=utf-8'],
  '/styles.css':['styles.css','text/css; charset=utf-8']
};
http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname.startsWith('/api/'))return apiHandler(req,res);
  const asset=assets[pathname];
  if(!asset){res.statusCode=404;return res.end('Not found');}
  fs.readFile(path.join(__dirname,asset[0]),(err,content)=>{
    if(err){res.statusCode=500;return res.end('Unable to load app file');}
    res.statusCode=200;res.setHeader('Content-Type',asset[1]);res.setHeader('Cache-Control','no-cache');res.end(content);
  });
}).listen(PORT,'0.0.0.0',()=>console.log('UniHub running at http://localhost:'+PORT));