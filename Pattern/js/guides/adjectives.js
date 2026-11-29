function renderAdjectiveGuide(){
  // Example tab: the cheat sheet is built as HTML so every table cell remains real text.
  if(currentSub==="Example"){
    const forms=[
      ["alt","älter","am ältesten"],["arm","ärmer","am ärmsten"],["billig","billiger","am billigsten"],["breit","breiter","am breitesten"],
      ["bunt","bunter","am buntesten"],["dunkel","dunkler","am dunkelsten"],["einfach","einfacher","am einfachsten"],["eng","enger","am engsten"],
      ["gern","lieber","am liebsten"],["gesund","gesünder","am gesündesten"],["groß","größer","am größten"],["gut","besser","am besten"],
      ["hässlich","hässlicher","am hässlichsten"],["hoch","höher","am höchsten"],["interessant","interessanter","am interessantesten"],["jung","jünger","am jüngsten"],
      ["kalt","kälter","am kältesten"],["klug","klüger","am klügsten"],["kurz","kürzer","am kürzesten"],["lang","länger","am längsten"],
      ["langsam","langsamer","am langsamsten"],["laut","lauter","am lautesten"],["nah","näher","am nächsten"],["neu","neuer","am neuesten"],
      ["schnell","schneller","am schnellsten"],["schön","schöner","am schönsten"],["stark","stärker","am stärksten"],["süß","süßer","am süßesten"],
      ["teuer","teurer","am teuersten"],["viel","mehr","am meisten"],["warm","wärmer","am wärmsten"],["weit","weiter","am weitesten"]
    ];
    const comparison=[
      "so ... wie","genauso ... wie","nicht so ... wie","fast so ... wie","halb so ... wie","mehr ... als","weniger ... als","je ... desto"
    ];
    return `
      <section class="grammar-shell adjective-example-shell">
        <div class="cheat-sheet-card">
          
          <div class="cheat-sheet-subtitle">Steigerungsformen</div>
          <div class="cheat-sheet-grid">
            <div>
              <table class="cheat-left-table">
                <thead><tr><th>Positiv</th><th>Komparativ</th><th>Superlativ</th></tr></thead>
                <tbody>${forms.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</tbody>
              </table>
              <div class="cheat-foot">+ als</div>
            </div>
            <div class="cheat-side">
              <div>
                <h3 class="cheat-block-title">Comparisons</h3>
                <ul class="cheat-list">${comparison.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
              </div>
              <div>
                <h3 class="cheat-block-title">Deklination <span class="cheat-muted">(nominalised adjectives)</span></h3>
                <div class="cheat-type">
                  <h4 class="cheat-type-title">• Type 1: <span class="cheat-muted">definite article</span></h4>
                  <table class="cheat-mini-table">
                    <thead><tr><th></th><th>Masc</th><th>Neu</th><th>fem</th><th>pl</th></tr></thead>
                    <tbody>
                      <tr><td>Nom</td><td>der -e</td><td>das -e</td><td>die -e</td><td>die -en</td></tr>
                      <tr><td>Akk</td><td>den -en</td><td>das -e</td><td>die -e</td><td>die -en</td></tr>
                      <tr><td>Dat</td><td colspan="2" rowspan="1">dem -en</td><td>der -en</td><td>den -en</td></tr>
                      <tr><td>Gen</td><td colspan="2">des -en</td><td>der -en</td><td>der -en</td></tr>
                    </tbody>
                  </table>
                </div>
                <div class="cheat-type">
                  <h4 class="cheat-type-title">• Type 2: <span class="cheat-muted">indefinite article</span></h4>
                  <table class="cheat-mini-table">
                    <thead><tr><th></th><th>Masc</th><th>Neu</th><th>fem</th><th>pl</th></tr></thead>
                    <tbody>
                      <tr><td>Nom</td><td>ein -er</td><td>ein -es</td><td>eine -e</td><td>keine -en</td></tr>
                      <tr><td>Akk</td><td>einen -en</td><td>ein -es</td><td>eine -e</td><td>keine -en</td></tr>
                      <tr><td>Dat</td><td colspan="2">einem -en</td><td>einer -en</td><td>keinen -en</td></tr>
                      <tr><td>Gen</td><td colspan="2">eines -en</td><td>einer -en</td><td>keiner -en</td></tr>
                    </tbody>
                  </table>
                </div>
                <div class="cheat-type">
                  <h4 class="cheat-type-title">• Type 3: <span class="cheat-muted">no article</span></h4>
                  <table class="cheat-mini-table">
                    <thead><tr><th></th><th>Masc</th><th>Neu</th><th>fem</th><th>pl</th></tr></thead>
                    <tbody>
                      <tr><td>Nom</td><td>-er</td><td>-es</td><td>-e</td><td>-e</td></tr>
                      <tr><td>Akk</td><td>-en</td><td>-es</td><td>-e</td><td>-e</td></tr>
                      <tr><td>Dat</td><td colspan="2">-em</td><td>-er</td><td>-en</td></tr>
                      <tr><td>Gen</td><td colspan="2">-en</td><td>-er</td><td>-er</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>`;
  }

  const query=search.value.trim().toLowerCase();
  const validSearch=!query ||
    TOPICS[currentTopic].searchable.some(x=>x.toLowerCase().includes(query)) ||
    "adjective endings german adjective declension clear article weak article".includes(query);
  if(!validSearch)return emptyState();

  const showTree=currentSub==="The Simple Tree";
  const showLazy=currentSub==="Lazy Adjectives";

  const ending=(word,suffix)=>{
    if(!suffix)return esc(word);
    const i=word.lastIndexOf(suffix);
    if(i===-1)return esc(word);
    return esc(word.slice(0,i))+`<strong class="ending">${esc(suffix)}</strong>`;
  };

  const ex=(word,suffix,english)=>
    `<div class="example"><span>${ending(word,suffix)}</span> <span class="result">→ ${esc(english)}</span></div>`;

  const lazyContent=`
    <div class="branch blue">
      <div class="branch-head"><div class="badge">1.</div><div class="branch-title">LAZY ADJECTIVES</div></div>
      <p class="branch-sub">After a clear article</p>
      <div class="tip-line"><span>●</span><span>The article already shows the signal: <b>der, die, das, den…</b></span></div>
      ${frame({title:"ADJECTIVE ENDING",text:"-e or -en",theme:"blue"})}
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Use <span class="mono">-e</span> in these singular forms</div>
        <p class="rule-copy">The article already gives the gender/case signal.</p>
        <div class="examples">
          ${ex("der alte Mann","e","the old man")}
          ${ex("das kleine Kind","e","the small child")}
          ${ex("die schöne Frau","e","the beautiful woman")}
        </div>
      </div>
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Use <span class="mono">-en</span> for everything else</div>
        <p class="rule-copy">Plural, dative, genitive, and masculine accusative usually take <span class="mono">-en</span>.</p>
        <div class="examples">
          ${ex("die neuen Bücher","en","the new books")}
          ${ex("mit dem alten Mann","en","with the old man")}
          ${ex("des kleinen Kindes","en","of the small child")}
          ${ex("den alten Mann","en","the old man — accusative")}
        </div>
      </div>
    </div>`;

  const workingContent=`
    <div class="branch orange">
      <div class="branch-head"><div class="badge">2.</div><div class="branch-title">WORKING ADJECTIVES</div></div>
      <p class="branch-sub">After ein / mein / kein and similar forms</p>
      <div class="tip-line"><span>●</span><span>The article gives less information, so the adjective shows the missing signal.</span></div>
      ${frame({title:"ADJECTIVE DOES THE JOB",text:"Show the missing signal",theme:"orange"})}
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Nominative</div>
        <div class="examples">
          ${ex("ein alter Mann","er","an old man")}
          ${ex("ein kleines Kind","es","a small child")}
          ${ex("eine schöne Frau","e","a beautiful woman")}
        </div>
      </div>
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Accusative</div>
        <div class="examples">
          ${ex("einen alten Mann","en","an old man — masculine object")}
          ${ex("ein kleines Kind","es","a small child — neuter object")}
          ${ex("eine schöne Frau","e","a beautiful woman — feminine object")}
        </div>
      </div>
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Plural / Dative / Genitive</div>
        <div class="examples">
          ${ex("meine neuen Bücher","en","my new books")}
          ${ex("mit meinem alten Vater","en","with my old father")}
        </div>
      </div>
    </div>`;

  const treeContent=`
    <div class="branch blue">
      <div class="branch-head"><div class="badge">1.</div><div class="branch-title">LAZY ADJECTIVES</div></div>
      <p class="branch-sub">After a clear article</p>
      <div class="tip-line"><span>●</span><span>The article already shows the signal: <b>der, die, das, den…</b></span></div>
      ${frame({title:"ADJECTIVE ENDING",text:"-e or -en",theme:"blue"})}
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span><span>Usually <span class="mono">-e</span> in simple singular forms</span></div>
        <div class="examples">
          ${ex("der alte Mann","e","the old man")}
          ${ex("das kleine Kind","e","the small child")}
          ${ex("die schöne Frau","e","the beautiful woman")}
        </div>
      </div>
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span><span><span class="mono">-en</span> for the rest</span></div>
        <div class="examples">
          ${ex("die neuen Bücher","en","the new books")}
          ${ex("mit dem alten Mann","en","with the old man")}
          ${ex("des kleinen Kindes","en","of the small child")}
          ${ex("den alten Mann","en","the old man — accusative")}
        </div>
      </div>
    </div>

    <div class="branch orange">
      <div class="branch-head"><div class="badge">2.</div><div class="branch-title">WORKING ADJECTIVES</div></div>
      <p class="branch-sub">After ein / mein / kein and similar forms</p>
      <div class="tip-line"><span>●</span><span>The adjective shows the missing signal.</span></div>
      ${frame({title:"ADJECTIVE DOES THE JOB",text:"Show the missing signal",theme:"orange"})}
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Nominative</div>
        <div class="examples">
          ${ex("ein alter Mann","er","an old man")}
          ${ex("ein kleines Kind","es","a small child")}
          ${ex("eine schöne Frau","e","a beautiful woman")}
        </div>
      </div>
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Accusative</div>
        <div class="examples">
          ${ex("einen alten Mann","en","an old man — masculine object")}
          ${ex("ein kleines Kind","es","a small child — neuter object")}
          ${ex("eine schöne Frau","e","a beautiful woman — feminine object")}
        </div>
      </div>
      <div class="rule-section">
        <div class="rule-heading"><span class="check">✓</span>Plural / Dative / Genitive</div>
        <div class="examples">
          ${ex("meine neuen Bücher","en","my new books")}
          ${ex("mit meinem alten Vater","en","with my old father")}
        </div>
      </div>
    </div>`;

  const content=showTree?treeContent:(showLazy?lazyContent:workingContent);
  const title=showTree?"GERMAN ADJECTIVE ENDINGS":showLazy?"LAZY ADJECTIVES":"WORKING ADJECTIVES";
  const subtitle=showTree?"The simple ending tree":showLazy?"After a clear article":"After a weak article";

  return `
    <section class="grammar-shell">
      <h2 class="grammar-title">${title}</h2>
      <div class="grammar-subtitle">${subtitle}</div>
      <div class="branch-grid ${showTree?"":"single-view"}">${content}</div>
      ${showTree?`
      <div class="easy-recall">
        <div class="recall-icon">✦</div>
        <div>
          <div class="recall-title">EASY RECALL</div>
          <div class="recall-text">Clear article = the article shows the signal. Weak article = the adjective helps show the signal.</div>
        </div>
      </div>`:""}
    </section>`;
}

