/* Project Pole Position: Firebase back end.
   Makes the app's database, user and download calls work on GitHub Pages + Firebase.
   Pupils sign in anonymously (no accounts). The teacher signs in with email and password.
   Needs firebase-config.js (window.firebaseConfig) and the Firebase "compat" scripts loaded first. */
(function(){
  'use strict';
  var cfg=window.firebaseConfig;
  window.__noClaude=true;                       /* the Claude-written commentary option is not available here */
  var ready=null,auth=null,fs=null,admin=false,uid=null;

  /* Firestore cannot store arrays inside arrays, so those are wrapped on the way in and unwrapped on the way out. */
  function enc(v){
    if(v===undefined||typeof v==='function')return null;
    if(Array.isArray(v))return v.map(function(x){return Array.isArray(x)?{_nest:enc(x)}:enc(x);});
    if(v&&typeof v==='object'){var o={};Object.keys(v).forEach(function(k){if(v[k]!==undefined)o[k]=enc(v[k]);});return o;}
    if(typeof v==='number'&&!isFinite(v))return null;
    return v;
  }
  function dec(v){
    if(Array.isArray(v))return v.map(dec);
    if(v&&typeof v==='object'){
      var k=Object.keys(v);
      if(k.length===1&&k[0]==='_nest')return dec(v._nest);
      var o={};k.forEach(function(q){o[q]=dec(v[q]);});return o;
    }
    return v;
  }
  function wrapSnap(s){return {id:s.id,exists:!!s.exists,data:function(){var d=s.data();return d?dec(d):undefined;}};}
  function wrapQuery(s){return {docs:s.docs.map(wrapSnap),size:s.size,empty:s.empty,forEach:function(f){this.docs.forEach(f);}};}

  function dbApi(){
    return {
      doc:function(path){
        var ref=fs.doc(path);
        return {
          get:function(){return ref.get().then(wrapSnap);},
          set:function(d){return ref.set(enc(d));},
          update:function(d){return ref.update(enc(d));},
          delete:function(){return ref.delete();},
          onSnapshot:function(next,err){return ref.onSnapshot(function(s){next(wrapSnap(s));},err||function(){});}
        };
      },
      collection:function(path){
        var ref=fs.collection(path);
        return {
          get:function(){return ref.get().then(wrapQuery);},
          doc:function(id){return dbApi().doc(path+'/'+id);},
          onSnapshot:function(next,err){return ref.onSnapshot(function(s){next(wrapQuery(s));},err||function(){});}
        };
      }
    };
  }

  function init(){
    if(ready)return ready;
    ready=new Promise(function(resolve,reject){
      if(!window.firebase||!cfg||!cfg.apiKey){reject(new Error('Firebase is not configured'));return;}
      try{
        if(!firebase.apps.length)firebase.initializeApp(cfg);
        auth=firebase.auth();fs=firebase.firestore();
      }catch(e){reject(e);return;}
      var first=true;
      auth.onAuthStateChanged(function(u){
        if(u){uid=u.uid;var tl=window.teacherEmails;admin=!u.isAnonymous&&(!tl||!tl.length||tl.map(function(x){return String(x).toLowerCase();}).indexOf(String(u.email||'').toLowerCase())>=0);if(first){first=false;resolve();}}
        else if(first){auth.signInAnonymously().catch(reject);}
      });
    });
    return ready;
  }

  /* ---- teacher sign-in dialog ---- */
  function teacherLogin(){
    var ex=document.getElementById('fbLogin');if(ex){ex.hidden=false;return;}
    var d=document.createElement('div');d.id='fbLogin';
    d.style.cssText='position:fixed;inset:0;z-index:3000;background:rgba(10,16,28,.72);display:grid;place-items:center;padding:16px';
    d.innerHTML='<form style="background:#fff;color:#0f1b2d;border-radius:12px;padding:20px;max-width:340px;width:100%;display:grid;gap:10px;font:15px system-ui,sans-serif"><b style="font-size:18px">Teacher sign-in</b>'+
      '<button type="button" id="fbGoogle" style="padding:10px;background:#fff;border:1px solid #888;border-radius:6px;font-size:15px">Sign in with Google</button><div style="text-align:center;color:#666;font-size:12px">or use an email and password</div>'+
      '<label>Email<input type="email" name="e" autocomplete="username" style="width:100%;padding:8px;box-sizing:border-box"></label>'+
      '<label>Password<input type="password" name="p" autocomplete="current-password" style="width:100%;padding:8px;box-sizing:border-box"></label>'+
      '<div id="fbLoginMsg" role="status" style="color:#bb2d1f;min-height:1.2em;font-size:13px"></div>'+
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" id="fbLoginX" style="padding:8px 12px">Cancel</button><button type="submit" style="padding:8px 14px;background:#1b4fd8;color:#fff;border:0;border-radius:6px">Sign in</button></div></form>';
    document.body.appendChild(d);
    d.querySelector('#fbLoginX').onclick=function(){d.hidden=true;};
    d.querySelector('#fbGoogle').onclick=function(){var msg=d.querySelector('#fbLoginMsg');msg.textContent='Opening Google…';init().then(function(){return auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());}).then(function(){location.reload();},function(e){msg.textContent=(e&&e.code==='auth/popup-blocked')?'Your browser blocked the Google window. Allow pop-ups for this site and try again.':'Google sign-in did not complete.';});};
    d.querySelector('form').onsubmit=function(ev){
      ev.preventDefault();var f=ev.target,msg=d.querySelector('#fbLoginMsg');msg.textContent='Signing in…';
      init().then(function(){return auth.signInWithEmailAndPassword(f.e.value.trim(),f.p.value);}).then(function(){location.reload();},function(){msg.textContent='That email or password was not accepted.';});
    };
  }
  window.__teacherLogin=teacherLogin;
  window.__teacherLogout=function(){return init().then(function(){return auth.signOut();}).then(function(){location.reload();});};

  /* ---- downloads (a normal browser download) ---- */
  var downloads={save:function(o){
    return new Promise(function(res,rej){
      try{
        var type=/\.csv$/i.test(o.filename)?'text/csv;charset=utf-8':(/\.html?$/i.test(o.filename)?'text/html;charset=utf-8':'text/plain;charset=utf-8');
        var b=new Blob([o.data],{type:type}),a=document.createElement('a');
        a.href=URL.createObjectURL(b);a.download=o.filename;document.body.appendChild(a);a.click();
        setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);res({});
      }catch(e){rej(e);}
    });
  }};

  window.claude={use:function(name){
    if(name==='downloads')return Promise.resolve(downloads);
    if(name==='db')return init().then(dbApi,function(){return null;});
    if(name==='user')return init().then(function(){return {canEdit:function(){return admin;},isOwner:function(){return admin;},can:function(){return admin;},id:function(){return Promise.resolve(uid);}};},function(){return null;});
    return Promise.resolve(null);
  }};
})();
