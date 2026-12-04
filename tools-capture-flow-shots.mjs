/* Recaptures every screenshot in the key-flows document at 2x, from the running
   prototype, by driving the real UI. Run: node capture.mjs  (needs npm run dev)

   Every shot goes through shot(): the subject's box, grown by the same PAD on all
   four sides, so each image carries an identical margin of page background. Without
   that, a capture of a bordered card and a capture of a raw region get different
   edges, and the document's own 1px frame reads as wonky across the set. */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT='/Users/pannisy/Documents/Codex/2026-12-02/referenced-chatgpt-conversation-this-is-an/outputs/netic-smart-folders-prototype/dist/flow-shots';
const PAD=18;
mkdirSync(OUT,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));

const b=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--force-color-profile=srgb','--font-render-hinting=none']});
const p=await b.newPage();
await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
await p.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle0'});
await p.evaluateHandle('document.fonts.ready');

/* ratio caps how tall a shot may be relative to its width; the inbox is nearly
   square and would otherwise take most of a page. top/bottom override the subject's
   own edges when only a stretch of it is the point. */
const shot=async(sel,name,opts={})=>{
  const clip=await p.evaluate((sel,opts,PAD)=>{
    const r=document.querySelector(sel).getBoundingClientRect();
    const top=opts.top?document.querySelector(opts.top).getBoundingClientRect().top:r.top;
    const bottom=opts.bottom?document.querySelector(opts.bottom).getBoundingClientRect().bottom:r.bottom;
    const x=r.left-PAD, width=r.width+PAD*2;
    let y=top-PAD, height=(bottom-top)+PAD*2;
    if(opts.ratio) height=Math.min(height,width/opts.ratio);
    return {x,y,width,height};
  },sel,opts,PAD);
  await p.screenshot({path:`${OUT}/${name}.jpg`,type:'jpeg',quality:92,clip});
  console.log(`${name}.jpg  ${Math.round(clip.width*2)}x${Math.round(clip.height*2)}`);
};

// 1 - choosing a starting point
await shot('#chooseStep .choose-card','1-choose');

await p.click('[data-mode="describe"]'); await wait(200);
await p.click('#continueButton'); await wait(450);
await p.evaluateHandle('document.fonts.ready');

// 2 - the builder before anything is said
await shot('#definitionLayout','2-builder-empty');

// 3 - describing it, and the preview narrowing
for(const k of ['upset','review','leave']){ await p.click(`[data-dchip="${k}"]`); await wait(260); }
await shot('#definitionLayout','3-describing');

// 3b - a phrase Netic knows becomes an editable filter row
await p.click('[data-dchip="fnew"]'); await wait(350);
await shot('.conditions-card','3b-derived-filter',{top:'#intentCondition',bottom:'.condition-list'});
await p.click('[data-undo-inferred]'); await wait(350);   // back to the six-match folder

// 5 - published
await p.click('#publish'); await wait(700);
await p.evaluateHandle('document.fonts.ready');
await shot('.inbox-main','5-published',{ratio:1.55});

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
await shot('.inbox-main','6-corrected-live',{ratio:1.55});

// 7 - back to the builder, corrections already applied
await p.evaluate(()=>document.querySelector('[data-edit]').click());
await wait(700);
await p.evaluateHandle('document.fonts.ready');
await shot('#definitionLayout','7-edit-folder');

await b.close();
console.log('done');
