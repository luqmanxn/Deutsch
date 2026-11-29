function renderTimeGuide(){
  const query=search.value.trim().toLowerCase();
  if(query && !TOPICS[currentTopic].searchable.some(x=>x.toLowerCase().includes(query)))return emptyState();

  const weekdays=[
    ["Montag","Monday"],["Dienstag","Tuesday"],["Mittwoch","Wednesday"],
    ["Donnerstag","Thursday"],["Freitag","Friday"],["Samstag","Saturday"],["Sonntag","Sunday"]
  ];
  const months=[
    ["Januar","January"],["Februar","February"],["März","March"],["April","April"],
    ["Mai","May"],["Juni","June"],["Juli","July"],["August","August"],
    ["September","September"],["Oktober","October"],["November","November"],["Dezember","December"]
  ];
  const seasons=[["Frühling","spring"],["Sommer","summer"],["Herbst","autumn"],["Winter","winter"]];
  const dayTimes=[
    ["der Morgen","morning"],["der Vormittag","before noon"],["der Mittag","noon"],
    ["der Nachmittag","afternoon"],["der Abend","evening"],["die Nacht","night"]
  ];
  const dateWords=[
    ["gestern","yesterday"],["heute","today"],["morgen","tomorrow"],
    ["vorgestern","day before yesterday"],["übermorgen","day after tomorrow"]
  ];
  const frequency=[
    ["100%","immer","always"],["90%","fast immer","almost always"],
    ["80%","meistens","usually"],["70%","häufig","frequently"],["50%","oft","often"],
    ["20%","manchmal","sometimes"],["10%","selten","rarely"],["5%","fast nie","hardly ever"],["0%","nie","never"]
  ];
  const routines=[
    ["täglich / jeden Tag","every day"],["wöchentlich","weekly"],
    ["monatlich","monthly"],["jährlich","yearly"],["einmal pro Woche","once a week"]
  ];
  const preps=[
    ["Exact Time","um","um 9 Uhr"],["Days","am","am Dienstag"],
    ["Months/Seasons","im","im August"],["Duration","für","für eine Woche"],["Since","seit","seit 2020"]
  ];

  const twoCol=rows=>`<table class="time-table"><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</tbody></table>`;
  const threeCol=rows=>`<table class="time-table"><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</tbody></table>`;
  const block=(title,body)=>`<article class="time-block"><div class="time-block-head">${esc(title)}</div>${body}</article>`;

  const clockMarkup=`<div class="clock-area">
    <div class="clock">
      <span class="tick t1"></span><span class="tick t2"></span><span class="tick t3"></span><span class="tick t4"></span>
      <span class="tick t5"></span><span class="tick t6"></span><span class="tick t7"></span><span class="tick t8"></span>
      <span class="tick t9"></span><span class="tick t10"></span><span class="tick t11"></span><span class="tick t12"></span>
      <span class="hand-hour"></span><span class="hand-minute"></span><span class="clock-center"></span>
    </div>
    <div class="clock-notes">
      <strong>2:00</strong> → Zwei Uhr.<br>
      <strong>2:15</strong> → Viertel nach zwei.<br>
      <strong>2:30</strong> → Halb drei.<br>
      <strong>2:45</strong> → Viertel vor drei.<br>
      <strong>2:50</strong> → Zehn vor drei.
    </div>
  </div>`;

  const overview=`
    <div class="time-sheet-grid">
      <div class="time-column">
        ${block("Wochentage",twoCol(weekdays))}
        ${block("Zeitadverbien",twoCol(dateWords))}
        ${block("Häufigkeit",threeCol(frequency))}
        ${block("Zeit-Routinen",twoCol(routines))}
        ${block("Zeitpräpositionen",`<table class="time-table"><tbody>${preps.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</tbody></table><div class="time-note"><b>von Montag bis Freitag</b><br><b>in einer Stunde</b></div>`)}
      </div>
      <div class="time-column">
        ${block("Monate",twoCol(months))}
        ${block("Jahreszeiten",twoCol(seasons))}
        ${block("Uhrzeit",clockMarkup)}
        ${block("Tageszeiten",twoCol(dayTimes)+`<div class="time-note">am Abend, in der Nacht</div>`)}
      </div>
    </div>`;

  const clock=`<div class="time-sheet-grid">
    ${block("Uhrzeit",clockMarkup)}
    ${block("Zeitpräpositionen",threeCol(preps))}
  </div>`;

  const expressions=`<div class="time-sheet-grid">
    <div class="time-column">
      ${block("Zeitadverbien",twoCol(dateWords))}
      ${block("Häufigkeit",threeCol(frequency))}
      ${block("Zeit-Routinen",twoCol(routines))}
    </div>
    <div class="time-column">
      ${block("Tageszeiten",twoCol(dayTimes)+`<div class="time-note">am Abend, in der Nacht</div>`)}
      ${block("Monate",twoCol(months))}
      ${block("Jahreszeiten",twoCol(seasons))}
    </div>
  </div>`;

  const showOverview=currentSub==="Overview";
  const showClock=currentSub==="Clock Time";
  const title=showOverview?"GERMAN TIME":(showClock?"CLOCK TIME":"TIME EXPRESSIONS");
  const body=showOverview?overview:(showClock?clock:expressions);

  return `<section class="time-sheet">
    <div class="time-sheet-head"><h2 class="time-sheet-title">${title}</h2></div>
    ${body}
  </section>`;
}

