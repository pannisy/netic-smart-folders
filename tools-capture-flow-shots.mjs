/* Recaptures every screenshot in the key-flows document at 2x, from the running
   prototype, by driving the real UI. Run: node capture.mjs  (needs npm run dev) */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT='/Users/pannisy/Documents/Codex/2026-12-02/referenced-chatgpt-conversation-this-is-an/outputs/netic-smart-folders-prototype/dist/flow-shots';
mkdirSync(OUT,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));

const b=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--force-color-profile=srgb','--font-render-hinting=none']});
const p=await b.newPage();
await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle0'});
await p.evaluateHandle('document.fonts.ready');

/* The inbox is nearly square; at the document's full column width that costs most
   of a page, so these are cropped from the top to a landscape slice. */
const shotCropped=async(sel,name,ratio)=>{
  const clip=await p.evaluate((sel,ratio)=>{
    const r=document.querySelector(sel).getBoundingClientRect();
    return {x:r.left,y:r.top,width:r.width,height:Math.min(r.height,r.width/ratio)};
  },sel,ratio);
  await p.screenshot({path:`${OUT}/${name}.jpg`,type:'jpeg',quality:92,clip});
  console.log(`${name}.jpg  ${Math.round(clip.width*2)}x${Math.round(clip.height*2)}`);
};

const shot=async(sel,name)=>{
  const el=await p.$(sel);
  if(!el) throw new Error('missing '+sel+' for '+name);
  await el.screenshot({path:`${OUT}/${name}.jpg`,type:'jpeg',quality:92});
  const bb=await el.boundingBox();
  console.log(`${name}.jpg  ${Math.round(bb.width*2)}x${Math.round(bb.height*2)}`);
};

// 1 - choosing a starting point
await shot('#chooseStep .choose-card','1-choose');

// into the builder
await p.click('[data-mode="describe"]'); await wait(200);
await p.click('#continueButton'); await wait(450);
await p.evaluateHandle('document.fonts.ready');

// 2 - the builder before anything is said
await shot('#definitionLayout','2-builder-empty');

// 3 - describing it, and the preview narrowing
for(const k of ['upset','review','leave']){ await p.click(`[data-dchip="${k}"]`); await wait(260); }
await shot('#definitionLayout','3-describing');

// 3b - a phrase Netic knows becomes an editable filter
await p.click('[data-dchip="fnew"]'); await wait(350);
/* the whole card is mostly description and exceptions; the point here is the
   sentence turning into a filter row, so crop to just that stretch */
const clip3b = await p.evaluate(()=>{
  const card=document.querySelector('.conditions-card').getBoundingClientRect();
  const ta=document.querySelector('#intentCondition').getBoundingClientRect();
  const list=document.querySelector('.condition-list').getBoundingClientRect();
  return {x:card.left-14, y:ta.top-34, width:card.width+28, height:(list.bottom+16)-(ta.top-34)};
});
await p.screenshot({path:`${OUT}/3b-derived-filter.jpg`,type:'jpeg',quality:92,clip:clip3b});
console.log(`3b-derived-filter.jpg  ${Math.round(clip3b.width*2)}x${Math.round(clip3b.height*2)}`);
await p.click('[data-undo-inferred]'); await wait(350);   // back to the six-match folder

// 5 - published
await p.click('#publish'); await wait(700);
await p.evaluateHandle('document.fonts.ready');
await shotCropped('.inbox-main','5-published',1.55);

// 4 - the correction dialog, on the "third time I have called" conversation
await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.inbox-main [data-vote="no"]')].filter(x=>x.offsetParent);
  rows[1].click();
});
await wait(500);
await shot('#conversationModal .modal-card','4-correction');

// confirm the misread, then 6 - what changed, with undo
await p.evaluate(()=>document.querySelectorAll('#conversationModal .refine-pick')[0].click());
await wait(200);
await p.evaluate(()=>document.querySelector('#conversationModal .refine-confirm').click());
await wait(600);
await shotCropped('.inbox-main','6-corrected-live',1.55);

// 7 - back to the builder, corrections already applied
await p.evaluate(()=>document.querySelector('[data-edit]').click());
await wait(700);
await p.evaluateHandle('document.fonts.ready');
await shot('#definitionLayout','7-edit-folder');

await b.close();
console.log('done');
