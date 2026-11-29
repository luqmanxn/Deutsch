const B1_TRANSLATION_CACHE_KEY='b1-verstehen-translation-v1';
let B1_TRANSLATION_CACHE={};
try{B1_TRANSLATION_CACHE=JSON.parse(localStorage.getItem(B1_TRANSLATION_CACHE_KEY)||'{}')||{};}catch(e){}
const dialogueTranslationCache=new Map();

let BOOK_MARKDOWN_VOCAB_INDEX = null;
let BOOK_TRANSLATION_INDEX = null;

const LESSON_TRANSLATION_CACHE={};
