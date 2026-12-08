import {answerSound} from '../ui/feedback.js';
import {refreshBeforeStudy} from '../services/catalog.js';
import { $, escape, levels } from '../core/utils.js';
import { user, save } from '../core/state.js';
import { modal } from '../ui/modal.js';
import { header } from '../ui/header.js';
import { toast } from '../ui/feedback.js';
import { buildPlacementQuestions, placementResult, PER_LEVEL, PASS } from './level.js';

export function openPlacement(onDone,{fromWelcome=false,onExit}={}) {
 const owner=user;
 const exit=()=>{if(user===owner)onExit?.()};
 return refreshBeforeStudy(()=>{if(user===owner)showPlacement(onDone,fromWelcome,exit)},message=>{toast(message);exit()});
}
function reviewQuestion({level,number,word,options,correct,selected}){
 const skipped=selected===null;
 const choices=options.map((option,i)=>{
  const state=option===correct?'correct':i===selected?'wrong':'';
  const label=state==='correct'?'✓ Doğru cevap':state==='wrong'?'✕ Senin işaretlediğin şık':'';
  return `<li class="${state}"><span>${escape(option)}</span>${label?`<strong>${label}</strong>`:''}</li>`;
 }).join('');
 return `<article><p class="eyebrow">${skipped?'Boş soru':'Yanlış soru'} · ${escape(level)} · Soru ${number}</p><h4>${escape(word)}</h4>${skipped?'<p class="muted">Bu soruyu boş bıraktın.</p>':''}<ul>${choices}</ul></article>`;
}
function showPlacement(onDone,fromWelcome,exit) {
  const qs = buildPlacementQuestions(), active = levels.filter(l => qs[l]);
  if(!active.length){toast('A1 için 10 farklı soru hazırlanamadı.');exit();return}
  const missed=[];
  const actions = document.querySelector('#dialog .dialog-actions');
  modal('', () => false);
  actions.hidden = true;
  const restore = () => { actions.hidden = false; $('dialog').removeEventListener('close', restore);exit(); };
  $('dialog').addEventListener('close', restore);
  const close = () => $('dialog').close();
  const body = h => { $('modalBody').innerHTML = h; };

  const intro = () => {
    body(`<h2>Seviye belirleme sınavı</h2><p class="muted">A1'den başlayarak her seviyeden ${PER_LEVEL} kelime sorusu gelir. Bir seviyede en az ${PASS} doğru yaparsan bir üst seviyeye geçersin; yapamazsan sınav biter ve seviyen belirlenir. Tamamladığında sonuç profil seviyeni yeniden belirler. En fazla 60 soru (yaklaşık 5–6 dakika). Bu sınav kelime bilgini ölçer.</p><div class="actions"><button type="button" id="plStart" class="primary">Başla</button><button type="button" id="plCancel">Vazgeç</button></div>`);
    $('plStart').onclick = () => run(0, 0, {});
    $('plCancel').onclick = close;
  };

  const run = (li, qi, results) => {
    const l = active[li];
    if (!l) return finish(results);
    const { w, options } = qs[l][qi];
    body(`<p class="eyebrow">SEVİYE ${escape(l)} · SORU ${qi + 1}/${PER_LEVEL}</p><div class="progress"><i style="width:${Math.round((li * PER_LEVEL + qi) / (active.length * PER_LEVEL) * 100)}%"></i></div><h2>${escape(w.front)}</h2><div class="choices">${options.map((o, i) => `<button type="button" data-i="${i}">${escape(o)}</button>`).join('')}</div><button type="button" id="plSkip" class="section">Bilmiyorum →</button>`);
    const answer = selected => {
      const ok=selected===null?null:options[selected]===w.back;
      if(!ok)missed.push({level:l,number:qi+1,word:w.front,options,correct:w.back,selected});
      answerSound(ok);
      (results[l] ||= []).push(ok===true);
      if (qi + 1 < PER_LEVEL) return run(li, qi + 1, results);
      if (results[l].filter(Boolean).length >= PASS) return run(li + 1, 0, results);
      finish(results);
    };
    $('modalBody').querySelectorAll('[data-i]').forEach(b => b.onclick = () => answer(Number(b.dataset.i)));
    $('plSkip').onclick = () => answer(null);
  };

  const finish = results => {
    const level = placementResult(results);
    const before = user.level;
    user.placement = { level, date: new Date().toISOString().slice(0, 10), scores: Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.filter(Boolean).length])) };
    user.level=level;user.evidenceLevel=level;
    save(); header();
    const rows=Object.entries(results).map(([name,answers])=>{
      const correct=answers.filter(Boolean).length;
      const blank=missed.filter(q=>q.level===name&&q.selected===null).length;
      return `<div class="row"><strong>${escape(name)}</strong><span>${correct} doğru · ${answers.length-correct-blank} yanlış · ${blank} boş</span></div>`;
    }).join('');
    const eye='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" style="vertical-align:middle"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    function summary(){
      body(`<h2 tabindex="-1" id="plHeading">Tahmini seviyen: ${escape(level)}</h2><p class="muted">${before!==level?`Seviyen ${escape(before)} → ${escape(level)} olarak güncellendi.`:'Seviyen değişmedi.'}</p><h3>İstatistiklerim</h3>${rows}${missed.length?'':'<p>Tüm soruları doğru yanıtladın.</p>'}<div class="actions section">${missed.length?`<button type="button" id="plReview">${eye} Yanlışlarını gör</button>`:''}<button type="button" class="primary" id="plDone">Tamam</button></div>`);
      if(missed.length)$('plReview').onclick=()=>review(0);
      $('plDone').onclick=()=>{close();toast('Seviyen güncellendi.');onDone?.()};
      $('plHeading').focus();
    }
    function review(index){
      const last=index===missed.length-1;
      body(`<section class="placement-review"><h2 id="plHeading" tabindex="-1">Yanlışların ve boşların</h2><p class="muted">${index+1} / ${missed.length}</p>${reviewQuestion(missed[index])}</section><div class="actions"><button type="button" id="plBack">${index?'Önceki soru':'Özete dön'}</button><button type="button" class="primary" id="plNext">${last?'Sonuca dön':'Sonraki soru →'}</button></div>`);
      $('plBack').onclick=()=>index?review(index-1):summary();
      $('plNext').onclick=()=>last?summary():review(index+1);
      $('plHeading').focus();
    }
    summary();
  };
  if(fromWelcome)run(0,0,{});else intro();
}
