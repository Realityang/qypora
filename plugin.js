/* Local plugin for Typora 1.2.4 (Windows). No network requests. */
(function () {
  'use strict';
  if (window.__typoraQuestions) return;
  window.__typoraQuestions = {version: '1.0.2'};
  const boot = setInterval(() => {
    if (!window.File || !window.editor || !document.querySelector('#context-menu') || !window.reqnode) return;
    clearInterval(boot);
    try { start(); } catch(e) { console.error('[阅读疑问]', e); window.alert('阅读疑问插件加载失败：' + e.message); }
  }, 400);
  setTimeout(() => clearInterval(boot), 60000);
  function start() {
    const req = window.reqnode, path = req('path'), fs = req('fs');
    const base = path.join(req('process').env.APPDATA, 'Typora', 'reading-questions');
    const core = req(path.join(base, 'plugin', 'core.js'));
    const store = new core.Store(path.join(base, 'data'));
    const el = (tag, text, cls) => {
      const node = document.createElement(tag); if (text !== undefined) node.textContent = text;
      if (cls) node.className = cls; return node;
    };
    const style = el('style');
    style.textContent = `.rq-overlay{position:fixed;inset:0;z-index:999999;background:#0007;display:flex;align-items:center;justify-content:center}.rq-panel{background:var(--bg-color,#fff);color:var(--text-color,#222);width:720px;max-width:92vw;max-height:85vh;overflow:auto;padding:24px;border-radius:12px;box-shadow:0 16px 60px #0005;font-size:15px}.rq-panel h2{margin:0 0 14px}.rq-panel pre{white-space:pre-wrap;max-height:180px;overflow:auto;padding:12px;background:#8881;border-left:3px solid #4c89d8}.rq-panel textarea{width:100%;min-height:130px;resize:vertical;padding:10px;background:var(--bg-color,#fff);color:inherit;border:1px solid #8887;border-radius:6px}.rq-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}.rq-panel button{padding:7px 14px;border:1px solid #8885;border-radius:6px;background:var(--bg-color,#fff);color:inherit;cursor:pointer}.rq-panel button.rq-primary{background:#286fc4;color:white}.rq-meta{font-size:12px;opacity:.75;overflow-wrap:anywhere}.rq-card{border-top:1px solid #8884;padding:14px 0}.rq-error{color:#d54444;white-space:pre-wrap}.rq-menu{display:block!important}.rq-menu a{cursor:pointer}.rq-launch{position:fixed;right:24px;bottom:34px;z-index:9990;border:1px solid #8885;border-radius:20px;padding:8px 16px;background:var(--bg-color,#fff);color:var(--text-color,#222);box-shadow:0 2px 12px #0002;cursor:pointer}`;
    document.head.appendChild(style);
    let selected = null, selectionError = '', pending = null;
    let activeModal = null, cancelRestore = () => {};
    function captureView() {
      const nodes = new Set([document.scrollingElement, document.documentElement, document.body,
        ...document.querySelectorAll('content, #write, #write .CodeMirror-scroll')]);
      for (let n = document.querySelector('#write'); n; n = n.parentElement) nodes.add(n);
      return {file:File.bundle.filePath, write:document.querySelector('#write'), focus:document.activeElement,
        scroll:[...nodes].filter(Boolean).map(node=>({node, top:node.scrollTop, left:node.scrollLeft}))};
    }
    function restoreView(view) {
      cancelRestore();
      let stopped = false;
      const timers = [], events = ['wheel','touchstart','pointerdown','mousedown','keydown'];
      const stop = () => {
        stopped = true; timers.forEach(clearTimeout);
        events.forEach(name=>window.removeEventListener(name,stop,true));
      };
      cancelRestore = stop;
      const valid = () => !stopped && !activeModal && File.bundle.filePath === view.file &&
        document.querySelector('#write') === view.write;
      const restore = () => {
        if (!valid()) {stop();return;}
        view.scroll.forEach(({node,top,left})=>{
          if (!node.isConnected) return;
          const behavior = node.style.scrollBehavior;
          node.style.scrollBehavior = 'auto'; node.scrollTop = top; node.scrollLeft = left;
          node.style.scrollBehavior = behavior;
        });
      };
      if (!valid()) {stop();return;}
      // Focusing the editor's root/hidden CodeMirror input can reset its caret and scroll.
      // Leave editor focus to the next deliberate click; restore only non-editor controls.
      const focus = view.focus;
      if (focus && focus.isConnected && focus !== document.body && focus !== document.documentElement &&
          !(view.write && view.write.contains(focus))) focus.focus({preventScroll:true});
      restore();
      events.forEach(name=>window.addEventListener(name,stop,true));
      // Typora may defer scroll adjustment until after the closing event finishes.
      [0,50,200].forEach(delay=>timers.push(setTimeout(restore,delay)));
      timers.push(setTimeout(stop,250));
    }
    function takeSelection(target) {
      if (window.editor.sourceView && window.editor.sourceView.inSourceMode) return null;
      const s = window.getSelection(), write = document.querySelector('#write');
      if (!write) return null;
      const node = target && (target.nodeType === 1 ? target : target.parentElement);
      const wrapper = node && node.closest('.CodeMirror');
      const block = node && node.closest('[mdtype="fences"], .md-fences');
      const cm = (wrapper && wrapper.CodeMirror) || (block && window.editor.fences &&
        window.editor.fences.queue && window.editor.fences.queue[block.getAttribute('cid')]);
      let r, quote, before, after, renderedOffset;
      if (cm && write.contains(block || wrapper)) {
        // CodeMirror paints its selection; window.getSelection() is normally empty.
        if (cm.listSelections && cm.listSelections().length !== 1) {
          throw new Error('请一次选中一段连续代码后提问；暂不支持多个不连续选区。');
        }
        quote = cm.getSelection();
        if (!quote.trim()) return null;
        const code = cm.getValue(), from = cm.indexFromPos(cm.getCursor('from'));
        const to = cm.indexFromPos(cm.getCursor('to'));
        const pre = document.createRange(), post = document.createRange();
        pre.selectNodeContents(write); pre.setEndBefore(block || wrapper);
        post.selectNodeContents(write); post.setStartAfter(block || wrapper);
        before = pre.toString() + '\n' + code.slice(0, from);
        after = code.slice(to) + '\n' + post.toString();
        // Use the block boundary for heading lookup, never CodeMirror's rendered line DOM.
        r = document.createRange(); r.selectNode(block || wrapper); r.collapse(true);
      } else {
        if (!s || s.isCollapsed || !s.rangeCount) return null;
        r = s.getRangeAt(0);
        if (!write.contains(r.startContainer) || !write.contains(r.endContainer)) return null;
        quote = s.toString(); if (!quote.trim()) return null;
        const pre = document.createRange(); pre.selectNodeContents(write); pre.setEnd(r.startContainer, r.startOffset);
        const post = document.createRange(); post.selectNodeContents(write); post.setStart(r.endContainer, r.endOffset);
        before = pre.toString(); after = post.toString(); renderedOffset = before.length;
      }
      const headings = [];
      for (const h of write.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
        if (r.comparePoint(h, 0) > 0) break;
        const level = Number(h.tagName[1]); headings.length = level; headings[level-1] = h.textContent;
      }
      const markdown = window.getMarkdown();
      return {markdown, view:captureView(), anchor: core.capture({file: File.bundle.filePath, markdown, quote,
        heading: headings.filter(Boolean).join(' > '), before:before.slice(-600),
        after:after.slice(0,600), renderedOffset})};
    }
    function modal(title, originView) {
      cancelRestore();
      const view = activeModal ? activeModal.view : (originView || captureView());
      document.querySelectorAll('.rq-overlay').forEach(n=>n.remove());
      const overlay = el('div', undefined, 'rq-overlay'), panel = el('div', undefined, 'rq-panel');
      panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true'); panel.setAttribute('aria-label',title);
      const current = {view,overlay}; activeModal = current;
      const close = () => {
        if (activeModal !== current) return;
        overlay.remove(); activeModal = null; restoreView(view);
      };
      overlay.appendChild(panel); panel.appendChild(el('h2',title));
      // Dialog interaction must not reach Typora's document-level editor handlers.
      ['mousedown','mouseup','click','dblclick','contextmenu','keyup','keypress'].forEach(name=>
        overlay.addEventListener(name,e=>e.stopPropagation()));
      overlay.addEventListener('keydown',e=>{
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        if (e.key === 'Tab') {
          const nodes = [...panel.querySelectorAll('button,textarea,input')];
          const first=nodes[0], last=nodes[nodes.length-1];
          if (e.shiftKey && document.activeElement===first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement===last) { e.preventDefault(); first.focus(); }
        }
      });
      document.body.appendChild(overlay);
      return {panel, close};
    }
    function button(parent, label, action, primary) {
      const b = el('button',label,primary?'rq-primary':''); b.type='button'; b.onclick=action; parent.appendChild(b); return b;
    }
    function ask(saved) {
      try {
        const item = saved ? {anchor:saved} : selected;
        if (!item) throw new Error(selectionError || '请先在正文或代码块中选中文字，再右键选择“我有疑问”。暂不支持源码模式。');
        const {panel,close} = modal(saved?'编辑疑问':'我有疑问',item.view);
        panel.appendChild(el('p',item.anchor.heading || '当前文档', 'rq-meta'));
        panel.appendChild(el('pre',item.anchor.quote));
        const input = el('textarea'); input.placeholder='关于这段内容，我想问……'; input.setAttribute('aria-label','我的问题');
        input.value=saved?saved.question:''; panel.appendChild(input);
        const error=el('p','','rq-error'); panel.appendChild(error);
        const actions=el('div',undefined,'rq-actions');panel.appendChild(actions);
        button(actions,'取消',close);
        const save=()=>{try {store.save(item.anchor,input.value,item.markdown,saved); close();} catch(e){error.textContent='保存失败：'+e.message;}};
        button(actions,'保存疑问',save,true);
        input.addEventListener('keydown',e=>{if(e.ctrlKey && e.key==='Enter'){e.preventDefault();save();}});
        input.focus({preventScroll:true});
      } catch(e) {window.alert(e.message);}
    }
    function manage() {
      try {
        const file=File.bundle.filePath;
        if (!file) throw new Error('请先保存当前文档。');
        const records=store.list(file);
        const {panel,close}=modal('阅读疑问 · '+records.length+' 条');
        panel.appendChild(el('p',file,'rq-meta'));
        const label=el('label'), full=el('input');full.type='checkbox'; label.appendChild(full);
        label.appendChild(document.createTextNode(' 导出时附上提问时的完整文档快照（内容较长）'));panel.appendChild(label);
        const error=el('p','','rq-error');panel.appendChild(error);
        const actions=el('div',undefined,'rq-actions');panel.appendChild(actions);
        const output=()=>core.exportMarkdown(records,full.checked?r=>store.snapshot(r):undefined);
        const attempt=fn=>{try{if(!records.length)throw new Error('当前文档还没有疑问。');fn();}catch(e){error.textContent=e.message;}};
        button(actions,'关闭',close);
        button(actions,'复制给 AI',()=>attempt(()=>{req('electron').clipboard.writeText(output());error.textContent='已复制，可粘贴给 AI。';}));
        button(actions,'导出 Markdown',()=>attempt(()=>{
          const dir=path.join(base,'exports');fs.mkdirSync(dir,{recursive:true});
          const name=path.basename(file,path.extname(file))+'-疑问-'+Date.now()+'.md';
          const dest=path.join(dir,name);fs.writeFileSync(dest,output(),{encoding:'utf8',flag:'wx'});
          error.textContent='已导出：'+dest;req('electron').shell.showItemInFolder(dest);
        }),true);
        if(!records.length)panel.appendChild(el('p','选中正文 → 右键“我有疑问” → 输入并保存。'));
        records.forEach((r,i)=>{
          const card=el('div',undefined,'rq-card');card.appendChild(el('strong',`${i+1}. ${r.question}`));
          card.appendChild(el('p',r.heading,'rq-meta'));card.appendChild(el('pre',r.quote));
          button(card,'编辑问题',()=>ask(r));panel.appendChild(card);
        });
        actions.querySelector('button').focus({preventScroll:true});
      } catch(e){window.alert('读取疑问失败：'+e.message);}
    }
    // Preserve the selection before CodeMirror/Typora process the right mouse button.
    document.addEventListener('mousedown',e=>{
      pending = null;
      if (e.button !== 2 || e.target.closest('.rq-overlay')) return;
      try {
        pending = {item:takeSelection(e.target), file:File.bundle.filePath, target:e.target,
          block:e.target.closest('.CodeMirror, [mdtype="fences"], .md-fences'), time:Date.now()};
      } catch(err) {pending = {error:err.message, file:File.bundle.filePath, target:e.target, time:Date.now()};}
    },true);
    document.addEventListener('contextmenu',e=>{
      if (e.target.closest('.rq-overlay')) return;
      const old = pending; pending = null; selected = null; selectionError = '';
      const sameGesture = old && old.file === File.bundle.filePath && Date.now()-old.time < 2000 &&
        (old.target === e.target || (old.block && old.block.contains(e.target)));
      if (sameGesture && !(window.editor.sourceView && window.editor.sourceView.inSourceMode)) {
        selected = old.item; selectionError = old.error || '';
      }
      if (!selected && !selectionError) {
        try {selected=takeSelection(e.target);} catch(err){selectionError=err.message;console.warn(err);}
      }
    },true);
    for (const menu of document.querySelectorAll('#context-menu, #context-menu-for-source')) {
      for (const [name,action] of [['我有疑问',()=>ask()],['疑问汇总 / 导出',manage]]) {
        const li=el('li',undefined,'rq-menu'), a=el('a',name);a.setAttribute('role','menuitem');li.appendChild(a);
        li.addEventListener('mousedown',e=>{e.preventDefault();e.stopPropagation();});
        li.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();
          menu.classList.remove('show');action();});
        menu.appendChild(li);
      }
    }
    const launch=el('button','疑问 / 导出','rq-launch');launch.onclick=e=>{e.stopPropagation();manage();};document.body.appendChild(launch);
    window.__typoraQuestions.open=manage;
  }
})();
