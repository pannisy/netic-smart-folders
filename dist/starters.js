/* Variant B — no blank prompt box.
   The description is composed from concepts the operator picks, then sharpened by
   judging five real conversations. Switch with ?input=open to see the open-box version. */

const variant = (v => (v === 'open' || v === 'starters') ? v : 'unified')(new URLSearchParams(location.search).get('input'));

const phrases = {
  upset: 'sounds upset',
  review: 'threatens a bad review',
  leave: 'may leave for a competitor',
  afterhours: 'reached us after hours',
  shopping: 'is comparing us on price'
};
const chipIcons = {
  upset: 'ph-smiley-angry', review: 'ph-star-half', leave: 'ph-door-open',
  replacement: 'ph-swap', renewal: 'ph-arrows-clockwise', afterhours: 'ph-moon-stars',
  maintenance: 'ph-calendar-check', shopping: 'ph-tag', unbooked: 'ph-calendar-x'
};
const chipTitles = {
  upset: 'Upset or frustrated', review: 'Threatening a bad review', leave: 'Might leave us',
  replacement: 'Replacement or install', renewal: 'Membership lapsing', afterhours: 'Came in after hours',
  maintenance: 'Due for maintenance', shopping: 'Comparing on price', unbooked: 'Never booked'
};

const picked = new Set();
let teachQueue = [], teachIndex = 0, taught = { yes: 0, no: 0 };
let previousTeachCount = 0;

function showStep(id) {
  $$('.flow-step').forEach(s => s.classList.remove('active'));
  $('#' + id).classList.add('active');
  window.scrollTo({ top: 0 });
}

function compose() {
  const list = [...picked].map(k => phrases[k]);
  if (!list.length) return '';
  const tail = list.length > 2 ? list.slice(0, -1).join(', ') + ', or ' + list[list.length - 1]
    : list.length === 2 ? list[0] + ' or ' + list[1] : list[0];
  return 'Conversations where the customer ' + tail + '.';
}

function recompose() {
  const text = compose();
  $('#composed').value = text;
  $('#description').value = text;
  state.intent = text;
  $('#continueButton').disabled = !text.trim();
  $('#startersBox').classList.toggle('has-value', !!text.trim());
  if (text.trim()) $('#starterChips').before($('.composed'));
}

function renderChips() {
  $('#starterChips').innerHTML = Object.keys(phrases).map(k =>
    `<button type="button" class="starter-chip${picked.has(k) ? ' on' : ''}" data-chip="${k}" aria-pressed="${picked.has(k)}">
      <i class="ph ${chipIcons[k]}"></i><span>${chipTitles[k]}</span><i class="ph ph-check tick"></i>
     </button>`).join('');
}

/* ---- teaching ---- */

function teachingSet() {
  const scored = records.map(r => ({ r, s: score(r).score, h: hits(r).length })).filter(x => x.h > 0);
  if (!scored.length) return [];
  // one clear positive to anchor, then alternate just-outside / just-inside the
  // boundary, so answering actually moves the count rather than confirming it
  const best = [...scored].sort((a, b) => b.s - a.s)[0];
  const below = scored.filter(x => x.s < 2).sort((a, b) => b.s - a.s);
  const above = scored.filter(x => x.s >= 2 && x.r !== best.r).sort((a, b) => a.s - b.s);
  const out = [best.r];
  for (let i = 0; out.length < 5 && i < scored.length; i++) {
    if (below[i] && out.length < 5 && !out.includes(below[i].r)) out.push(below[i].r);
    if (above[i] && out.length < 5 && !out.includes(above[i].r)) out.push(above[i].r);
  }
  return out.slice(0, 5);
}

function liveCount() {
  return classify().filter(r => r.bucket === 'matches').length;
}

