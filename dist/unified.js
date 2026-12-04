/* Variant C — two screens, one builder, one input.
   The brief says a folder can use structured rules, conversation logic, or both, so the
   builder does not make you choose a kind up front — and neither does the input. One
   description box says what the folder is about. Under it, filters narrow the result,
   and by-name overrides settle the handful that rules will never get right: three tiers
   of the same control, each more specific than the last.

   The description's meaning is NOT enumerated back to the operator. A real classifier
   reads nuance that has no name to put in a row, so a list of named conversation
   signals would teach a model of the product that gets less true as the model gets
   better. The sentence is the representation of meaning. Filters are listed because
   they are genuinely finite, discrete and editable — that is the difference, and it is
   a fact about the thing, not a taxonomy the operator has to learn. */

if (variant === 'unified') document.body.classList.add('v-unified');


/* Two outcomes, not three. A "needs review" bucket asks the operator to manage the
   model's uncertainty, which is the system's job; a dispatcher thinks in terms of what
   is in the folder and what is not. Borderline conversations therefore land IN — the
   folder is built to over-flag, because missing a hot lead costs a job and an extra
   conversation costs five seconds of reading — and carry a quieter label so they are
   still scannable. */
if (variant === 'unified') {
  const baseClassifyUnified = classify;
  window.classify = function () {
    const semanticActive=groups(state.intent||'').some(c=>!structuredConcepts?.has(c.key));
    return baseClassifyUnified().map(r => {
      if(semanticActive&&!hits(r).length&&state.votes.get(r.id)!=='yes')return{...r,score:-99,reasons:['Conversation meaning doesn’t match'],bucket:'excluded'};
      return r.bucket === 'review' ? { ...r, bucket: 'matches' } : r;
    });
  };
}

function weak(r) { return !(r.score >= 3 || r.outcome === 'Escalated'); }

function defined() {
  return !!(state.intent || '').trim() || $$('.condition-row.structured').length > 0;
}

/* ---- what the description can say ----
   Two vocabularies, one box. The conversation phrases are read as meaning; the
   customer-detail phrases are recognised and lifted out as rules. Both appear as
   suggestions under the same box so the box itself teaches that it takes either. */

const fieldPhrases = {
  fnew: { text: 'new customers',              probe: 'new customer',  label: 'New customers',        icon: 'ph-user-plus' },
  funb: { text: 'never booked',               probe: 'never booked',  label: 'Never booked',         icon: 'ph-calendar-x' },
  fmem: { text: 'are active members',         probe: 'active member', label: 'Active members',       icon: 'ph-seal-check' },
  flsa: { text: 'came from Google LSA',       probe: 'google lsa',    label: 'From Google LSA',      icon: 'ph-megaphone' },
  frep: { text: 'are asking about a replacement', probe: 'replacement', label: 'Replacement request', icon: 'ph-wrench' },
  fmnt: { text: 'are due for maintenance',    probe: 'maintenance',   label: 'Due for maintenance',  icon: 'ph-gauge' }
};

/* A conversation signal the operator removes from the list stays removed while the
   words that produced it are still in the description — the same bargain the derived
   rules make, so the two behave alike. */
const droppedConcepts = new Set();

const structuredConcepts = new Set(['replacement','renewal','maintenance','unbooked']);
const semanticHitsOnly = hits;
window.hits = r => semanticHitsOnly(r).filter(c => !structuredConcepts.has(c.key));

/* Known details, in the vocabulary the field editor already uses. Negatives come
   first so "never booked" is claimed before "booked" can take the same field. */
