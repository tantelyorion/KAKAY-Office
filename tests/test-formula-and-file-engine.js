// Test rapide, exécuté avec Node (hors Electron), du Formula Engine et du File Engine.
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const sandbox = { window: {}, localStorage: { getItem: () => null, setItem: () => {} } };
sandbox.window.window = sandbox.window;
sandbox.JSZip = require('jszip');
vm.createContext(sandbox);

function load(file) {
  const code = fs.readFileSync(path.join(__dirname, '..', file), 'utf-8');
  vm.runInContext(code, sandbox, { filename: file });
}
load('src/core/core-engine.js');
load('src/calc/formula-engine.js');

const { FormulaEngine, KakayCore } = sandbox.window;
const { FileEngine } = KakayCore;
const SandboxError = vm.runInContext('Error', sandbox); // Error du même realm que le code sandboxé

let pass = 0, fail = 0;
function assertEqual(actual, expected, label) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log((ok ? 'OK  ' : 'FAIL') + '  ' + label + '  =>  got ' + JSON.stringify(actual) + (ok ? '' : ' expected ' + JSON.stringify(expected)));
  if (ok) pass++; else fail++;
}

// ---- Formula engine : cellules simulées ----
const cells = { A1: '10', A2: '20', A3: '=A1+A2', A4: '=SUM(A1:A2)*2', A5: '=IF(A1>5,"grand","petit")', A6: '=CONCATENATE("x=",A1)', A7: '=ROUND(A1/3,2)' };
function ctxFor() {
  return new FormulaEngine.EvalContext(
    (ref) => {
      const raw = cells[ref];
      if (raw === undefined) return '';
      if (raw.startsWith('=')) return FormulaEngine.evaluate(raw, ctxFor());
      return /^-?\d+(\.\d+)?$/.test(raw) ? parseFloat(raw) : raw;
    },
    (rangeRef) => {
      const [a, b] = rangeRef.split(':');
      const ca = a.match(/[A-Z]+/)[0], ra = parseInt(a.match(/\d+/)[0]);
      const cb = b.match(/[A-Z]+/)[0], rb = parseInt(b.match(/\d+/)[0]);
      const rows = [];
      for (let r = ra; r <= rb; r++) {
        const row = [];
        const raw = cells[ca + r];
        row.push(raw === undefined ? '' : (raw.startsWith('=') ? FormulaEngine.evaluate(raw, ctxFor()) : parseFloat(raw)));
        rows.push(row);
      }
      return rows;
    }
  );
}
assertEqual(FormulaEngine.evaluate(cells.A3, ctxFor()), 30, 'A1+A2');
assertEqual(FormulaEngine.evaluate(cells.A4, ctxFor()), 60, 'SUM(A1:A2)*2');
assertEqual(FormulaEngine.evaluate(cells.A5, ctxFor()), 'grand', 'IF() texte');
assertEqual(FormulaEngine.evaluate(cells.A6, ctxFor()), 'x=10', 'CONCATENATE');
assertEqual(FormulaEngine.evaluate(cells.A7, ctxFor()), 3.33, 'ROUND(10/3,2)');
assertEqual(FormulaEngine.evaluate('=5*(2+3)', ctxFor()), 25, 'priorité des parenthèses');
assertEqual(FormulaEngine.evaluate('=2^3+1', ctxFor()), 9, 'puissance');
assertEqual(FormulaEngine.evaluate('=AVERAGE(1,2,3,4)', ctxFor()), 2.5, 'AVERAGE littéraux');
assertEqual(FormulaEngine.evaluate('=UPPER("bonjour")', ctxFor()), 'BONJOUR', 'UPPER');

// Détection de cycle simple : A -> A
// Note : on utilise sandbox.Error (et non l'Error du realm Node hôte) afin que
// 'instanceof Error' fonctionne correctement à l'intérieur du code sandboxé.
const cyclicCells = { X1: '=X1+1' };
function cyclicCtx(visiting) {
  return new FormulaEngine.EvalContext(
    (ref) => {
      if (visiting.has(ref)) return new SandboxError('#CIRC!');
      visiting.add(ref);
      const r = FormulaEngine.evaluate(cyclicCells[ref], cyclicCtx(visiting));
      visiting.delete(ref);
      return r;
    },
    () => []
  );
}
const cyc = FormulaEngine.evaluate(cyclicCells.X1, cyclicCtx(new Set(['X1'])));
assertEqual(String(cyc && cyc.message).includes('CIRC'), true, 'détection de référence circulaire');

// ---- File engine : round-trip .kdoc ----
(async () => {
  const kdocBytes = await FileEngine.buildKDoc({
    content: { html: '<p>Bonjour <b>KAKAY</b></p>' },
    metadata: { titre: 'Essai', auteur: 'Test', societe: '', description: '', motsCles: [], version: 1, dateCreation: 'x', derniereModification: 'x' }
  });
  const back = await FileEngine.readKDoc(kdocBytes);
  assertEqual(back.content.html, '<p>Bonjour <b>KAKAY</b></p>', 'round-trip .kdoc : contenu');
  assertEqual(back.metadata.titre, 'Essai', 'round-trip .kdoc : métadonnées');

  const kcalcBytes = await FileEngine.buildKCalc({
    workbook: { feuilles: ['Feuille1'] },
    sheets: [{ nom: 'Feuille1', cellules: { A1: { raw: '42' } } }],
    metadata: { titre: 'Classeur test', auteur: '', societe: '', description: '', motsCles: [], version: 1, dateCreation: 'x', derniereModification: 'x' }
  });
  const backCalc = await FileEngine.readKCalc(kcalcBytes);
  assertEqual(backCalc.sheets[0].cellules.A1.raw, '42', 'round-trip .kcalc : cellule');
  assertEqual(backCalc.metadata.titre, 'Classeur test', 'round-trip .kcalc : métadonnées');

  // CSV
  const rows = FileEngine.parseCSV('a,b,"c,d"\n1,2,3');
  assertEqual(rows, [['a', 'b', 'c,d'], ['1', '2', '3']], 'parseCSV avec champ entre guillemets');

  console.log(`\n${pass} test(s) réussi(s), ${fail} échec(s).`);
  process.exit(fail ? 1 : 0);
})();
