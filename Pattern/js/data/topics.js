const TOPICS = {
  "Adjective Conjugation": {
    note: "Who shows the gender / case signal?",
    subs: ["The Simple Tree", "Lazy Adjectives", "Working Adjectives", "Example"],
    searchable: ["adjective conjugation", "adjective endings", "-e", "-en", "article signal"],
    render: renderAdjectiveGuide
  },
  "Cases": {
    note: "Four German cases, with articles, pronouns, prepositions, and adjective endings in one place.",
    subs: ["Cheat Sheet", "Nominative", "Accusative", "Dative", "Genitive"],
    searchable: ["wer", "wen", "wem", "wessen", "nominative", "accusative", "dative", "genitive", "pronomen", "präpositionen", "adjektivendungen"],
    render: renderCasesGuide
  },
  "Articles": {
    note: "The article often carries the grammar signal.",
    subs: ["Definite", "Indefinite", "Negative"],
    searchable: ["der die das", "ein eine", "kein keine"],
    render: renderArticlesGuide
  },
  "Nouns & Plurals": {
    note: "Gender, plural formation, compounds and weak masculine nouns.",
    subs: ["Gender", "Plural", "Compound Nouns", "N-Declension"],
    searchable: ["noun", "gender", "der", "die", "das", "plural", "umlaut", "compound", "n-declension", "student", "junge"],
    render: renderNounsGuide
  },
  "Verbs & Tenses": {
    note: "Six standard German indicative tenses, with the formation trick and examples for each.",
    subs: ["Präsens", "Präteritum", "Perfekt", "Plusquamperfekt", "Futur I", "Futur II"],
    searchable: ["präsens", "präteritum", "perfekt", "plusquamperfekt", "futur", "werden", "haben", "sein", "partizip", "tense", "time"],
    render: renderVerbsGuide
  },
  "Sentence Structure": {
    note: "Build German sentences: verb position, verb brackets, questions, subordinate clauses and infinitives.",
    subs: ["Main Clause", "Verb Bracket", "Questions", "Subordinate Clauses", "Infinitive Clauses"],
    searchable: ["verb position", "position 2", "verb bracket", "question", "weil", "dass", "obwohl", "subordinate", "zu", "um ... zu"],
    render: renderSentenceGuide
  },
  "Pronouns": {
    note: "Go beyond personal pronouns with demonstrative, indefinite and relative patterns.",
    subs: ["Demonstrative", "Indefinite", "Relative"],
    searchable: ["dieser", "jener", "jemand", "niemand", "etwas", "nichts", "man", "relative pronoun", "dessen", "deren"],
    render: renderPronounsGuide
  },
  "Prepositions": {
    note: "Fixed-case prepositions, time prepositions, prepositional verbs and da-/wo-compounds.",
    subs: ["Fixed Dative", "Fixed Accusative", "Temporal", "Prepositional Verbs", "da-/wo- Compounds"],
    searchable: ["mit", "nach", "aus", "zu", "von", "durch", "für", "gegen", "ohne", "um", "am", "im", "seit", "warten auf", "denken an", "woran", "darauf"],
    render: renderPrepositionsExtendedGuide
  },
  "Time": {
    note: "Days, months, frequency, clock time and useful time phrases.",
    subs: ["Overview", "Clock Time", "Time Expressions"],
    searchable: ["montag", "januar", "gestern", "heute", "morgen", "immer", "zeit", "uhr", "am", "im", "um", "für", "seit"],
    render: renderTimeGuide
  },
  "Grammar": {
    note: "Reference tools for negation, connectors, relative clauses, core grammar and quick practice.",
    subs: ["Cheat Sheet", "Pronouns", "Prepositions", "Word Order", "Verb Forms", "Negation", "Relative Clauses", "Connectors", "Common Mistakes", "Practice"],
    searchable: ["bestimmte artikel", "unbestimmte artikel", "relativpronomen", "personalpronomen", "reflexivpronomen", "possessivpronomen", "akkusativ", "dativ", "prepositions", "word order", "common endings", "werden", "haben", "sein", "modalverben", "verb", "position", "weil", "obwohl", "question", "nicht", "kein", "niemand", "nichts", "connector", "dass", "relative clause", "mistake", "practice"],
    render: function(){
      if(currentSub==="Negation") return renderNegationGuide();
      if(currentSub==="Relative Clauses") return renderRelativeGuide();
      if(currentSub==="Connectors") return renderConnectorGuide();
      if(currentSub==="Common Mistakes") return renderNegationGuide();
      if(currentSub==="Practice") return renderPracticeGuide();
      return renderGrammarHub();
    }
  }
};

