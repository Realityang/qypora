const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {hash,locate,capture,Store,exportMarkdown}=require('../core');
test('unique, repeated and formatted source anchors never invent a line',()=>{
  assert.deepEqual(locate('# A\nhello\nworld','hello\nworld').candidates,[{start:4,line:2,endLine:3}]);
  assert.equal(locate('重复\n重复','重复').kind,'ambiguous');
  assert.equal(locate('**加粗**文字','加粗文字').kind,'rendered-only');
  assert.equal(locate('abc','').kind,'rendered-only');
});
test('durable records, multiple windows, edits and frozen document snapshots',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'typora-questions-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const a=new Store(root),b=new Store(root), markdown='# 标题\n原文';
  const anchor=capture({file:path.join(root,'文档.md'),markdown,quote:'原文',heading:'标题',before:'标题',after:''});
  const first=a.save(anchor,'为什么？',markdown); b.save(anchor,'怎么做？',markdown);
  assert.equal(a.list(anchor.file).length,2);
  a.save(first,'修改后的问题',undefined,first);
  assert.equal(b.list(anchor.file).find(r=>r.id===first.id).question,'修改后的问题');
  assert.equal(b.snapshot(first),markdown);
  assert.equal(first.snapshot,hash(markdown));
  assert.throws(()=>a.save(anchor,' ',markdown));
  assert.throws(()=>a.save(anchor,'问题','changed'));
  assert.equal(a.list(path.join(root,'其他.md')).length,0);
});
test('export includes context and safe fences; full snapshots deduplicated',()=>{
  const anchor=capture({file:'D:\\笔记.md',markdown:'引用',quote:'引用',heading:'章 > 节',before:'前文',after:'后文'});
  const r={...anchor,id:'a',question:'代码 ```\n如何解释'};
  const output=exportMarkdown([r,{...r,id:'b'}],()=> '完整文档');
  for(const text of ['前文','后文','章 > 节','D:\\笔记.md',anchor.snapshot,'````\n代码 ```'])assert.ok(output.includes(text));
  assert.equal(output.split('## 完整文档快照').length,2);
  assert.throws(()=>capture({file:'',markdown:'x',quote:'x'}));
});
