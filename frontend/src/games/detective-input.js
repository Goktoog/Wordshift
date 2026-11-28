export function bindDetectiveInput(scene, submit) {
  const doc=scene.ownerDocument;
  function keys(e){
    if(!scene.isConnected){unbind();return}
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    if(e.target.isContentEditable||e.target.closest?.('input,textarea,select,[contenteditable="true"]')||doc.querySelector('dialog[open]'))return;
    if(/^[\p{L}\p{N}]$/u.test(e.key)){
      e.preventDefault();
      submit(e.key.toLowerCase());
    }
  }
  // Solo navigation can replace the game before the round finishes.
  const observer=new window.MutationObserver(()=>{if(!scene.isConnected)unbind()});
  observer.observe(doc.getElementById('view')||doc.body,{childList:true});
  function unbind(){doc.removeEventListener('keydown',keys);observer.disconnect()}
  doc.addEventListener('keydown',keys);
  return unbind;
}
