function renderNounsGuide(){
  const data={
    "Gender":{
      title:"NOUN GENDER",
      lead:"German nouns carry a grammatical gender. Learn the noun together with its article: der, die or das.",
      cards:[
        ["DER · masculine","Common patterns","Many nouns ending in -er, -en, -ig, -ling, -ismus are masculine.",[["der Lehrer","teacher"],["der Schmetterling","butterfly"],["der Tourismus","tourism"]]],
        ["DIE · feminine","Common patterns","Nouns ending in -ung, -heit, -keit, -schaft, -ion, -tät and many in -e are often feminine.",[["die Zeitung","newspaper"],["die Freiheit","freedom"],["die Situation","situation"]]],
        ["DAS · neuter","Common patterns","Many diminutives ending in -chen or -lein are neuter, as are many nouns made from infinitives.",[["das Mädchen","girl"],["das Häuschen","little house"],["das Essen","food / eating"]]]
      ]
    },
    "Plural":{
      title:"PLURAL FORMATION",
      lead:"German plurals use several patterns. Learn the plural with the noun instead of assuming one universal ending.",
      cards:[
        ["-E","der Tag → die Tage","Often used with masculine nouns; umlaut may appear.",[["der Tag","die Tage"],["der Stuhl","die Stühle"]]],
        ["-ER","das Kind → die Kinder","Common with many neuter nouns; umlaut is frequent.",[["das Kind","die Kinder"],["das Buch","die Bücher"]]],
        ["-EN / -N","die Frau → die Frauen","Very common with feminine nouns.",[["die Frau","die Frauen"],["die Lampe","die Lampen"]]],
        ["-S","das Auto → die Autos","Common with many shortened, borrowed or international words.",[["das Auto","die Autos"],["das Hotel","die Hotels"]]],
        ["NO ENDING","der Lehrer → die Lehrer","Some nouns keep the same ending; the article changes.",[["der Lehrer","die Lehrer"],["das Fenster","die Fenster"]]]
      ]
    },
    "Compound Nouns":{
      title:"COMPOUND NOUNS",
      lead:"The final noun determines the gender and the whole word behaves grammatically like that final noun.",
      cards:[
        ["das Schlafzimmer","Schlaf + Zimmer","The final noun Zimmer is neuter → das Schlafzimmer.",[["das Zimmer","room"],["das Schlafzimmer","bedroom"]]],
        ["die Haustür","Haus + Tür","The final noun Tür is feminine → die Haustür.",[["die Tür","door"],["die Haustür","front / house door"]]],
        ["der Fußballspieler","Fußball + Spieler","The final noun Spieler is masculine → der Fußballspieler.",[["der Spieler","player"],["der Fußballspieler","football player"]]]
      ]
    },
    "N-Declension":{
      title:"WEAK MASCULINE NOUNS · N-DECLENSION",
      lead:"Some masculine nouns add -n or -en outside the nominative singular.",
      cards:[
        ["Pattern","Nominative singular","Only the nominative singular stays without the extra ending.",[["der Student","student"],["Ich sehe den Studenten.","accusative"],["mit dem Studenten","dative"]]],
        ["Common examples","Learn the full pattern","These nouns are common enough to memorize as a group.",[["der Junge","den Jungen"],["der Mensch","den Menschen"],["der Herr","den Herrn"]]]
      ]
    }
  };
  const d=data[currentSub]||data["Gender"];
  const rows=d.cards.map(card=>`<article class="topic-card"><h3>${esc(card[0])}</h3><p style="font-size:15px;font-weight:800;color:var(--text);margin-bottom:8px">${esc(card[1])}</p><p>${esc(card[2])}</p><table class="mini-table"><tbody>${card[3].map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</tbody></table></article>`).join("");
  return `<section class="grammar-shell"><h2 class="grammar-title">${d.title}</h2><div class="grammar-subtitle">${esc(d.lead)}</div><div class="topic-grid">${rows}</div><div class="case-memory"><div class="case-memory-icon">💡</div><div><strong>Best habit:</strong><span>Learn the noun with its article and plural: <b>der Tisch · die Tische</b>.</span></div></div></section>`;
}

