const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const core=require('../core');
test('context menu → question → durable save → edit → copy/export; document switch keeps original anchor',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'typora-questions-ui-'));
  const dom=new JSDOM('<head></head><body><div id="write"><h1>Rust 到 Go</h1><h2>阶段一</h2><p>这里解释所有权与生命周期。</p><p>这是后文。</p></div><ul id="context-menu"></ul><ul id="context-menu-for-source"></ul></body>',{runScripts:'outside-only'});
  t.after(()=>{dom.window.close();fs.rmSync(root,{recursive:true,force:true});});
  const w=dom.window,d=w.document;let clipboard='',exported='',alerts=[];
  const file=path.join(root,'中文文档.md'), markdown='# Rust 到 Go\n## 阶段一\n这里解释所有权与生命周期。\n这是后文。';
  w.File={bundle:{filePath:file}};w.editor={sourceView:{inSourceMode:false}};w.getMarkdown=()=>markdown;
  w.alert=msg=>alerts.push(msg);
  w.reqnode=name=>name==='process'?{env:{APPDATA:root}}:name.endsWith('core.js')?core:name==='electron'?{clipboard:{writeText:s=>clipboard=s},shell:{showItemInFolder:p=>exported=p}}:require(name);
  w.eval(fs.readFileSync(path.join(__dirname,'../plugin.js'),'utf8'));
  await new Promise(r=>setTimeout(r,500));
  assert.equal(d.querySelectorAll('#context-menu .rq-menu').length,2);
  const p=d.querySelector('#write p'),range=d.createRange();range.setStart(p.firstChild,4);range.setEnd(p.firstChild,7);
  w.getSelection().addRange(range);
  p.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true}));
  w.getSelection().removeAllRanges(); // Typora can clear the selection after opening its menu.
  d.querySelector('#context-menu a').click();
  assert.equal(d.querySelector('.rq-panel pre').textContent,'所有权');
  const input=d.querySelector('.rq-panel textarea');input.value='为什么 Go 不需要 Rust 的所有权机制？';
  w.File.bundle.filePath=path.join(root,'another.md'); // Save must retain the originally captured document.
  const click=text=>[...d.querySelectorAll('.rq-panel button')].find(b=>b.textContent===text).click();
  click('保存疑问');assert.equal(d.querySelector('.rq-overlay'),null);
  const store=new core.Store(path.join(root,'Typora','reading-questions','data'));
  assert.equal(store.list(file).length,1);assert.equal(store.list(w.File.bundle.filePath).length,0);
  assert.equal(store.list(file)[0].heading,'Rust 到 Go > 阶段一');
  w.File.bundle.filePath=file;d.querySelector('.rq-launch').click();click('编辑问题');
  d.querySelector('.rq-panel textarea').value='请比较两者的内存管理。';click('保存疑问');
  d.querySelector('.rq-launch').click();click('复制给 AI');assert.ok(clipboard.includes('请比较两者的内存管理。'));
  assert.ok(clipboard.includes('所有权'));assert.ok(clipboard.includes('这是后文。'));
  d.querySelector('.rq-panel input').checked=true;click('导出 Markdown');
  assert.ok(fs.readFileSync(exported,'utf8').includes(markdown));
  click('关闭');w.editor.sourceView.inSourceMode=true;
  p.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true}));d.querySelector('#context-menu a').click();
  assert.ok(alerts[0].includes('暂不支持源码模式'));assert.equal(store.list(file).length,1);
});
test('real CodeMirror: forward/reverse, multiline, right-click selection loss and stale selection isolation',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'qypora-cm-test-'));
  const dom=new JSDOM('<head></head><body><div id="write"><h1>Rust</h1><h2>变量</h2><p>代码前文</p><pre class="md-fences" mdtype="fences" cid="c1"></pre><p id="after">代码后文</p></div><ul id="context-menu"></ul></body>',{runScripts:'outside-only',pretendToBeVisual:true});
  t.after(()=>{dom.window.close();fs.rmSync(root,{recursive:true,force:true});});
  const w=dom.window,d=w.document,alerts=[];
  // jsdom supplies DOM/selection but no layout; only CodeMirror's measurement needs stubbing.
  w.Range.prototype.getBoundingClientRect=()=>({left:0,right:10,top:0,bottom:10,width:10,height:10});
  w.Range.prototype.getClientRects=()=>[];
  w.eval(fs.readFileSync(require.resolve('codemirror/lib/codemirror.js'),'utf8'));
  const code='fn main() {\n    let mut index = 0;\n    index += 1;\n}';
  const block=d.querySelector('.md-fences');
  const cm=w.CodeMirror(block,{value:code});
  const wrapper=cm.getWrapperElement();
  const markdown='# Rust\n## 变量\n代码前文\n```rust\n'+code+'\n```\n代码后文';
  const file=path.join(root,'test.md');
  w.File={bundle:{filePath:file}};
  w.editor={sourceView:{inSourceMode:false},fences:{queue:{c1:cm}}};
  w.getMarkdown=()=>markdown;w.alert=message=>alerts.push(message);
  w.reqnode=name=>name==='process'?{env:{APPDATA:root}}:name.endsWith('core.js')?core:require(name);
  w.eval(fs.readFileSync(path.join(__dirname,'../plugin.js'),'utf8'));
  await new Promise(r=>setTimeout(r,500));
  const open=(target=wrapper)=>{target.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true}));d.querySelector('#context-menu a').click();};
  const save=question=>{d.querySelector('.rq-panel textarea').value=question;[...d.querySelectorAll('.rq-panel button')].find(b=>b.textContent==='保存疑问').click();};
  cm.setSelection({line:1,ch:4},{line:1,ch:11});w.getSelection().removeAllRanges();
  assert.equal(w.getSelection().toString(),'');open();
  assert.equal(d.querySelector('.rq-panel pre').textContent,'let mut');save('可变性？');
  assert.equal(d.querySelector('.rq-overlay'),null,d.querySelector('.rq-error')?.textContent);
  const store=new core.Store(path.join(root,'Typora','reading-questions','data'));
  const record=store.list(file)[0];
  assert.equal(record.heading,'Rust > 变量');assert.ok(record.before.includes('fn main() {'));
  assert.ok(record.before.includes('代码前文'));assert.ok(record.after.includes('index = 0;'));
  assert.ok(record.after.includes('代码后文'));assert.equal(record.locator.candidates[0].line,6);
  // Reverse multiline selection, then lose the editor selection between mousedown and contextmenu.
  cm.setSelection({line:2,ch:9},{line:1,ch:4});const expected=cm.getSelection();
  wrapper.dispatchEvent(new w.MouseEvent('mousedown',{bubbles:true,button:2}));
  cm.setCursor({line:0,ch:0});open();
  assert.equal(d.querySelector('.rq-panel pre').textContent,expected);save('跨行问题');
  // A stale code selection must not leak into right-clicking an unrelated paragraph.
  cm.setSelection({line:1,ch:4},{line:1,ch:11});open(d.querySelector('#after'));
  assert.equal(d.querySelector('.rq-overlay'),null);assert.equal(alerts.length,1);
  // Typora's fences queue also works when the wrapper property is unavailable.
  delete wrapper.CodeMirror;open();assert.equal(d.querySelector('.rq-panel pre').textContent,'let mut');save('备用接口');
  cm.setSelections([{anchor:{line:0,ch:0},head:{line:0,ch:2}},{anchor:{line:1,ch:4},head:{line:1,ch:7}}]);
  open();assert.ok(alerts[1].includes('不连续'));assert.equal(store.list(file).length,3);
  w.editor.sourceView.inSourceMode=true;open();assert.ok(alerts[2].includes('源码模式'));
});
