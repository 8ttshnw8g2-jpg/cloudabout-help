// Decided 1 January 2027: no wine, beer or other alcohol words anywhere in the app, so the age rating stays lower.
// SHOWN is for words people read in the app. ABOUT is for the long description in a feed, which the app never shows: there "bar" or "alcohol-free" is fine, a wine tasting is not.
export const ABOUT = /\b(wines?|winer(y|ies)|vineyards?|cellar doors?|beers?|brewer(y|ies)|brewing co\w*|pubs?|cocktails?|gin|vodka|rum|whisk(e)?ys?|distiller(y|ies)|ciders?|champagne|prosecco|liquor|oktoberfest)\b/i;
export const SHOWN = new RegExp(ABOUT.source + '|\\b(alcohol\\w*|(?<!monkey |snack |juice |salad |milk )bars?|byo|booze|mocktails?|tavern|happy hour)\\b|\\b(first aid|cpr|(bee |jellyfish )?stings?\\?|(cold|ice) packs?|bandages?|antihistamines?|paracetamol|ibuprofen|antibiotics?|symptoms?|diagnos\\w*|dosage|medication|side effects?)(?!\\w)', 'i');
// The last group in SHOWN, also 1 January 2027: no first aid or treatment steps, as Apple counts those as medical information. Numbers to call, sun, heat and swim safety are fine.
// Every word an object would show, without its web addresses
export const wet = x => (JSON.stringify(x, (k, v) => typeof v === 'string' && /^(https?:|tel:)/.test(v) ? '' : v).match(new RegExp('.{0,40}' + SHOWN.source.replace(/^/, '(?:') + ').{0,40}', 'gi')) || []);
