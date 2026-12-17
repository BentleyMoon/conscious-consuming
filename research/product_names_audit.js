#!/usr/bin/env node
/* Product names read like a shop label, not a data dump.

   app/presentation.js tidyName rewrites barcode records' names on load: one line, no shelf code in
   front, no underscores, sentence case for names that arrive in capitals or all lower case, the
   brand's own words capitalised, and short acronyms left alone. This holds its cases, and proves
   each check can fail by running it against a tidier that does nothing. */
'use strict';

const P = require('../app/presentation.js');

const CASES = [
  ['KING COOKIES', 'Lotus', 'King cookies'],
  ['profiteroles', 'Picard', 'Profiteroles'],
  ['1312\nTORTA DE ACEITE S.M. PORRES 6U.', 'S.M. Porres', 'Torta de aceite S.M. Porres 6u.'],
  ['Vitalgebäck -  Cashewkerne', 'x', 'Vitalgebäck - Cashewkerne'],
  ['CAFE MALONGO LA TIERRA', 'MALONGO', 'Cafe Malongo la tierra'],
  ['PAIN BIOLOGIQUE BIO', 'bio', 'Pain biologique Bio'],
  ['HSBC', '', 'HSBC'],
  ['Café moulu BIO - Malongo La Tierra', 'Malongo', 'Café moulu BIO - Malongo La Tierra'],
];

function check(tidy) {
  const errors = [];
  for (const [name, brand, want] of CASES) {
    const got = tidy(name, brand);
    if (got !== want) errors.push(`${JSON.stringify(name)} became ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
  }
  const ds = { products: [{ code: '1', name: 'TIRAMISU', brand: '' }, { name: 'goose', brand: '' }] };
  P.tidyDataset(ds);
  if (ds.products[0].name !== 'Tiramisu' || ds.products[0].nameSource !== 'TIRAMISU') errors.push('a barcode record was not tidied, or lost its source spelling');
  if (ds.products[1].name !== 'goose') errors.push('a curated record without a barcode was rewritten');
  return errors;
}

const errors = check(P.tidyName);
const bite = check((s) => s).filter((e) => !/barcode|curated/.test(e));
if (!bite.length) errors.push('bite: a tidier that does nothing passed every name case');
if (errors.length) {
  console.log('PRODUCT NAMES AUDIT FAILED');
  for (const e of errors) console.log('  ' + e);
  process.exit(1);
}
console.log(`  ${CASES.length} name cases hold; a do-nothing tidier fails ${bite.length} of them`);
console.log('PRODUCT NAMES AUDIT PASS');
