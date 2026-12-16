/* SHINDO V498 — isolated full reset. Never clear another game's storage. */
(()=>{
 'use strict';
 const FORCE_EPOCH='2026-12-16-v717-1'; // Set a new nonempty value only for an intentional global reset.
 const EPOCH='__shindo_reset_epoch', PENDING='__shindo_reset_pending', GENERATION='__shindo_reset_generation', SESSION='__shindo_reset_session_generation';
 const BOOT='shindo_v417_boot_target', DB='shindo_save_archive_v497';
 const gameKey=/^(?:shindo[_-]|svter[_-]|kamille[_-]|sh[_-]browser[_-])/i; // Original V417 game scope.
 const keys=store=>Array.from({length:store.length},(_,i)=>store.key(i)).filter(k=>k&&gameKey.test(k));
 // V731: only an explicit completed-game replay may retain read history.
 const READ_PREFIX='shindo_skip_read_v731_', ROUND=READ_PREFIX+'round', REPLAY='replay-v731:';
 const clearGame=(store,preserveRead=false)=>{for(const k of keys(store))if(!preserveRead||(!k.startsWith(READ_PREFIX)&&!k.startsWith("shindo_ending_collection_v739_")))store.removeItem(k);};
 function advanceRound(){
  try{const n=Number(localStorage.getItem(ROUND)),round=Number.isSafeInteger(n)&&n>=1?n:1;
   if(round<Number.MAX_SAFE_INTEGER)localStorage.setItem(ROUND,String(round+1));
  }catch(_){}
 }
 const nonce=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
 const needsReset=()=>!!localStorage.getItem(PENDING)||!!(FORCE_EPOCH&&localStorage.getItem(EPOCH)!==FORCE_EPOCH);
 const resetURL=title=>{const url=new URL('shindo-reset-v498.html',location.href);if(title)url.searchParams.set('title','1');return url.href;};
 function navigate(title,startup=false){
  if(startup){
   // This runs in a parser-blocking head script. Keep the old application inert
   // during navigation so it cannot re-create cleared state or start media.
   document.documentElement.style.visibility='hidden';
   document.write('<template id="shindo-reset-redirecting-v498">');
  }
  location.replace(resetURL(title));
 }
 function syncSession(title=false){
  const generation=localStorage.getItem(GENERATION);
  if(generation&&sessionStorage.getItem(SESSION)!==generation){
   const hadSession=keys(sessionStorage).length>0;
   clearGame(sessionStorage);sessionStorage.setItem(SESSION,generation);
   if(title||hadSession)sessionStorage.setItem(BOOT,'title');
  }else if(title)sessionStorage.setItem(BOOT,'title');
 }
 function deleteArchive(status){
  return new Promise((resolve,reject)=>{
   if(!window.indexedDB){reject(new Error('IndexedDB를 사용할 수 없습니다.'));return;}
   let req;
   try{req=indexedDB.deleteDatabase(DB);}catch(error){reject(error);return;}
   req.onblocked=()=>status('다른 신도 탭을 모두 닫아 주세요. 저장소 연결이 해제되면 자동으로 계속됩니다.');
   req.onerror=()=>reject(req.error||new Error('저장기록 삭제에 실패했습니다.'));
   req.onsuccess=()=>resolve();
  });
 }
 if(document.currentScript?.dataset.shindoResetMode==='reset'){
  const statusEl=document.getElementById('reset-status'), retry=document.getElementById('reset-retry');
  const status=message=>{statusEl.textContent=message;};
  let running=false;
  async function run(){
   if(running)return;running=true;retry.hidden=true;
   try{
    let title=new URL(location.href).searchParams.get('title')==='1';
    const task=async()=>{
     title=title||!!localStorage.getItem(PENDING);
     if(needsReset()){
      title=title||keys(localStorage).length>0||keys(sessionStorage).length>0;
      const pending=localStorage.getItem(PENDING);
      status('저장기록과 대화 스크립트를 초기화하고 있습니다.');
      // Delete the archive before clearing the small state. A blocked or failed
      // IDB deletion does not acknowledge the reset or discard local progress.
      await deleteArchive(status);
      const replay=typeof pending==='string'&&pending.startsWith(REPLAY)&&(!FORCE_EPOCH||localStorage.getItem(EPOCH)===FORCE_EPOCH);
      clearGame(localStorage,replay);clearGame(sessionStorage);
      if(replay)advanceRound();
      const generation=nonce();
      localStorage.setItem(GENERATION,generation);
      if(FORCE_EPOCH)localStorage.setItem(EPOCH,FORCE_EPOCH);
      if(localStorage.getItem(PENDING)===pending)localStorage.removeItem(PENDING);
      sessionStorage.setItem(SESSION,generation);
     }
     // A second tab may have finished the reset while this page waited.
     syncSession(title);
     if(needsReset())throw new Error('새 초기화 요청이 있습니다. 다시 시도해 주세요.');
    };
    if(navigator.locks?.request)await navigator.locks.request('shindo-full-reset-v498',task);else await task();
    status('초기화가 완료되었습니다.');
    location.replace(new URL('index.html',location.href).href);
   }catch(error){console.error('[SHINDO V498] reset',error);status('초기화를 완료하지 못했습니다. 다른 신도 탭을 닫고 다시 시도해 주세요.');retry.hidden=false;running=false;}
  }
  retry.addEventListener('click',run);run();return;
 }
 // Main document: this script must precede all other application scripts.
 window.SHINDO_requestFullResetV498=(mode)=>{
  localStorage.setItem(PENDING,(mode==='replay-v731'?REPLAY:'')+nonce());
  navigate(true);
 };
 try{
  // V590: diagnostic/safe entry must not trigger a historical forced reset.
  // Explicitly requested resets still run through the existing reset workflow.
  // V591: the newly requested one-time reset also applies to safe entry.
  if(window.SHINDO_SAFE_ENTRY===true&&!needsReset())return;
  if(needsReset()){
   navigate(!!localStorage.getItem(PENDING)||keys(localStorage).length>0||keys(sessionStorage).length>0,true);return;
  }
  syncSession();
  // Updated tabs leave the application as soon as another tab requests a reset.
  window.addEventListener('storage',event=>{
   if(event.key===PENDING&&event.newValue){navigate(true);return;}
   if(event.key===GENERATION&&event.newValue&&event.newValue!==sessionStorage.getItem(SESSION))navigate(true);
  });
 }catch(error){console.error('[SHINDO V498] reset preflight',error);navigate(false,true);}
})();