function renderTeach() {
  const r = teachQueue[teachIndex];
  if (!r) return finishTeaching();
  const reasons = hits(r).map(c => c.label);
  $('#teachCard').innerHTML = `
    <div class="teach-meta"><span class="avatar">${r.name.split(' ').map(x => x[0]).join('')}</span>
      <div><strong>${esc(r.name)}</strong><p>${esc(r.channel)} · ${esc(r.status)} · ${esc(r.time)} ago</p></div></div>
    <blockquote>${esc(r.text)}</blockquote>
    <div class="teach-reasons">${reasons.length
      ? `<i class="ph ph-sparkle"></i> Netic sees: ${reasons.map(x => `<em>${esc(x)}</em>`).join(' · ')}`
      : `<i class="ph ph-sparkle"></i> Netic sees no strong signal here`}</div>
    <div class="teach-actions">
      <button data-teach="no"><i class="ph ph-x"></i> Doesn’t belong</button>
      <button data-teach="skip" title="Netic won’t learn from this example">Not sure <small>Skip</small></button>
      <button class="primary" data-teach="yes"><i class="ph ph-check"></i> Belongs</button>
    </div>`;
  $('#teachProgress').innerHTML =
    `<div class="dots">${teachQueue.map((_, i) =>
      `<span class="${i < teachIndex ? 'done' : i === teachIndex ? 'now' : ''}"></span>`).join('')}</div>
     <small>${teachIndex + 1} of ${teachQueue.length}</small>`;
  $('#teachStats').innerHTML =
    `<strong>${liveCount()}</strong><span>of 18 past conversations would land in this folder right now</span>
     <div class="count-change" id="countChange" aria-live="polite"></div>
     ${taught.yes || taught.no ? `<small>${taught.yes} belong · ${taught.no} don’t</small>` : ''}`;
}

function answerTeach(v) {
  const r = teachQueue[teachIndex];
  const before = liveCount();
  if (v !== 'skip') {
    hits(r).forEach(c => state.bias.set(c.key, (state.bias.get(c.key) || 0) + (v === 'no' ? -0.9 : 0.9)));
    state.votes.set(r.id, v);
    taught[v]++;
  }
  teachIndex++;
  renderTeach();
  const after = liveCount(), delta = after - before;
  if ($('#countChange')) $('#countChange').textContent = delta === 0 ? 'No other conversations moved' : `${Math.abs(delta)} conversation${Math.abs(delta) === 1 ? '' : 's'} ${delta > 0 ? 'added' : 'removed'}`;
}

function startTeaching() {
  state.intent = $('#composed').value.trim();
  $('#description').value = state.intent;
  teachQueue = teachingSet();
  teachIndex = 0; taught = { yes: 0, no: 0 };
  previousTeachCount = liveCount();
  if (!teachQueue.length) return finishTeaching();
  showStep('teachStep');
  renderTeach();
}

function finishTeaching() {
  setup();
  if (taught.yes || taught.no) {
    $('#taughtNote').hidden = false;
    $('#taughtNote').innerHTML =
      `<i class="ph ph-graduation-cap"></i><span><strong>Taught with ${taught.yes + taught.no} example${taught.yes + taught.no > 1 ? 's' : ''}</strong>
       ${taught.yes} belong, ${taught.no} don’t. Netic weighted the reasons behind them.</span>`;
  }
  showStep('defineStep');
  state.tested = true;
  $('#livePreview').hidden = false;
  $('#definitionLayout').classList.add('with-preview');
  preview();
}

/* ---- wiring ---- */

if (variant === 'starters') {
  $('#teachStep .flow-heading h1').textContent = 'Review uncertain conversations';
  $('#teachStep .flow-heading p').textContent = 'Your answers define what belongs at the edge of this folder.';
  renderChips();
  $('#composed').placeholder = 'Pick one or more above, or type it yourself.';
  const own = $('[data-mode="describe"] span');
  if (own) own.innerHTML = '<strong>Build my own folder</strong><small>Pick what it should catch, then check Netic on real conversations.</small>';

  $$('[data-mode]').forEach(b => b.onclick = () => {
    choose(b);
    $('#descriptionBox').hidden = true;
    $('#startersBox').hidden = state.mode !== 'describe';
    if (state.mode === 'describe') recompose();
  });

  $('#starterChips').onclick = e => {
    const b = e.target.closest('[data-chip]');
    if (!b) return;
    picked.has(b.dataset.chip) ? picked.delete(b.dataset.chip) : picked.add(b.dataset.chip);
    renderChips();
    recompose();
  };

  $('#composed').oninput = e => {
    $('#description').value = e.target.value;
    state.intent = e.target.value;
    $('#continueButton').disabled = !e.target.value.trim();
  };

  $('#continueButton').onclick = () => {
    if (state.mode === 'describe') return startTeaching();
    setup();
    showStep('defineStep');
  };

  $('#teachCard').onclick = e => {
    const b = e.target.closest('[data-teach]');
    if (b) answerTeach(b.dataset.teach);
  };
  $('#skipTeach').onclick = finishTeaching;
  $('#backFromTeach').onclick = () => showStep('chooseStep');
}

