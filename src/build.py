import json,os
SRC=os.path.dirname(os.path.abspath(__file__))+'/'
d=json.load(open(SRC+'data.json'));h=open(SRC+'head.html',encoding='utf8').read();a=open(SRC+'app.js',encoding='utf8').read();shim=open(SRC+'shim.js',encoding='utf8').read()
body='<script id="data" type="application/json">'+json.dumps(d,ensure_ascii=False).replace('<','\\u003c')+'</script>\n<script>'+shim+'</script>\n<script>'+a+'</script></body></html>'
open(SRC+'../index.html','w',encoding='utf8').write(h+body)
