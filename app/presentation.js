/* Shared presentation-package consumer.

   The renderer stays deliberately small: the generated package owns public words,
   paths, page-kind furniture, and fixtures; app.js supplies the live decision
   engine and its current answer. The JSON fetch keeps served mode light. The
   generated presentation-data.js fallback keeps double-clicked file:// use honest.
*/
/* The eight needs keep their own names on every page, in sentence case (Bentley, 2026-10-29: "nourish").
   A second set of plain names (Food & drink, Money & privacy) ran beside them from 28 Oct and was dropped. */
const DISPLAY_NEED={'NOURISH':'Nourish','CARE':'Care','KEEP A HOME':'Keep a home','CONNECT':'Connect','MOVE':'Move','LEARN':'Learn','GIVE & ACT':'Give & act','PROTECT':'Protect'};
function displayNeed(label){return DISPLAY_NEED[String(label||'').toUpperCase()]||label;}
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root){root.CC=root.CC||{};root.CC.presentation=api;}
})(typeof window!=='undefined'?window:globalThis,function(root){
  'use strict';

  let value=root&&root.CC_PRESENTATION||null;
  let pending=null;

  function esc(input){
    return String(input==null?'':input).replace(/[&<>"']/g,function(char){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];
    });
  }

  function loadFallback(){
    if(!root||!root.document)return Promise.reject(new Error('presentation fallback requires a browser'));
    if(root.CC_PRESENTATION){value=root.CC_PRESENTATION;return Promise.resolve(value);}
    return new Promise(function(resolve,reject){
      const script=root.document.createElement('script');
      script.src='./presentation-data.js';
      script.onload=function(){
        value=root.CC_PRESENTATION||null;
        value?resolve(value):reject(new Error('presentation fallback did not register a package'));
      };
      script.onerror=function(){reject(new Error('presentation fallback could not load'));};
      root.document.head.appendChild(script);
    });
  }

  function load(){
    if(value)return Promise.resolve(value);
    if(pending)return pending;
    if(!root||typeof root.fetch!=='function')return Promise.reject(new Error('presentation package is not loaded'));
    pending=root.fetch('./data/presentation.json')
      .then(function(response){if(!response.ok)throw new Error('HTTP '+response.status);return response.json();})
      .then(function(packageValue){value=packageValue;return value;})
      .catch(loadFallback)
      .finally(function(){pending=null;});
    return pending;
  }

  function current(){return value;}

  function fixtureFor(packageValue,pageKind,route){
    const set=(packageValue.fixtures||[]).find(function(item){return item.pageKind===pageKind;});
    return set&&(set.cases||[]).find(function(item){return item.route===route;})||null;
  }

  /* A live decision page passes model.live with its own title, path and evidence line, read from the
     data. Until 2026-10-28 every page took those from the presentation fixture, a test case: the AI
     assistants page was titled "AI assistants without comparable prices", the fixture's name for
     its scenario, and each fixture's expected phrases were printed as chips so the check could find
     them. Fixtures still drive the frame's own checks; they no longer write the live page. */
  function liveCategoryFrame(packageValue,model){
    const strings=packageValue&&packageValue.strings||{}, search=strings.search||{}, actions=strings.actions||{};
    const route=model.route||('#decide/'+model.category);
    const coverage=(strings.coverage||{})[model.state==='thin'?'thin':'rich']||{label:model.state==='thin'?'Some evidence is missing':'Sources cover this answer'};
    const datasetHref=model.datasetHref||('./data/'+model.category+'.json');
    const path=(model.path||[]).map(function(item,index,all){
      const label=esc(displayNeed(item.label));
      if(index===all.length-1)return '<span aria-current="page">'+label+'</span>';
      return item.href?'<a href="'+esc(item.href)+'">'+label+'</a>':'<span>'+label+'</span>';
    }).join('<i aria-hidden="true">›</i>');
    /* 2026-11-11: the page opens the way it did before 2026-10-28, under the breadcrumb at the top
       with one link back to the full list. The search box and second trail added that day repeated
       the search in the top bar and the breadcrumb directly above them. */
    const back=model.back&&model.back.href?'<a class="back" href="'+esc(model.back.href)+'">&larr; '+esc(model.back.label||'all')+'</a>':'';
    return '<article class="presentation-page presentation-category dp" data-presentation-kind="category"'+
      ' data-presentation-state="'+esc(model.state||'rich')+'" data-presentation-route="'+esc(route)+'"'+
      ' data-presentation-instance="'+esc(model.instance||'conscious-consuming')+'">'+
      (back||'<nav class="presentation-path" data-presentation-part="path" aria-label="Where this decision sits">'+path+'</nav>')+
      '<header class="decision-head presentation-lead dp-lead" data-presentation-part="lead"><h1>'+esc(model.title)+'</h1>'+
        (model.read?'<p class="decision-read">'+esc(model.read)+'</p>':'')+'</header>'+
      '<div class="dp-status">'+
        '<p class="presentation-coverage dp-coverage" data-presentation-part="coverage"><strong>'+esc(coverage.label||'')+'.</strong> '+esc(model.coverageText||'')+'</p>'+
        '<div class="presentation-main-action dp-save" data-presentation-part="main-action"><button class="linkbtn" id="decision-save-list" type="button" data-presentation-main-action>'+esc(actions.saveList||'Save this list')+'</button><span id="decision-save-status" aria-live="polite"></span></div>'+
      '</div>'+
      '<section class="presentation-facts dp-body" data-presentation-part="facts" aria-label="The comparison">'+
        '<div data-presentation-slot="controls">'+(model.controlsHtml||'')+'</div>'+
        '<section id="decision-answers" class="dp-applied" data-presentation-part="applied-values" aria-label="Rules applied to this list"></section>'+
      '</section>'+
      '<section class="dp-rated" data-presentation-part="sources">'+(model.ratedHtml||'')+'</section>'+
      '<section class="dp-other" data-presentation-part="connections">'+(model.connectionsHtml||'')+'</section>'+
      '<nav class="dp-links" aria-label="More about this comparison">'+
        '<span data-presentation-part="links-here">'+(model.guideHref?'<a href="'+esc(model.guideHref)+'">Read the guide</a>':'')+'</span>'+
        '<span data-presentation-part="correction-history"><a href="#contribute/problem/'+esc(model.category)+'">'+esc(actions.suggestCorrection||'Suggest a correction')+'</a>'+
          ' <a href="#suggest/'+esc(model.category)+'">Suggest a missing entry</a>'+
          ' <a href="#propose/'+esc(model.category)+'">Propose a change to this list</a>'+
          (model.changesHref?' <a href="'+esc(model.changesHref)+'">Recent changes</a>':'')+'</span>'+
        '<span class="presentation-machine" data-presentation-part="machine-twin"><a href="'+esc(datasetHref)+'" download>Download the data</a></span>'+
      '</nav></article>';
  }

  /* A decision on the map that is not compared yet, on one screen: what it is, that it is not compared,
     the closest decisions that are, and one way to ask for it. Until 2026-10-28 this took eight
     sections ("What links here", "Data for agents") to say "not yet" four times. */
  function liveGapFrame(packageValue,model){
    const strings=packageValue&&packageValue.strings||{}, search=strings.search||{};
    const route=model.route||('#not-yet-covered/'+model.category);
    const path=(model.path||[]).map(function(item,index,all){
      const label=esc(displayNeed(item.label));
      if(index===all.length-1)return '<span aria-current="page">'+label+'</span>';
      return item.href?'<a href="'+esc(item.href)+'">'+label+'</a>':'<span>'+label+'</span>';
    }).join('<i aria-hidden="true">›</i>');
    const ask='#contribute/want/'+encodeURIComponent(model.title);
    const near=(model.nearest||[]).map(function(item){
      return '<li><a href="'+esc(item.href)+'">'+esc(item.label)+'</a>'+(item.n?' <span>'+esc(String(item.n))+' compared</span>':'')+'</li>';
    }).join('');
    return '<article class="presentation-page presentation-category presentation-gap dp dp-gap" data-presentation-kind="category"'+
      ' data-presentation-state="not-yet-covered" data-presentation-route="'+esc(route)+'"'+
      ' data-presentation-instance="'+esc(model.instance||'conscious-consuming')+'">'+
      '<form class="presentation-search" data-presentation-part="search" data-presentation-search-form role="search">'+
        '<label for="presentation-search-input" class="sr-only">'+esc(search.label||'Search')+'</label>'+
        '<span><input id="presentation-search-input" type="search" placeholder="'+esc(search.placeholder||'Search')+'" autocomplete="off">'+
        '<button type="submit">'+esc(search.submit||'Search')+'</button></span></form>'+
      '<nav class="presentation-path" data-presentation-part="path" aria-label="Where this decision sits">'+path+'</nav>'+
      '<header class="decision-head presentation-lead dp-lead" data-presentation-part="lead"><h1>'+esc(model.title)+'</h1></header>'+
      '<p class="presentation-coverage dp-coverage" data-presentation-part="coverage"><strong>Not compared yet.</strong> '+esc(model.coverageText||'')+'</p>'+
      '<div class="presentation-main-action dp-gap-ask" data-presentation-part="main-action"><a class="savebtn" href="'+esc(ask)+'" data-presentation-main-action>Ask for this comparison</a></div>'+
      '<section class="presentation-facts dp-body" data-presentation-part="facts" aria-labelledby="dp-gap-near">'+
        (near?'<h2 id="dp-gap-near" class="dp-table-h">Closest decisions we compare</h2><ul class="dp-gap-near">'+near+'</ul>':'<h2 id="dp-gap-near" class="sr-only">Closest decisions</h2><p class="dp-hint">Nothing near this is compared yet.</p>')+
        '<div data-presentation-part="applied-values"></div></section>'+
      '<nav class="dp-links" aria-label="More about this decision">'+
        '<span data-presentation-part="sources"><a href="'+esc(ask)+'">Suggest a source</a></span>'+
        '<span data-presentation-part="connections">'+(model.needHref?'<a href="'+esc(model.needHref)+'">More in '+esc(displayNeed(model.needLabel||''))+'</a>':'')+'</span>'+
        '<span data-presentation-part="links-here"><a href="#map">Explore</a></span>'+
        '<span data-presentation-part="correction-history"></span>'+
        '<span class="presentation-machine" data-presentation-part="machine-twin"><a href="./data/presentation.json" download>Download the map</a></span>'+
      '</nav></article>';
  }

  function categoryFrame(packageValue,model){
    if(model&&model.live&&model.gap&&model.title)return liveGapFrame(packageValue,model);
    if(model&&model.live&&model.title)return liveCategoryFrame(packageValue,model);
    const route=model.route||('#decide/'+model.category);
    const fixture=model.fixture||fixtureFor(packageValue,'category',route);
    if(!fixture)throw new Error('No presentation category fixture for '+route);
    const strings=packageValue.strings||{}, search=strings.search||{}, actions=strings.actions||{};
    const pageKind=(packageValue.pageKinds||[]).find(function(item){return item.id==='category';});
    const coverageKey=fixture.state==='not-yet-covered'?'notCovered':fixture.state;
    const coverage=(strings.coverage||{})[coverageKey]||(strings.coverage||{}).rich||{};
    const facts=(fixture.expected&&fixture.expected.mustShow||[]).filter(function(text){return text!==fixture.title;});
    const path=(fixture.expected&&fixture.expected.path||[]);
    const sourceText=model.sourceText||'The source notes used by this comparison are available on each choice.';
    const guideLink=model.guideHref?'<a href="'+esc(model.guideHref)+'">Read the category guide</a>':'';
    const linksHere=guideLink||'<span>No published guide links to this decision yet.</span>';
    const datasetHref=model.datasetHref||('./data/'+model.category+'.json');
    const stateCopy=pageKind&&pageKind.stateCopy&&(pageKind.stateCopy[fixture.state]||pageKind.stateCopy[coverageKey])||'';

    if(fixture.state==='not-yet-covered'){
      const parent=(fixture.expected&&fixture.expected.path&&fixture.expected.path[0])||model.parentLabel||'this need';
      const missing=(fixture.expected&&fixture.expected.mustShow||[]).filter(function(text){return text!==fixture.title;});
      const action=fixture.expected&&fixture.expected.action||coverage.action||'Suggest sources';
      return '<article class="presentation-page presentation-category presentation-gap"'+
        ' data-presentation-kind="category" data-presentation-state="not-yet-covered"'+
        ' data-presentation-route="'+esc(route)+'" data-presentation-instance="'+esc(model.instance||'conscious-consuming')+'">'+
        '<form class="presentation-search" data-presentation-part="search" data-presentation-search-form role="search"><label for="presentation-search-input">'+esc(search.label||'Search')+'</label><span><input id="presentation-search-input" type="search" placeholder="'+esc(search.placeholder||'Search')+'" autocomplete="off"><button type="submit">'+esc(search.submit||'Search')+'</button></span></form>'+
        '<nav class="presentation-path" data-presentation-part="path" aria-label="Decision path">'+path.map(function(label,index){return '<span'+(index===path.length-1?' aria-current="page"':'')+'>'+esc(displayNeed(label))+'</span>';}).join('<i aria-hidden="true">›</i>')+'</nav>'+
        '<header class="decision-head presentation-lead" data-presentation-part="lead"><div class="decision-kicker">Decision</div><h1>'+esc(fixture.title)+'</h1><p class="decision-read">Mapped under '+esc(parent)+'. We do not have a comparison yet.</p></header>'+
        '<div class="presentation-coverage" data-presentation-part="coverage"><strong>'+esc(coverage.label||'Not yet covered')+'</strong><span>'+esc(stateCopy.replace('{decision}',fixture.title).replace('{parent}',parent))+'</span></div>'+
        '<div class="presentation-main-action" data-presentation-part="main-action"><a class="savebtn" href="#contribute/want/'+encodeURIComponent(fixture.title)+'" data-presentation-main-action>'+esc(action)+'</a><span>Add a source and date for the first factual comparison.</span></div>'+
        '<section class="presentation-facts presentation-gap-facts" data-presentation-part="facts"><div class="decision-kicker">What is missing</div><h2>A source-backed comparison</h2>'+missing.map(function(text){return '<p>'+esc(text)+'</p>';}).join('')+'<div data-presentation-part="applied-values"><h3>Why there is no answer</h3><p>The baseline, My rules, and practical choices cannot rank options until comparable facts exist.</p></div></section>'+
        '<section class="presentation-support" data-presentation-part="sources"><div class="decision-kicker">Sources</div><h2>Sources</h2><p>No source-backed comparison has been accepted for '+esc(fixture.title)+' yet.</p><a href="#contribute/want/'+encodeURIComponent(fixture.title)+'">'+esc(action)+'</a></section>'+
        '<section class="presentation-support" data-presentation-part="connections"><h2>Connections</h2><p>This decision remains mapped under '+esc(parent)+' so it can be found before coverage exists.</p>'+((model.needHref)?'<a href="'+esc(model.needHref)+'">Open '+esc(parent)+'</a>':'')+'</section>'+
        '<section class="presentation-support" data-presentation-part="links-here"><h2>What links here</h2><p>The taxonomy and this stable address link to the same missing decision.</p></section>'+
        '<section class="presentation-support" data-presentation-part="correction-history"><h2>Corrections and history</h2><p>'+esc((strings.fieldStates||{}).noRecentChanges||'No recent changes are recorded for this page.')+'</p><a href="#contribute/want/'+encodeURIComponent(fixture.title)+'">'+esc(action)+'</a></section>'+
        '<section class="presentation-support presentation-machine" data-presentation-part="machine-twin"><h2>'+esc(actions.dataForAgents||'Data for agents')+'</h2><p>The machine-readable taxonomy records this decision as not yet covered.</p><a href="./data/presentation.json">presentation.json</a></section></article>';
    }

    return '<article class="presentation-page presentation-category"'+
      ' data-presentation-kind="category"'+
      ' data-presentation-state="'+esc(fixture.state)+'"'+
      ' data-presentation-route="'+esc(route)+'"'+
      ' data-presentation-instance="'+esc(model.instance||'conscious-consuming')+'">'+
      '<form class="presentation-search" data-presentation-part="search" data-presentation-search-form role="search">'+
        '<label for="presentation-search-input">'+esc(search.label||'Search')+'</label>'+
        '<span><input id="presentation-search-input" type="search" placeholder="'+esc(search.placeholder||'Search')+'" autocomplete="off">'+
        '<button type="submit">'+esc(search.submit||'Search')+'</button></span></form>'+
      '<nav class="presentation-path" data-presentation-part="path" aria-label="Decision path">'+
        path.map(function(label,index){return '<span'+(index===path.length-1?' aria-current="page"':'')+'>'+esc(displayNeed(label))+'</span>';}).join('<i aria-hidden="true">›</i>')+'</nav>'+
      '<header class="decision-head presentation-lead" data-presentation-part="lead"><div class="decision-kicker">Decision</div><h1>'+esc(fixture.title)+'</h1><p class="decision-read">'+esc(model.read||'')+'</p></header>'+
      '<div class="presentation-coverage" data-presentation-part="coverage"><strong>'+esc(coverage.label||fixture.expected.coverage)+'</strong><span>'+esc(stateCopy)+'</span></div>'+
      '<div class="presentation-main-action" data-presentation-part="main-action"><button class="savebtn" id="decision-save-list" type="button" data-presentation-main-action>'+esc(pageKind&&pageKind.mainAction||actions.saveList||fixture.expected.action)+'</button><span id="decision-save-status" aria-live="polite">Saves on this device and travels with Your file.</span></div>'+
      '<section class="presentation-facts" data-presentation-part="facts" aria-labelledby="presentation-facts-title"><div class="presentation-facts-head"><div><div class="decision-kicker">Compare</div><h2 id="presentation-facts-title">What can change the answer</h2></div><div class="presentation-fact-chips">'+facts.map(function(fact){return '<span>'+esc(fact)+'</span>';}).join('')+'</div></div>'+
        '<div data-presentation-slot="controls">'+(model.controlsHtml||'')+'</div>'+
        '<section id="decision-answers" data-presentation-part="applied-values"></section></section>'+
      '<section class="presentation-support" data-presentation-part="sources"><div class="decision-kicker">Sources</div><h2>Sources</h2><p>'+esc(sourceText)+'</p><a href="'+esc(datasetHref)+'">Open the comparison data</a></section>'+
      '<section data-presentation-part="connections">'+(model.connectionsHtml||'<h2>Connections</h2><p>This decision is connected to its entries and source notes.</p>')+'</section>'+
      '<section class="presentation-support" data-presentation-part="links-here"><h2>What links here</h2><p>'+linksHere+'</p></section>'+
      '<section class="presentation-support presentation-history" data-presentation-part="correction-history"><h2>Corrections and history</h2><p>'+
        esc((strings.fieldStates||{}).noRecentChanges||'No recent changes are recorded for this page.')+'</p><a href="#contribute/problem/'+esc(model.category)+'">'+esc(actions.suggestCorrection||'Suggest a correction')+'</a></section>'+
      '<section class="presentation-support presentation-machine" data-presentation-part="machine-twin"><h2>'+esc(actions.dataForAgents||'Data for agents')+'</h2><p>The page and the machine-readable comparison use the same generated facts.</p><a href="'+esc(datasetHref)+'">'+esc(model.category)+'.json</a><a href="./data/presentation.json">presentation.json</a></section>'+
      '</article>';
  }

  function entryFrame(packageValue,model){
    const route=model.route, fixture=model.fixture||fixtureFor(packageValue,'entry',route);
    if(!fixture)throw new Error('No presentation entry fixture for '+route);
    const strings=packageValue.strings||{}, search=strings.search||{}, actions=strings.actions||{};
    const pageKind=(packageValue.pageKinds||[]).find(function(item){return item.id==='entry';});
    const coverageKey=fixture.state==='not-yet-covered'?'notCovered':fixture.state;
    const coverage=(strings.coverage||{})[coverageKey]||(strings.coverage||{}).rich||{};
    const stateCopy=pageKind&&pageKind.stateCopy&&(pageKind.stateCopy[fixture.state]||pageKind.stateCopy[coverageKey])||'';
    const path=fixture.expected&&fixture.expected.path||[];
    const action=fixture.expected&&fixture.expected.action||pageKind&&pageKind.mainAction||actions.saveChoice||'Save this choice';
    if(fixture.state==='not-yet-covered'){
      const decision=path[path.length-1]||fixture.title;
      return '<article class="presentation-page presentation-entry presentation-gap" data-presentation-kind="entry" data-presentation-state="not-yet-covered" data-presentation-route="'+esc(route)+'" data-presentation-instance="'+esc(model.instance||'conscious-consuming')+'">'+
        '<form class="presentation-search" data-presentation-part="search" data-presentation-search-form role="search"><label for="presentation-search-input">'+esc(search.label||'Search')+'</label><span><input id="presentation-search-input" type="search" placeholder="'+esc(search.placeholder||'Search')+'" autocomplete="off"><button type="submit">'+esc(search.submit||'Search')+'</button></span></form>'+
        '<nav class="presentation-path" data-presentation-part="path" aria-label="Entry path">'+path.map(function(label,index){return '<span'+(index===path.length-1?' aria-current="page"':'')+'>'+esc(displayNeed(label))+'</span>';}).join('<i aria-hidden="true">›</i>')+'</nav>'+
        '<header class="decision-head presentation-lead" data-presentation-part="lead"><div class="decision-kicker">Entry</div><h1>'+esc(decision)+'</h1><p class="decision-read">We do not have a comparison yet, so no entry page has been fabricated.</p></header>'+
        '<div class="presentation-coverage" data-presentation-part="coverage"><strong>'+esc(coverage.label||'Not yet covered')+'</strong><span>'+esc(stateCopy)+'</span></div>'+
        '<div class="presentation-main-action" data-presentation-part="main-action"><a class="savebtn" href="#contribute/want/'+encodeURIComponent(decision)+'" data-presentation-main-action>'+esc(action)+'</a><span>Add a source-backed record to begin coverage.</span></div>'+
        '<section class="presentation-support" data-presentation-part="sources"><h2>Sources</h2><p>No source-backed entry has been supplied.</p></section>'+
        '<section class="presentation-support" data-presentation-part="connections"><h2>Connections</h2><p>The missing entry remains attached to '+esc(decision)+' rather than appearing as a product.</p></section>'+
        '<section class="presentation-support" data-presentation-part="links-here"><h2>What links here</h2><p>The mapped decision is the only current parent.</p></section>'+
        '<section class="presentation-support" data-presentation-part="correction-history"><h2>Corrections and history</h2><p>'+esc((strings.fieldStates||{}).noRecentChanges||'No recent changes are recorded for this page.')+'</p><a href="#contribute/want/'+encodeURIComponent(decision)+'">'+esc(action)+'</a></section>'+
        '<section class="presentation-support presentation-machine" data-presentation-part="machine-twin"><h2>'+esc(actions.dataForAgents||'Data for agents')+'</h2><p>The taxonomy records a missing decision, not an invented entry.</p><a href="./data/presentation.json">presentation.json</a></section></article>';
    }
    const facts=(model.facts||[]).map(function(fact){
      const evidence=fact.source?'<a href="'+esc(fact.source)+'" target="_blank" rel="noopener">Source'+(fact.asof?' · '+esc(fact.asof):'')+'</a>':'<strong>'+esc(fact.missing||((strings.fieldStates||{}).sourceMissing||'Source not supplied'))+'</strong>';
      return '<div class="presentation-entry-fact"><div><span>'+esc(fact.label)+'</span><b>'+esc(fact.band||'')+'</b></div><p>'+esc(fact.note||'')+'</p>'+evidence+'</div>';
    }).join('');
    const sourceLinks=(model.sources||[]).map(function(source){return '<a href="'+esc(source.url)+'" target="_blank" rel="noopener">'+esc(source.label)+(source.asof?' · '+esc(source.asof):'')+'</a>';}).join('');
    const mainAction=model.saved?'Remove saved choice':action;
    return '<article class="presentation-page presentation-entry" data-presentation-kind="entry" data-presentation-state="'+esc(fixture.state)+'" data-presentation-route="'+esc(route)+'" data-presentation-instance="'+esc(model.instance||'conscious-consuming')+'">'+
      '<form class="presentation-search" data-presentation-part="search" data-presentation-search-form role="search"><label for="presentation-search-input">'+esc(search.label||'Search')+'</label><span><input id="presentation-search-input" type="search" placeholder="'+esc(search.placeholder||'Search')+'" autocomplete="off"><button type="submit">'+esc(search.submit||'Search')+'</button></span></form>'+
      '<nav class="presentation-path" data-presentation-part="path" aria-label="Entry path">'+path.map(function(label,index){return '<span'+(index===path.length-1?' aria-current="page"':'')+'>'+esc(displayNeed(label))+'</span>';}).join('<i aria-hidden="true">›</i>')+'</nav>'+
      '<header class="decision-head presentation-lead" data-presentation-part="lead"><div class="decision-kicker">'+esc(model.type||'Entry')+'</div><h1>'+esc(fixture.title)+'</h1><p class="decision-read">'+esc(model.displayName||model.description||'')+'</p></header>'+
      '<div class="presentation-coverage" data-presentation-part="coverage"><strong>'+esc(coverage.label||fixture.expected.coverage)+'</strong><span>'+esc(stateCopy)+'</span></div>'+
      '<div class="presentation-main-action" data-presentation-part="main-action"><button class="savebtn'+(model.saved?' on':'')+'" id="entry-save-choice" type="button" data-presentation-main-action>'+esc(mainAction)+'</button><span>Saved choices stay on this device and travel with Your file.</span></div>'+
      '<section class="presentation-entry-answer" data-presentation-part="applied-values"><div class="decision-kicker">Current answer</div><h2>'+esc(model.answer||'A starting view')+'</h2><p>'+esc(model.why||'The answer uses the baseline, My rules, and the practical choices for this decision.')+'</p><a href="'+esc(model.allHref||'#map')+'">Show every choice</a></section>'+
      '<section class="presentation-entry-facts" data-presentation-part="facts"><div class="decision-kicker">Facts</div><h2>What matters here</h2>'+facts+'</section>'+
      '<section class="presentation-support" data-presentation-part="sources"><div class="decision-kicker">Sources</div><h2>Sources</h2><p>Sources sit beside the facts they support. Note-only fields are marked above.</p>'+sourceLinks+'</section>'+
      '<section class="presentation-support" data-presentation-part="connections"><h2>Connections</h2>'+(model.connectionsHtml||'<p>No typed connections are recorded for this entry.</p>')+'</section>'+
      '<section class="presentation-support" data-presentation-part="links-here"><h2>What links here</h2><p><a href="'+esc(model.allHref||'#map')+'">'+esc(model.categoryLabel||'Decision')+'</a>'+(model.guideHref?' · <a href="'+esc(model.guideHref)+'">Category guide</a>':'')+'</p></section>'+
      '<section class="presentation-support" data-presentation-part="correction-history"><h2>Corrections and history</h2><p>'+esc((strings.fieldStates||{}).noRecentChanges||'No recent changes are recorded for this page.')+'</p><a href="#contribute/problem/'+encodeURIComponent(model.category||'')+'">'+esc(actions.suggestCorrection||'Suggest a correction')+'</a></section>'+
      '<section class="presentation-support presentation-machine" data-presentation-part="machine-twin"><h2>'+esc(actions.dataForAgents||'Data for agents')+'</h2><p>The page and machine-readable entry use the same facts and missing-field states.</p><a href="'+esc(model.datasetHref||'./data/presentation.json')+'">'+esc(model.category||'entry')+'.json</a></section></article>';
  }

  function unknownFrame(packageValue,model){
    const strings=packageValue&&packageValue.strings||{}, search=strings.search||{}, errors=strings.errors||{};
    return '<article class="presentation-page presentation-miss dp"><header class="decision-head dp-lead"><h1>'+esc(errors.unknownPage||search.missTitle||'We could not find this page')+'</h1>'+
      '<p class="decision-read">Nothing lives at this address. Search for what you were after, or browse everything on the map.</p></header>'+
      '<form class="presentation-search" data-presentation-search-form role="search"><label for="presentation-search-input" class="sr-only">'+esc(search.label||'Search')+'</label><span><input id="presentation-search-input" type="search" placeholder="'+esc(search.placeholder||'Search')+'" value="'+esc(String(model.query||'').replace(/[-/]+/g,' ').trim())+'" autocomplete="off"><button type="submit">'+esc(search.submit||'Search')+'</button></span></form>'+
      '<p><a class="savebtn" href="#map">Browse everything</a></p></article>';
  }


  /* Product names as Open Food Facts publishes them (2026-11-11): about one in twenty arrives in
     capitals ("KING COOKIES"), all lower case ("profiteroles"), with a shelf code and a line break
     in front ("1312\nTORTA DE ACEITE"), or with underscores. Shown as written they read as a data
     dump. This writes them the way a shop label would: one line, sentence case, the brand's own
     words capitalised. Only barcode records are touched; a curated name is whatever its editor
     wrote. The stored record keeps the source's spelling. */
  function tidyName(name,brand){
    let s=String(name||'');
    if(!s)return s;
    s=s.replace(/^\s*\d{3,}\s*[\r\n]+/,'').replace(/[\r\n\t]+/g,' ').replace(/_+/g,' ').replace(/\s{2,}/g,' ').trim();
    const letters=s.replace(/[^\p{L}]/gu,'');
    if(letters.length<4)return s;
    const upper=letters.replace(/[^\p{Lu}]/gu,'').length/letters.length;
    const allLower=letters===letters.toLowerCase();
    if(upper<=0.8&&!allLower)return s;
    if(!/\s/.test(s)&&letters.length<=5&&!allLower)return s;   // one short word in capitals is an acronym: IKEA, HSBC
    let out=s.toLowerCase();
    // Keep the brand's own words capitalised when the name carries them.
    const b=String(brand||'').trim();
    if(b){
      const words=b.split(/\s+/).filter(w=>w.replace(/[^\p{L}]/gu,'').length>=2);
      for(const w of words){
        const n=w.replace(/[^\p{L}]/gu,'').length, lw=w.toLowerCase();
        const cased=w===lw?w.charAt(0).toUpperCase()+w.slice(1)
          :(w===w.toUpperCase()&&n>4)?w.charAt(0).toUpperCase()+w.slice(1).toLowerCase():w;
        const re=new RegExp('(^|[^\\p{L}])'+lw.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^\\p{L}])','gu');
        out=out.replace(re,(m,pre)=>pre+cased);
      }
    }
    return out.charAt(0).toUpperCase()+out.slice(1);
  }
  function tidyDataset(ds){
    const list=ds&&(ds.products||ds.resources);
    if(!Array.isArray(list))return ds;
    for(const p of list)if(p&&p.code&&p.name){const t=tidyName(p.name,p.brand);if(t!==p.name){p.nameSource=p.nameSource||p.name;p.name=t;}}
    return ds;
  }
  return {load:load,current:current,fixtureFor:fixtureFor,categoryFrame:categoryFrame,entryFrame:entryFrame,unknownFrame:unknownFrame,tidyName:tidyName,tidyDataset:tidyDataset};
});
