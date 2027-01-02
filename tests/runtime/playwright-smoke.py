import base64, json, os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[2]
rows=[{'row':i,'status':'ok'} for i in range(1,11)]
raw=json.dumps(rows,indent=2)
with sync_playwright() as pw,tempfile.TemporaryDirectory() as profile:
 ctx=pw.chromium.launch_persistent_context(profile,executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox',f'--disable-extensions-except={root}',f'--load-extension={root}'])
 def route(r):
  host=r.request.url.split('/')[2]
  editor={'gemini.google.com':'<rich-textarea><div class="ql-editor" contenteditable="true"></div></rich-textarea>', 'chatgpt.com':'<textarea id="prompt-textarea"></textarea>', 'claude.ai':'<div class="ProseMirror" contenteditable="true"></div>'}[host]
  r.fulfill(content_type='text/html',body='<style>textarea,[contenteditable]{display:block;width:500px;height:220px;white-space:pre-wrap}</style>'+editor+'<button id="send" onclick="window.sent++">Send</button><script>window.sent=0;document.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.defaultPrevented)window.enter=true});document.addEventListener("paste",e=>{window.pasteCancelled=e.defaultPrevented})</script>')
 ctx.route('**/*',lambda r:route(r) if r.request.is_navigation_request() else r.abort())
 p=ctx.pages[0]
 for domain in ['gemini.google.com','chatgpt.com','claude.ai']:
  p.goto('https://'+domain+'/app'); p.locator('#waterbrr-host').wait_for(state='attached')
  editor=p.locator('textarea,[contenteditable]'); editor.fill(raw)
  read=lambda: editor.evaluate('(e)=>e.tagName==="TEXTAREA"?e.value:e.innerText')
  before=read()
  c=ctx.new_cdp_session(p); doc=c.send('DOM.getDocument')['root']['nodeId']; host=c.send('DOM.querySelector',{'nodeId':doc,'selector':'#waterbrr-host'})['nodeId']; node=c.send('DOM.describeNode',{'nodeId':host,'depth':1,'pierce':True})['node']['shadowRoots'][0]; obj=c.send('DOM.resolveNode',{'backendNodeId':node['backendNodeId']})['object']['objectId']
  def shadow(fn,*args):
   return c.send('Runtime.callFunctionOn',{'objectId':obj,'functionDeclaration':fn,'arguments':[{'value':a} for a in args],'returnByValue':True})['result'].get('value')
  def click(label):
   xy=shadow('function(label){const b=[...this.querySelectorAll("button")].find(x=>x.textContent===label&&!x.hidden&&!x.disabled);if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}',label)
   assert xy,label
   p.mouse.click(*xy)
  def status(): return shadow('function(){return this.querySelector("p").textContent}')
  xy=shadow('function(){const r=this.querySelector("input").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}')
  p.mouse.click(*xy)
  click('waterbrr: Preview'); assert read()==before
  click('Cancel'); assert read()==before
  click('waterbrr: Preview'); click('Apply'); p.wait_for_timeout(200)
  assert status().startswith('Applied.'), (domain,status(),repr(read()))
  print(domain,status())
  cols,vals=json.loads(read().split(': ',1)[1]); assert [dict(zip(cols,v)) for v in vals]==rows
  assert p.evaluate('window.sent')==0
  click('Undo'); p.wait_for_timeout(200)
  assert read()==before,(domain,status(),repr(read()),repr(before))
  click('waterbrr: Preview'); editor.fill(raw+' '); assert status().startswith('Draft changed')
  editor.press('Enter'); assert p.evaluate('window.enter')
  p.locator('#send').click(); assert p.evaluate('window.sent')==1
  assert editor.evaluate('e=>e.dispatchEvent(new Event("paste",{bubbles:true,cancelable:true}))')
  editor.fill(raw); click('waterbrr: Preview'); editor.evaluate('e=>e.addEventListener("focus",()=>e.blur(),{once:true})'); p.locator('#send').focus(); click('Apply'); p.wait_for_timeout(200)
  assert status().startswith('Editor did not accept'),(domain,status()); assert read()==before
  print(domain,'preview/cancel/apply/undo/stale/declined/native events passed')
 ctx.unroute('**/*')
 p.goto('chrome://extensions')
 item=p.locator('extensions-item').filter(has_text='waterbrr').first
 item.wait_for()
 extid=item.evaluate('(el)=>el.id')
 p.set_viewport_size({'width':360,'height':650})
 p.goto('chrome-extension://'+extid+'/src/extension/private.html')
 p.locator('#source').fill('password="dummy secret"')
 p.locator('#redact').click()
 assert p.locator('#result').input_value()=='password="[REDACTED_1]"'
 p.locator('#copy').click()
 expect(p.locator('#status')).to_have_text('Redacted text copied.',timeout=3000)
 p.locator('#source').fill('nothing to redact')
 assert p.locator('#copy').is_disabled()
 p.locator('#clear').click()
 assert p.locator('#source').input_value()=='' and p.locator('#result').input_value()==''
 print('Private Paste: redaction, explicit copy, stale result invalidation and clear passed')
 with ctx.expect_page() as tab:
  p.locator('#workbench').click()
 p=tab.value
 p.wait_for_load_state()
 p.set_viewport_size({'width':1000,'height':920})
 assert p.locator('#engine option').count()==7
 line='The background process validates the incoming payload and forwards the normalized record to the internal review queue. '
 fence=chr(96)*3
 code=lambda n:fence+'python\n    def same():\n        return '+str(n)+'\n'+fence
 transcript='\n'.join('USER: '+line*3+'\nASSISTANT: '+line*3+('\n'+code(i) if i<2 else '') for i in range(10))
 url='https://example.test/long/repeated/path/segment?sample=value'
 cases=[('chroma',raw,'','JSON table'),('pruner','Never disclose the key. Retain the record for 30 days. '+line*30+'What does the background process do?','What does the background process do?',line.strip()),('splice','password="dummy secret"\n'+(url+' ')*15,'','_u1'),('delta',line*20+'\n    end\n\n',line*20+'\n  end\n','    end'),('chrysalis',transcript,'',code(0)),('xylem','<article><h2>Notes</h2><p>Keep this fact.</p><pre>    def f():\n        return 2</pre><p>Last paragraph.</p><script>window.injected=true</script></article>','','Last paragraph.')]
 for mode,text,extra,expected in cases:
  p.locator('#engine').select_option(mode)
  p.locator('#source').fill(text)
  if extra: p.locator('#extra').fill(extra)
  if mode=='delta':
   p.locator('#run').click()
   assert p.locator('#status').inner_text().startswith('Confirm')
   p.locator('#confirm').check()
  p.locator('#run').click()
  result=p.locator('#result').input_value()
  assert expected in result,(mode,p.locator('#status').inner_text(),result[:250])
  assert p.locator('#source').input_value()==text
  if mode=='splice':
   assert 'dummy secret' not in result
   p.locator('#restore').click()
   assert url in p.locator('#result').input_value() and 'dummy secret' not in p.locator('#result').input_value()
  if mode=='chrysalis': assert code(1) in result
  if mode=='xylem': assert '    def f():\n        return 2' in result and not p.evaluate('window.injected')
  print('Workbench',mode,'passed')
 p.locator('#engine').select_option('image')
 data=p.evaluate('''() => {const c=document.createElement('canvas');c.width=1024;c.height=768;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,1024,768);x.fillStyle='black';x.font='20px monospace';for(let i=0;i<5;i++)x.fillText('Test line '+i,360,280+i*24);return c.toDataURL('image/png').split(',')[1]}''')
 p.locator('#file').set_input_files({'name':'fixture.png','mimeType':'image/png','buffer':base64.b64decode(data)})
 p.locator('#run').click()
 expect(p.locator('#download')).to_be_visible(timeout=5000)
 p.wait_for_function("document.querySelector('#optimized').naturalWidth > 0")
 original,optimized=p.evaluate("['original','optimized'].map(id=>{const i=document.getElementById(id);return [i.naturalWidth,i.naturalHeight]})")
 assert optimized[0]*optimized[1]<original[0]*original[1],(original,optimized)
 with p.expect_download() as downloaded: p.locator('#download').click()
 assert downloaded.value.suggested_filename=='waterbrr-imagepack.png'
 if os.environ.get('WB_SCREENSHOT_DIR'):
  p.screenshot(path=str(Path(os.environ['WB_SCREENSHOT_DIR'])/'integrated-workbench.png'),full_page=True)
  p.set_viewport_size({'width':320,'height':780})
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
  p.screenshot(path=str(Path(os.environ['WB_SCREENSHOT_DIR'])/'integrated-mobile.png'),full_page=True)
 print('Workbench image passed:',original,'to',optimized)
 ctx.close()
