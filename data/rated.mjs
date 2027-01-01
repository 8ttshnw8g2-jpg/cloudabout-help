// The age rating answers given to Apple on 2 January 2027 (rating 9+). Everything that goes to phones must keep them true, also after an update.
// Health or wellness topics: yes (sun, heat and swim safety, numbers to call). Everything below: none.
export const RATED = {
  'medical or treatment': /\b(first aid|cpr|defibrillat\w*|(bee |wasp |jellyfish |bluebottle )?stings?\b(?! ?ray)|snake ?bites?|spider ?bites?|(cold|ice) packs?|fingernail|bandages?|tourniquets?|ointments?|antidotes?|antihistamines?|paracetamol|ibuprofen|aspirin|antibiotics?|medicines?|medications?|dos(e|es|age)|symptoms?|diagnos\w*|treatments?|therap(y|ies|ist|ists)|remed(y|ies)|cures?|side effects?|vaccin\w*|prescriptions?)\b/i,
  tobacco: /\b(tobacco|cigarettes?|cigars?|smoking(?! ceremon)|smokers?|vap(e|es|ing)|shisha|hookah|nicotine)\b/i,
  drugs: /\b(drugs?|cannabis|marijuana|hemp|cocaine|heroin|opioids?|ketamine|mdma|psychedelics?|magic mushrooms?)\b/i,
  gambling: /\b(gambl\w*|casinos?|pokies?|slot machines?|betting|(?<!good )bets|poker|roulette|blackjack|lotter(y|ies)|lotto|keno|bingo|raffles?|sweepstakes?)\b/i,
  sexual: /\b(sex\w*|nud(e|es|ity)|naked|topless|erotic\w*|burlesque|strip ?(club|clubs|tease|per|pers)|lingerie|porn\w*|fetish|kink\w*|adults? only|life drawing)\b|\b18\s?\+|\br18/i,
  'violence or horror': /\b(murders?|murderer|kill(s|er|ers|ing|ed)?|stabb\w*|massacres?|tortur\w*|gore|gory|blood(y|shed|bath)|guns?|firearms?|weapons?|horror|zombies?|slasher|suicid\w*|self-harm)\b/i,
  profanity: /\b(f+u+c+k\w*|sh[i1]t\w*|bullsh\w*|c[u]nt\w*|bitch\w*|bastards?|arseholes?|assholes?|wank\w*|piss(ed)?|dickheads?|twats?)\b/i,
};
const words = x => JSON.stringify(x, (k, v) => typeof v === 'string' && /^(https?:|tel:)/.test(v) ? '' : v);
export const unrated = x => { const s = typeof x === 'string' ? x : words(x); return Object.entries(RATED).flatMap(([k, r]) => { const m = s.match(new RegExp('.{0,30}(?:' + r.source + ').{0,30}', 'i')); return m ? [`${k}: ${m[0]}`] : []; }); };