const inferRules = [
  ['Outcome','is','Not booked',/never booked|not booked|hasn.t booked|haven.t booked|didn.t book|no appointment/i],
  ['Outcome','is','Booked',/\bbooked\b|scheduled an appointment/i],
  ['Customer status','is','New',/new customers?|new leads?/i],
  ['Customer status','is','Existing',/existing customers?|repeat customers?/i],
  ['Customer status','is','Lapsed',/lapsed customers?|former customers?/i],
  ['Membership','is','Active member',/active members?|active membership/i],
  ['Membership','is','Expired member',/expired members?|expired membership|lapsed membership/i],
  ['Service request type','is','Install / replacement',/replacements?|replace|install|new system|new unit/i],
  ['Service request type','is','Repair',/\brepairs?\b|fix(ed|ing)?\b/i],
  ['Service request type','is','Maintenance',/maintenance|tune[- ]?up|seasonal service/i],
  ['Service request type','is','Estimate',/\bestimates?\b|\bquotes?\b/i],
  ['Service request type','is','Emergency',/emergency|urgent|as soon as possible/i],
  ['Channel','is','Call',/phone calls?|calls? only|called us|by phone/i],
  ['Channel','is','Text',/\btexted?\b|\bsms\b|text messages?/i],
  ['Channel','is','Web chat',/web chats?|chat messages?/i],
  ['Channel','is','Web form',/web forms?|form submissions?/i],
  ['Channel','is','Email',/\bemails?\b|emailed/i],
  ['Lead source','is','Google LSA',/google lsa|local services ad/i],
  ['Lead source','is','Angi',/\bangi\b/i],
  ['Lead source','is','Thumbtack',/thumbtack/i],
  ['Lead source','is','Website',/website leads?|from the website/i],
  ['Lead source','is','Referral',/referrals?|referred/i]
];

/* A field holds one value here, so the first phrase to claim a field keeps it. */
function inferredFrom(text) {
  const l = text || '', out = [], taken = new Set();
  for (const [field, op, value, re] of inferRules) {
    if (taken.has(field) || !re.test(l)) continue;
    taken.add(field);
    out.push({ field, op, value, re, key: field + '|' + value });
  }
  return out;
}

