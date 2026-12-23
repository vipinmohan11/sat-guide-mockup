"""Local SAT Mode server. Only listed assets are served, never the database."""
import argparse
import hashlib
import json
import re
import secrets
import sqlite3
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import mimetypes

ROOT = Path(__file__).resolve().parent
ASSETS = {'index.html','sw.js','icon-180.png','studio.min.js','robot-studio.js',
          'family.js','library-access.js','firebase-auth-sdk.js',
          'lab-0.webp','lab-1.webp','lab-2.webp','THREE-LICENSE.txt'}
TTL = 600
LIFETIME = 180 * 86400

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def prepare(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS links (
      reader TEXT PRIMARY KEY, writer TEXT UNIQUE, code TEXT UNIQUE,
      expires INTEGER NOT NULL, updated INTEGER, progress TEXT);
    CREATE TABLE IF NOT EXISTS limits (
      client TEXT PRIMARY KEY, until INTEGER, attempts INTEGER);
    """)

def valid(data):
    if not isinstance(data,dict) or set(data) != {'sat','today','days'}:
        return False
    if data['sat'] not in ('mar','may','jun') or type(data['today'])!=int or abs(data['today'])>100000:
        return False
    if not isinstance(data['days'],list) or len(data['days'])!=69:
        return False
    return all(isinstance(d,list) and len(d)==2 and type(d[0])==int and 0<=d[0]<=17
               and isinstance(d[1],bool) for d in data['days'])

def handle(db,action,body,token,client):
    now=int(time.time())
    db.execute('BEGIN IMMEDIATE')
    db.execute('DELETE FROM links WHERE expires<=?',(now,))
    db.execute('DELETE FROM limits WHERE until<=?',(now,))
    if action in ('invite','pair'):
        key=digest(client+action)
        db.execute("""INSERT INTO limits VALUES(?,?,1)
                      ON CONFLICT(client) DO UPDATE SET attempts=attempts+1""",(key,now+300))
        if db.execute('SELECT attempts FROM limits WHERE client=?',(key,)).fetchone()[0]>12:
            return 429,{}
    if action=='invite':
        reader=secrets.token_urlsafe(32)
        code=f'{secrets.randbelow(10**10):010d}'
        db.execute('INSERT INTO links(reader,code,expires) VALUES(?,?,?)',
                   (digest(reader),digest(code),now+TTL))
        return 200,dict(reader=reader,code=code,expires=now+TTL)
    if action in ('pair','sync'):
        progress=body.get('progress')
        if not valid(progress):
            return 400,{}
        payload=json.dumps(progress,separators=(',',':'))
        if action=='pair':
            code=body.get('code','')
            if not isinstance(code,str) or not re.fullmatch('[0-9]{10}',code):
                return 400,{}
            writer=secrets.token_urlsafe(32)
            changed=db.execute("""UPDATE links SET writer=?, code=NULL, progress=?, updated=?, expires=?
                                  WHERE code=? AND writer IS NULL""",
                               (digest(writer),payload,now,now+LIFETIME,digest(code))).rowcount
            return (200,dict(writer=writer,updated=now)) if changed else (404,{})
    if not token:
        return 403,{}
    key=digest(token)
    if action=='read':
        row=db.execute('SELECT progress,updated FROM links WHERE reader=?',(key,)).fetchone()
        if row:
            return 200,dict(progress=json.loads(row[0]) if row[0] else None,updated=row[1])
    elif action=='sync':
        changed=db.execute('UPDATE links SET progress=?,updated=?,expires=? WHERE writer=?',
                           (payload,now,now+LIFETIME,key)).rowcount
        if changed:
            return 200,dict(updated=now)
    elif action=='disconnect':
        db.execute('DELETE FROM links WHERE writer=? OR reader=?',(key,key))
        return 200,{}
    return 403,{}

class App(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def send(self,status,data,mime='application/json'):
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def allowed(self):
        return self.headers.get('Host') in self.server.hosts

    def do_GET(self):
        if not self.allowed():
            return self.send_error(403)
        name=urlsplit(self.path).path[1:] or 'index.html'
        if name in ASSETS:
            data=(ROOT/name).read_bytes()
            if name=='index.html' and self.server.sheets:
                data=data.replace(b'<head>',b'<head><meta name="local-sheets" content="yes">',1)
            return self.send(200,data,mimetypes.guess_type(name)[0] or 'application/octet-stream')
        if name=='preview' and self.server.preview:
            return self.send(200,(ROOT/'review.html').read_bytes(),'text/html; charset=utf-8')
        if name in self.server.sheets:
            return self.send(200,self.server.sheets[name].read_bytes(),'application/pdf')
        self.send_error(404)

    def do_POST(self):
        if not self.allowed() or self.headers.get('Content-Type')!='application/json':
            return self.send_error(403)
        if self.headers.get('Origin') not in self.server.origins:
            return self.send_error(403)
        path=urlsplit(self.path).path
        if not path.startswith('/family/'):
            return self.send_error(404)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<8192:
                raise ValueError()
            body=json.loads(self.rfile.read(size))
            if not isinstance(body,dict):
                raise ValueError()
        except (ValueError,RecursionError):
            return self.send_error(400)
        auth=self.headers.get('Authorization','')
        token=auth[7:] if auth.startswith('Bearer ') else ''
        with sqlite3.connect(self.server.db) as db:
            status,out=handle(db,path[8:],body,token,self.client_address[0])
        self.send(status,json.dumps(out).encode())

def create(port,db_path,library=None,preview=False,origin=None):
    with sqlite3.connect(db_path) as db:
        prepare(db)
    server=ThreadingHTTPServer(('127.0.0.1',port),App)
    server.db=db_path
    server.preview=preview
    server.hosts={f'{name}:{server.server_port}' for name in ('127.0.0.1','localhost')}
    server.origins={'http://'+h for h in server.hosts}
    if origin:
        assert origin.startswith('https://') and not library and not preview
        server.hosts.add(urlsplit(origin).netloc)
        server.origins.add(origin)
    server.sheets={}
    if library:
        catalog=json.loads(re.search(r'const shelf=(.*?);',(ROOT/'index.html').read_text('utf8'))[1])
        for i,(subject,domain,skill,_) in enumerate(catalog):
            folder=library/'01 Daily practice'/subject/domain/skill
            for number in range(1,4):
                for kind,end in [('q','1 Questions'),('a','2 Answers')]:
                    f=folder/f'{skill} - Set {number:02} - {end}.pdf'
                    if f.is_file() and f.resolve().is_relative_to(library.resolve()):
                        server.sheets[f'worksheet/{i}/{number}/{kind}.pdf']=f
    return server

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',type=int,default=8756)
    parser.add_argument('--library',type=Path)
    parser.add_argument('--preview',action='store_true')
    parser.add_argument('--origin',help='HTTPS origin behind a same-origin reverse proxy')
    args=parser.parse_args()
    if args.origin and (args.preview or args.library or not args.origin.startswith('https://')):
        parser.error('Remote use requires HTTPS without local library or preview')
    folder=Path.home()/'.sat-guide'
    folder.mkdir(exist_ok=True,mode=0o700)
    db=folder/('preview.sqlite' if args.preview else 'family.sqlite')
    create(args.port,db,args.library,args.preview,args.origin).serve_forever()