/* Ask what was wrong before changing the classifier. */
function refinementChoices(id, returnToInbox = false) {
  const r = records[id], reasons = hits(r);
  $('#conversationModal').hidden = false;
  $('#conversationModal').dataset.id = id;
  $('#conversationModal').innerHTML = `<div class="modal-card refine-card">
    <button class="modal-close" aria-label="Close"><i class="ph ph-x"></i></button>
    <small class="modal-kicker">Refine classifier</small>
    <h2>What was wrong about this match?</h2>
    <p>Choose the reason Netic should learn from. This keeps unrelated signals unchanged.</p>
    <div class="reason-options">
      ${reasons.map(c => `<button data-refine-reason="${c.key}"><span>${esc(c.label)}</span><small>Weigh this signal less</small></button>`).join('')}
      <button data-refine-exception="1"><span>Only this conversation</span><small>Exclude it without changing the classifier</small></button>
    </div>
    <button class="secondary modal-cancel">Cancel</button>
  </div>`;
  $('#conversationModal').dataset.returnInbox = returnToInbox ? '1' : '';
}

function applySpecificRefinement(id, key) {
  const before = classify().filter(r => r.bucket === 'matches').map(r => r.id);
  state.bias.set(key, (state.bias.get(key) || 0) - 1.35);
  state.votes.set(id, 'no');
  const after = classify().filter(r => r.bucket === 'matches').map(r => r.id);
  const moved = before.filter(x => !after.includes(x) && x !== id).length;
  const label = concepts.find(c => c.key === key)?.label || 'this signal';
  $('#conversationModal').hidden = true;
  if ($('#learnedBanner')) {
    $('#learnedBanner').hidden = false;
    $('#learnedBanner').innerHTML = `<i class="ph ph-check-circle"></i><span><strong>Classifier refined</strong> Netic now weighs “${esc(label)}” less. ${moved ? `${moved} other conversation${moved > 1 ? 's' : ''} moved.` : 'Nothing unrelated moved.'}</span>`;
  }
  if ($('.inbox-main')) {
    window.published = classify().filter(r => r.bucket === 'matches');
    renderThreads();
    if (window.published[0]) detail(window.published[0].id);
  } else preview();
}

document.addEventListener('click', e => {
  const down = e.target.closest('.preview-person [data-vote="no"]');
  const post = e.target.closest('[data-post="exclude"]');
  if (down || post) {
    e.preventDefault(); e.stopImmediatePropagation();
    const id = down ? +down.closest('[data-id]').dataset.id : +$('.thread.active').dataset.id;
    refinementChoices(id, !!post);
    return;
  }
  const reason = e.target.closest('[data-refine-reason]');
  if (reason) { e.preventDefault(); e.stopImmediatePropagation(); applySpecificRefinement(+$('#conversationModal').dataset.id, reason.dataset.refineReason); return; }
  const exception = e.target.closest('[data-refine-exception]');
  if (exception) {
    e.preventDefault(); e.stopImmediatePropagation();
    const id = +$('#conversationModal').dataset.id; state.votes.set(id, 'no'); $('#conversationModal').hidden = true;
    if ($('.inbox-main')) { window.published = window.published.filter(r => r.id !== id); renderThreads(); if (window.published[0]) detail(window.published[0].id); }
    else preview();
    return;
  }
  if (e.target.closest('.modal-cancel')) { e.preventDefault(); e.stopImmediatePropagation(); $('#conversationModal').hidden = true; }
}, true);