function withoutRulePhrase(text, key) {
  const [field, value] = String(key || '').split('|');
  const def = inferRules.find(([f, , v]) => f === field && v === value);
  if (!def) return text || '';
  const canonical = {
    'Outcome|Not booked':fieldPhrases.funb.text,
    'Customer status|New':fieldPhrases.fnew.text,
    'Membership|Active member':fieldPhrases.fmem.text,
    'Lead source|Google LSA':fieldPhrases.flsa.text,
    'Service request type|Install / replacement':fieldPhrases.frep.text,
    'Service request type|Maintenance':fieldPhrases.fmnt.text
  }[key];
  const exact = canonical && new RegExp(canonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  return (text || '').replace(exact && exact.test(text || '') ? exact : def[3], ' ')
    .replace(/\s+/g, ' ')
    .replace(/^\s*(?:,|and|who|that)\s*/i, '')
    .replace(/\s*(?:,|and|who|that)\s*$/i, '')
    .replace(/\s+(?:and|who|that)\s+(?=(?:and|who|that)\b)/ig, ' ')
    .trim();
}

function phraseForRule(field, value, op = 'is') {
  const phrasesByValue = {
    'Not booked':'never booked','Booked':'already booked','New':'new customers','Existing':'existing customers',
    'Lapsed':'lapsed customers','Active member':'active members','Expired member':'expired members',
    'Install / replacement':'asking about a replacement','Repair':'asking for a repair',
    'Maintenance':'due for maintenance','Estimate':'asking for an estimate','Emergency':'an emergency',
    'Call':'phone calls','Text':'text messages','Web chat':'web chats','Web form':'web form submissions',
    'Email':'emails','Google LSA':'came from Google LSA','Angi':'came from Angi',
    'Thumbtack':'came from Thumbtack','Website':'came from the website','Referral':'came from referrals'
  };
  const phrase = phrasesByValue[value];
  if (!phrase || op !== 'is') return '';
  return phrase;
}

/* A rule the operator deletes stays deleted while that phrase is still in the
   description. Remove the phrase and the rejection lapses with it, so retyping
   it works — a correction should not be a trap. */
const rejected = new Set();

/* Only filters are listed. The remainder of the sentence is read for meaning and
   stays represented by the sentence itself. */
function syncDerived(text) {
  const host = $('#conditionList'); if (!host) return;
  $$('.condition-row.inferred-rule', host).forEach(r => r.remove());

  const found = inferredFrom(text), live = new Set(found.map(f => f.key));
  [...rejected].forEach(k => { if (!live.has(k)) rejected.delete(k); });

  // the remainder depends on what is still rejected, so it is computed here
  state.rest = semanticRemainder(text);
  const alive = new Set(groups(state.rest).map(c => c.key));
  [...droppedConcepts].forEach(k => { if (!alive.has(k)) droppedConcepts.delete(k); });

  found.forEach(f => {
    if (rejected.has(f.key)) return;
    const alreadyExists = $$('.condition-row.structured:not(.inferred-rule)', host).some(row =>
      $('.field', row)?.value === f.field && $('.operator', row)?.value === f.op && $('.value', row)?.value === f.value);
    if (alreadyExists) return;
    host.insertAdjacentHTML('beforeend', rule(f.field, f.op, f.value));
    const row = host.lastElementChild;
    row.classList.add('inferred-rule');
    row.dataset.source = 'description';
    row.dataset.key = f.key;
  });
  updateFilterOriginNote();
}

function updateFilterOriginNote() {
  const list = $('#conditionList'); if (!list) return;
  let note = $('#filterOriginNote');
  if (!note) {
    note = document.createElement('div');
    note.id = 'filterOriginNote';
    note.className = 'filter-origin-note';
    list.insertAdjacentElement('beforebegin', note);
  }
  const count = $$('.condition-row.inferred-rule', list).length;
  note.hidden = !count;
  note.innerHTML = count ? `<span><i class="ph ph-sparkle"></i> Added ${count} filter${count === 1 ? '' : 's'} from your description</span><button type="button" data-undo-inferred>Undo</button>` : '';
}

/* ---- the read-out: what Netic took from the sentence, in two halves ----
   A phrase that became a rule is spent. If "never booked" filters on Outcome it must
   not also be hunted for in the transcript, or one phrase counts twice and the folder
   looks stricter than it is. So meaning is read from what is left over, and the engine
   reads the same leftover the panel shows. A rule the operator deleted gives its words
   back to meaning — they said it was not a rule, not that it was nothing. */

function semanticRemainder(text) {
  let rest = text || '';
  inferredFrom(rest).filter(f => !rejected.has(f.key)).forEach(f => { rest = rest.replace(f.re, ' '); });
  return rest.replace(/\s+/g, ' ').trim();
}

/* ---- suggestions that type ---- */

function phraseIn(text, p) { return (text || '').toLowerCase().includes(p.toLowerCase()); }

function addPhrase(text, p) {
  const t = (text || '').trim().replace(/[.\s]+$/, '');
  if (!t) return p.charAt(0).toUpperCase() + p.slice(1);
  return t + ' and ' + p;
}

function dropPhrase(text, p) {
  const safe = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (text || '')
    .replace(new RegExp('(\\s*(?:,|\\band\\b|\\bwho\\b|\\bthat\\b)\\s*)?' + safe, 'i'), ' ')
    .replace(/\s+/g, ' ').replace(/^\s*(?:,|and|who|that)\s*/i, '').trim();
}

function chipsFromText(t) {
  const l = (t || '').toLowerCase();
  picked.clear();
  Object.entries(phrases).forEach(([k, p]) => { if (l.includes(p)) picked.add(k); });
  Object.entries(fieldPhrases).forEach(([k, o]) => { if (l.includes(o.probe)) picked.add(k); });
}

/* A suggestion is lit when its own phrase is in the box. When the operator's own
   wording reaches the same concept — "sound frustrated" for "sounds upset" — the chip
   says so and stops being pressable, rather than offering to add a second way to say
   the thing they already said. */
function renderDefineChips() {
  const host = $('#defineChips'); if (!host) return;
  const active = new Set(groups(state.rest || '').map(c => c.key));
  const chip = (k, label, icon) => {
    const on = picked.has(k), echo = !on && active.has(k);
    return `<button type="button" class="define-chip${on ? ' on' : ''}${echo ? ' echo' : ''}"
      data-dchip="${k}" aria-pressed="${on}"${echo ? ' disabled title="Your own wording already says this"' : ''}>${
      icon ? `<i class="ph ${echo ? 'ph-check' : icon}"></i>` : ''}${esc(label)}</button>`;
  };
  host.innerHTML = `
    <div class="chip-row">${
      Object.keys(phrases).map(k => chip(k, chipTitles[k], chipIcons[k]))
        .concat(Object.entries(fieldPhrases).map(([k, o]) => chip(k, o.label, o.icon))).join('')}</div>`;
}

function setIntent(text) {
  state.intent = text;
  $('#description').value = text;
  const box = $('#intentCondition');
  if (box && box.value !== text) box.value = text;
}

/* Every path into the folder — typing, a suggestion, a deleted rule — runs through
   here, so the sentence, the rules, the chips and the preview can never disagree. */
function applyDescription(text) {
  setIntent(text);
  syncDerived(text);               // also refreshes state.rest
  chipsFromText(text);
  renderDefineChips();
  if (typeof questions === 'function') questions();
  preview();
}

function toggleChip(key) {
  const full = phrases[key] || fieldPhrases[key].text;
  const probe = phrases[key] || fieldPhrases[key].probe;
  const cur = $('#intentCondition') ? $('#intentCondition').value : (state.intent || '');
  if (!phraseIn(cur, probe)) return applyDescription(addPhrase(cur, full));
  // the operator may have typed their own wording; drop whichever form is there
  applyDescription(dropPhrase(cur, phraseIn(cur, full) ? full : probe));
}

function recomposeDefine() { applyDescription($('#intentCondition') ? $('#intentCondition').value : (state.intent || '')); }

function buildSections() {
  const card = $('.conditions-card');
  if (!card) return;

  // setup() may have put an intent block inside the rule list; this builder owns it
  const stray = $('#conditionList .intent-condition');
  const carried = stray ? $('#intentCondition').value : (state.intent || '');
  if (stray) stray.remove();

  let a = $('#sectionA');
  if (!a) {
    a = document.createElement('div');
    a.id = 'sectionA';
    a.className = 'builder-section';
    card.insertBefore(a, $('.conditions-title'));
  }
  a.innerHTML = `
    <div class="builder-head"><h2>Describe this folder</h2></div>
    <div class="intent-condition interpreted">
      <textarea id="intentCondition" rows="3"
        placeholder="e.g. New customers who never booked and sound frustrated">${esc(carried)}</textarea>
    </div>
    <small class="signal-label">Not sure what to write? Add one of these.</small>
    <div class="define-chips" id="defineChips"></div>`;

  const title = $('.conditions-title h2');
  if (title) title.textContent = 'Filters';
  $('#sectionBHelp')?.remove();

  const exceptions = $('.exceptions');
  if (exceptions) {
    state.exceptionRules ||= [];
    exceptions.innerHTML = `<div class="exceptions-head"><h2>Exceptions</h2>
      <button type="button" id="addException"><i class="ph ph-plus"></i> Add exception</button></div>
      <div class="exception-list" id="exceptionList"></div>`;
    const renderExceptions = () => {
      $('#exceptionList').innerHTML = state.exceptionRules.map((item, index) => `
        <div class="exception-rule" data-exception-index="${index}">
          <select aria-label="Exception type">
            <option value="include"${item.type === 'include' ? ' selected' : ''}>Always include</option>
            <option value="exclude"${item.type === 'exclude' ? ' selected' : ''}>Always exclude</option>
          </select>
          <input type="email" value="${esc(item.email)}" placeholder="customer@email.com" aria-label="Customer email">
          <button type="button" class="remove-exception" aria-label="Remove exception"><i class="ph ph-x"></i></button>
        </div>`).join('');
    };
    $('#addException').onclick = () => {
      state.exceptionRules.push({ type:'include', email:'' });
      renderExceptions();
      $('#exceptionList .exception-rule:last-child input')?.focus();
    };
    exceptions.onchange = e => {
      const row = e.target.closest('[data-exception-index]');
      if (row && e.target.matches('select')) state.exceptionRules[+row.dataset.exceptionIndex].type = e.target.value;
    };
    exceptions.oninput = e => {
      const row = e.target.closest('[data-exception-index]');
      if (row && e.target.matches('input')) state.exceptionRules[+row.dataset.exceptionIndex].email = e.target.value;
    };
    exceptions.onclick = e => {
      const remove = e.target.closest('.remove-exception');
      if (!remove) return;
      const row = remove.closest('[data-exception-index]');
      state.exceptionRules.splice(+row.dataset.exceptionIndex, 1);
      renderExceptions();
    };
    renderExceptions();
  }

  const publish = $('#publish');
  const previewHead = $('.preview-head');
  if (publish && previewHead && publish.parentElement !== previewHead) {
    publish.classList.add('preview-publish');
    previewHead.appendChild(publish);
  }

  applyDescription(carried);
}

/* ---- the preview ---- */

function simplePreviewCard(r) {
  const inside=r.bucket==='matches';
  const needsReview=inside&&r.score>=.5&&r.score<2&&state.votes.get(r.id)!=='yes';
  const reason=inside?r.reasons.slice(0,2).join(' · '):'Doesn’t match the current description';
  return `<article class="preview-person simple-preview" data-id="${r.id}">
    <div class="simple-open">
      <span class="avatar">${r.name.split(' ').map(x=>x[0]).join('')}</span>
      <span class="simple-copy"><span class="simple-name"><strong>${esc(r.name)}</strong><span class="simple-meta"><span>${esc(r.channel)}</span><i>·</i><span>${esc(r.time)} ago</span></span>${needsReview?'<span class="review-pill">Needs review</span>':''}</span>
        <p>“${esc(r.text)}”</p><span class="simple-reason">${inside?'Matched: ':''}${esc(reason)}</span></span>
    </div>
    <button class="simple-correction ${inside?'remove-from-folder':'add-to-folder'}" data-vote="${inside?'no':'yes'}">${inside?'Remove':'Add to folder'}</button>
  </article>`;
}

function decorate() {
  if (variant !== 'unified' || !state.tested) return;

  if (state.bucket !== 'matches' && state.bucket !== 'excluded') state.bucket = 'matches';
  const counts = classify().reduce((a, r) => (a[r.bucket] = (a[r.bucket] || 0) + 1, a), {});
  const displayCounts = defined() ? counts : { matches: 0, excluded: 0 };
  $('#changeSummary').textContent = '';
  $('#bucketTabs').innerHTML = [['matches', 'Matches'], ['excluded', 'Excluded']]
    .map(([k, l]) => `<button class="${state.bucket === k ? 'active' : ''}" data-bucket="${k}">${l} <span>${displayCounts[k] || 0}</span></button>`).join('');

  if (!defined()) {
    $('#changeSummary').textContent = '';
    $('#matchCount').textContent = '0';
    $('#previewList').innerHTML = `<div class="preview-zero"><i class="ph ph-magic-wand"></i>
      <strong>Describe this folder or add filters to see what lands in it</strong>
      <p>Example conversations will show up here.</p></div>`;
  } else {
    const visible=classify().filter(r=>r.bucket===state.bucket);
    $('#previewList').innerHTML=visible.length?visible.map(simplePreviewCard).join(''):`<div class="empty-state">${state.bucket==='matches'?'No conversations match this folder.':'No conversations are excluded.'}</div>`;
  }

  /* Published is a state, not a dead control. Greying it out read as "this failed"
     or "you are not allowed"; the soft green says the thing it reports is good news. */
  const pub = $('#publish');
  pub.disabled = !defined() || (!!state.folderPublished && !state.editingPublished);
  pub.classList.toggle('published', !!state.folderPublished && !state.editingPublished);
  pub.innerHTML = state.editingPublished ? 'Publish edits' : state.folderPublished
    ? '<i class="ph ph-check"></i>Published' : 'Publish folder';
}

/* ---- wiring ---- */

if (variant === 'unified') {
  const basePreview = preview;
  window.preview = function () { basePreview(); decorate(); };

  $('#publish').onclick = () => {
    state.folderPublished = true;
    state.editingPublished = false;
    publish();
  };

  // every scoring path asks groups() about state.intent; hand it the unspent words
  /* A conversation in the preview is evidence, not a door. The card lost its button
     wrapper earlier, but #previewList's handler still routed any click that wasn't a
     vote into the transcript modal, so the whole row stayed secretly clickable. */
  window.showConversation = function () {};

  const baseGroups = groups;
  window.groups = t => baseGroups(t === (state.intent || '')
    ? (state.rest === undefined ? semanticRemainder(t) : state.rest) : t);

  const own = $('[data-mode="describe"] span');
  if (own) own.innerHTML = '<strong>Build your own folder</strong><small>Use what the conversation says, the customer’s details, or both.</small>';

  $$('[data-mode]').forEach(b => b.onclick = () => {
    choose(b);
    $('#descriptionBox').hidden = true;
    $('#startersBox').hidden = true;
    if (state.mode === 'describe') { $('#description').value = ''; $('#continueButton').disabled = false; }
  });

  $('#continueButton').onclick = () => {
    $('#sectionA')?.remove();
    state.folderPublished = false;
    state.editingPublished = false;
    setup();
    buildSections();
    showStep('defineStep');
    state.tested = true;
    state.bucket = 'matches';
    $('#livePreview').hidden = false;
    $('#definitionLayout').classList.add('with-preview');
    $('#runTest').hidden = true;
    preview();
  };

  document.addEventListener('click', e => {
    const chip = e.target.closest('[data-dchip]');
    if (chip) { e.preventDefault(); return toggleChip(chip.dataset.dchip); }
    const undo = e.target.closest('[data-undo-inferred]');
    if (undo) {
      let next = $('#intentCondition') ? $('#intentCondition').value : (state.intent || '');
      $$('.condition-row.inferred-rule').forEach(row => { next = withoutRulePhrase(next, row.dataset.key); });
      applyDescription(next);
    }
  });

  document.addEventListener('input', e => {
    if (e.target.id !== 'intentCondition') return;
    applyDescription(e.target.value);
  });

  /* A derived rule the operator deletes or edits becomes theirs: it is not
     re-derived from the same sentence on the next keystroke. */
  document.addEventListener('click', e => {
    const rm = e.target.closest('.condition-row.inferred-rule .remove');
    if (rm) {
      const row = rm.closest('.condition-row');
      const next = withoutRulePhrase($('#intentCondition') ? $('#intentCondition').value : state.intent, row?.dataset.key);
      setTimeout(() => applyDescription(next), 0);
    }
  }, true);

  document.addEventListener('change', e => {
    const row = e.target.closest('.condition-row.inferred-rule');
    if (!row || !(e.target.classList.contains('field') || e.target.classList.contains('operator') || e.target.classList.contains('value'))) return;
    const oldKey = row.dataset.key;
    setTimeout(() => {
      const field = $('.field', row)?.value, value = $('.value', row)?.value, op = $('.operator', row)?.value;
      let next = withoutRulePhrase($('#intentCondition') ? $('#intentCondition').value : state.intent, oldKey);
      const phrase = phraseForRule(field, value, op);
      if (phrase) next = addPhrase(next, phrase);
      row.remove();
      applyDescription(next);
    }, 0);
  }, true);
}

/* ---- corrections rewrite the description, not a hidden weight ----
   The folder is meant to over-flag at first: missing a hot lead costs a job, an extra
   conversation costs five seconds. So it starts broad and earns precision. Every
   "doesn't belong" asks what was wrong, then writes a removable clause into the
   sentence the operator owns, and the count moves while they watch. Delete the clause
   and the conversations come back — corrections are not a one-way ratchet. */

if (variant === 'unified') {
  const baseHits = hits;
  /* Two ways a signal can stop applying. droppedConcepts drops it from the folder
     outright. state.misread says the signal is right but Netic read THIS conversation
     wrong, which is a different claim and has to be a different control — without it,
     the only way to fix one bad example is to throw away the whole criterion. */
  state.misread = new Map();          // concept key -> Set of record ids it misread

  window.hits = r => baseHits(r).filter(c =>
    !droppedConcepts.has(c.key) && !(state.misread.get(c.key) || new Set()).has(r.id));

  /* app.js's hits() hides whether the evidence was strong or weak; the correction
     needs that, because a weak match is exactly the kind Netic gets wrong. */
  function hitDetail(r) {
    const t = r.text.toLowerCase();
    return groups(state.rest || '')
      .filter(c => !structuredConcepts.has(c.key) && c.key !== 'words' && !droppedConcepts.has(c.key))
      .map(c => {
        const strong = (c.text && c.text.some(x => t.includes(x))) || (c.field && c.field(r));
        const soft = !strong && c.weak && c.weak.some(x => t.includes(x));
        if (!strong && !soft) return null;
        return { key: c.key, label: chipTitles[c.key] || c.label, weak: !strong };
      }).filter(Boolean);
  }

  /* A misread on weak evidence is rarely alone, so the button says up front how many
     conversations go with it. Nobody should learn the blast radius after the click. */
  function misreadScope(id, key) {
    const here = hitDetail(records[id]).find(h => h.key === key);
    if (!here || !here.weak) return [id];
    const ids = classify().filter(r => r.bucket === 'matches'
      && hitDetail(r).some(h => h.key === key && h.weak)).map(r => r.id);
    return ids.includes(id) ? ids : ids.concat(id);
  }

  function inFolderWith(key) {
    return classify().filter(r => r.bucket === 'matches' && hitDetail(r).some(h => h.key === key)).length;
  }

  /* ---- one success message, one shape, always undoable ---- */

  let undoAction = null, undoLabel = '';

  function result(title, body, undo, label) {
    undoAction = undo || null;
    if (undo) undoLabel = label || title;
    const html = `<i class="ph ph-check-circle"></i><div class="banner-copy">
        <strong>${title}</strong><p>${body}</p></div>${
      undo ? '<button class="banner-undo" data-undo="1">Undo</button>' : ''}`;
    if ($('.live-folder-main')) {
      const toast = $('.live-toast');
      if (toast) toast.innerHTML = html;
    } else if ($('.inbox-main')) {
      const host = $('#threadDetail');
      const old = $('.refine-toast', host); if (old) old.remove();
      host.insertAdjacentHTML('afterbegin', `<div class="refine-toast">${html}</div>`);
    } else {
      const b = $('#learnedBanner'); if (!b) return;
      b.hidden = false;
      b.innerHTML = html;
    }
  }

  function redraw() {
    if ($('.live-folder-main')) {
      window.published = classify().filter(r => r.bucket === 'matches');
      renderThreads();
    } else if ($('.inbox-main')) {
      window.published = classify().filter(r => r.bucket === 'matches');
      renderThreads();
      if (window.published[0]) detail(window.published[0].id);
    } else {
      syncDerived(state.intent || '');
      preview();
    }
  }

  function inFolderCount() {
    return $('.inbox-main') ? (window.published || []).length
      : classify().filter(r => r.bucket === 'matches').length;
  }

  document.addEventListener('click', e => {
    const u = e.target.closest('[data-undo]');
    if (!u || !undoAction) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const act = undoAction, label = undoLabel; undoAction = null;
    /* "Back to where it was" tells the operator nothing they can check. Count the
       folder either side of the undo and say what actually moved, so the message is
       the same kind of claim the correction itself made. */
    const before = inFolderCount();
    act();
    redraw();
    const delta = inFolderCount() - before, n = Math.abs(delta);
    const those = n === 1 ? 'That conversation is' : `Those ${n} conversations are`;
    const body = delta > 0 ? `${those} back in the folder.`
      : delta < 0 ? `${those} out of the folder again.`
      : 'The folder is unchanged.';
    result(`“${label}” undone`, body, null);
  }, true);

  /* ---- the three ways a match can be wrong ---- */

  // the whole criterion is wrong for this folder
  window.applySpecificRefinement = function (id, key) {
    const label = chipTitles[key] || (concepts.find(c => c.key === key) || {}).label || key;
    droppedConcepts.add(key);
    $('#conversationModal').hidden = true;
    redraw();
    result('Removed from folder',
      `Netic refined the classifier and no longer uses “${esc(label)}” for this folder.`,
      () => droppedConcepts.delete(key), 'Remove');
  };

  // the criterion is right, Netic read this conversation wrong
  function applyMisread(id, key) {
    const label = chipTitles[key] || key;
    const ids = misreadScope(id, key);
    const had = state.misread.get(key);
    const next = new Set(had || []);
    ids.forEach(x => next.add(x));
    state.misread.set(key, next);
    $('#conversationModal').hidden = true;
    redraw();
    result('Removed from folder',
      `Netic refined the classifier and now weighs conversations like this one less as “${esc(label)}”.`,
      () => { if (had) state.misread.set(key, had); else state.misread.delete(key); }, 'Remove');
  }

  // nothing general to learn: this one conversation, and only it
  function applyOnlyThis(id) {
    const had = state.votes.get(id);
    state.votes.set(id, 'no');
    $('#conversationModal').hidden = true;
    redraw();
    result('Removed from folder', 'Netic left this conversation out and changed nothing else.',
      () => { if (had === undefined) state.votes.delete(id); else state.votes.set(id, had); }, 'Remove');
  }

  // adding one back is a correction too, so it reports and undoes the same way
  window.correct = function (id, v) {
    if (v !== 'yes') return;
    const had = state.votes.get(id);
    state.votes.set(id, 'yes');
    redraw();
    result('Added to folder',
      'Netic refined the classifier and now weighs conversations like this one more.',
      () => { if (had === undefined) state.votes.delete(id); else state.votes.set(id, had); }, 'Add to folder');
  };

  /* The operator is a dispatcher fixing a folder, not an engineer tuning a model. The
     options are grouped by the signal they are about, and each says what it costs. */
  /* Pick, then confirm. Applying on the first click made every option a trapdoor:
     the operator had to read three consequences before touching anything, because
     touching anything was the decision. Selecting is now free, Remove commits, and
     the modal's own attribute names keep starters.js's older handlers out of it. */
  window.refinementChoices = function (id, returnToInbox = false) {
    const r = records[id], signals = hitDetail(r).filter(h => !(state.misread.get(h.key) || new Set()).has(id));
    const m = $('#conversationModal');
    m.hidden = false; m.dataset.id = id; m.dataset.returnInbox = returnToInbox ? '1' : '';
    /* The signal is quoted wherever it appears, so the operator can see that the thing
       they are judging is a named criterion and not our paraphrase of their sentence.
       Each option says what it means and then what it costs, in that order. */
    const q = t => `“${esc(t)}”`;
    const plural = n => `${n} conversation${n === 1 ? '' : 's'}`;
    const opt = (kind, key, label, sub) =>
      `<button type="button" class="refine-pick" data-pick="${kind}" data-key="${esc(key)}" aria-pressed="false">
         <span>${label}</span><small>${sub}</small></button>`;
    const groupsHtml = signals.map(sg => {
      const n = misreadScope(id, sg.key).length, all = inFolderWith(sg.key);
      return `<div class="refine-group">
        <small class="refine-caption">Netic classified this as <strong>${q(sg.label)}</strong></small>
        <div class="reason-options">
          ${opt('misread', sg.key, `It isn’t really ${q(sg.label)}`,
                `Netic miscategorized this example · removes ${plural(n)}`)}
          ${opt('signal', sg.key, `Don’t use ${q(sg.label)} in this folder`,
                `Drops the whole signal · removes ${plural(all)}`)}
        </div></div>`;
    }).join('');
    m.innerHTML = `<div class="modal-card refine-card">
      <button class="modal-close" aria-label="Close"><i class="ph ph-x"></i></button>
      <h2>What’s wrong with this example?</h2>
      <blockquote class="refine-quote">“${esc(r.text)}”</blockquote>
      ${groupsHtml || '<p class="refine-none">This one is here because of your filters, not because of what the conversation says.</p>'}
      <div class="reason-options">
        ${opt('only', '', 'Just exclude this one', 'Doesn’t affect the classifier · removes 1 conversation')}
      </div>
      <div class="refine-foot">
        <button type="button" class="secondary modal-cancel">Cancel</button>
        <button type="button" class="primary refine-confirm" disabled>Remove</button>
      </div>
    </div>`;
  };

  document.addEventListener('click', e => {
    const m = $('#conversationModal');

    const pick = e.target.closest('.refine-pick');
    if (pick && m.contains(pick)) {
      e.preventDefault(); e.stopImmediatePropagation();
      $$('.refine-pick', m).forEach(b => {
        const on = b === pick;
        b.classList.toggle('picked', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const go = $('.refine-confirm', m);
      go.disabled = false;
      go.dataset.pick = pick.dataset.pick;
      go.dataset.key = pick.dataset.key || '';
      return;
    }

    const go = e.target.closest('.refine-confirm');
    if (go && !go.disabled) {
      e.preventDefault(); e.stopImmediatePropagation();
      const id = +m.dataset.id;
      if (go.dataset.pick === 'misread') return applyMisread(id, go.dataset.key);
      if (go.dataset.pick === 'signal') return applySpecificRefinement(id, go.dataset.key);
      return applyOnlyThis(id);
    }
  }, true);

  const baseContinue = $('#continueButton').onclick;
  $('#continueButton').onclick = () => { rejected.clear(); droppedConcepts.clear(); state.misread.clear(); baseContinue(); };
}
