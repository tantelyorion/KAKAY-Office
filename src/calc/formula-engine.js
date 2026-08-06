/* formula-engine.js — Moteur de calcul de Ka Calc.
 * Analyse et évalue les formules (=SUM(A1:A10)*2, etc.), gère les références
 * de cellules/plages, détecte les références circulaires, et expose une
 * bibliothèque de fonctions extensible (les plugins pourront en enregistrer
 * de nouvelles via FormulaEngine.registerFunction).
 */
(function (global) {
  'use strict';

  const CELL_RE = /^\$?([A-Z]+)\$?(\d+)$/;

  function colIndex(letters) {
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  function colLetter(index) {
    let n = index, s = '';
    do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
    return s;
  }

  // ------------------------------- Tokenizer -------------------------------
  function tokenize(formula) {
    const tokens = [];
    let i = 0;
    const s = formula;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"') {
        let j = i + 1, str = '';
        while (j < s.length && s[j] !== '"') { str += s[j]; j++; }
        tokens.push({ type: 'string', value: str });
        i = j + 1;
        continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
        let j = i, num = '';
        while (j < s.length && /[0-9.]/.test(s[j])) { num += s[j]; j++; }
        tokens.push({ type: 'number', value: parseFloat(num) });
        i = j;
        continue;
      }
      if (/[A-Za-z$]/.test(c)) {
        let j = i, word = '';
        while (j < s.length && /[A-Za-z0-9_$]/.test(s[j])) { word += s[j]; j++; }
        // Référence de cellule ou plage ?
        if (CELL_RE.test(word.toUpperCase()) && s[j] !== '(') {
          if (s[j] === ':') {
            let k = j + 1, word2 = '';
            while (k < s.length && /[A-Za-z0-9$]/.test(s[k])) { word2 += s[k]; k++; }
            if (CELL_RE.test(word2.toUpperCase())) {
              tokens.push({ type: 'range', value: word.toUpperCase() + ':' + word2.toUpperCase() });
              i = k;
              continue;
            }
          }
          tokens.push({ type: 'cell', value: word.toUpperCase() });
          i = j;
          continue;
        }
        tokens.push({ type: 'name', value: word.toUpperCase() });
        i = j;
        continue;
      }
      if ('+-*/^&=,()'.includes(c)) {
        if (c === '<' || c === '>') { /* handled below */ }
        tokens.push({ type: 'op', value: c });
        i++;
        continue;
      }
      if (c === '<' || c === '>') {
        if (s[i + 1] === '=') { tokens.push({ type: 'op', value: c + '=' }); i += 2; }
        else { tokens.push({ type: 'op', value: c }); i++; }
        continue;
      }
      i++; // caractère inconnu ignoré
    }
    return tokens;
  }

  // ------------------------------- Parser (Pratt) -------------------------------
  const PRECEDENCE = { '=': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '<>': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

  function parse(tokens) {
    let pos = 0;
    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }

    function parseExpression(minPrec = 0) {
      let left = parseUnary();
      while (true) {
        const t = peek();
        if (!t || t.type !== 'op' || !(t.value in PRECEDENCE)) break;
        const prec = PRECEDENCE[t.value];
        if (prec < minPrec) break;
        next();
        const right = parseExpression(prec + 1);
        left = { type: 'binop', op: t.value, left, right };
      }
      return left;
    }
    function parseUnary() {
      const t = peek();
      if (t && t.type === 'op' && t.value === '-') { next(); return { type: 'neg', expr: parseUnary() }; }
      if (t && t.type === 'op' && t.value === '+') { next(); return parseUnary(); }
      return parsePrimary();
    }
    function parsePrimary() {
      const t = next();
      if (!t) return { type: 'number', value: 0 };
      if (t.type === 'number') return { type: 'number', value: t.value };
      if (t.type === 'string') return { type: 'string', value: t.value };
      if (t.type === 'cell') return { type: 'cell', value: t.value };
      if (t.type === 'range') return { type: 'range', value: t.value };
      if (t.type === 'name') {
        if (peek() && peek().type === 'op' && peek().value === '(') {
          next();
          const args = [];
          if (!(peek() && peek().type === 'op' && peek().value === ')')) {
            args.push(parseExpression());
            while (peek() && peek().type === 'op' && peek().value === ',') { next(); args.push(parseExpression()); }
          }
          if (peek() && peek().value === ')') next();
          return { type: 'call', name: t.value, args };
        }
        return { type: 'name', value: t.value };
      }
      if (t.type === 'op' && t.value === '(') {
        const e = parseExpression();
        if (peek() && peek().value === ')') next();
        return e;
      }
      return { type: 'number', value: 0 };
    }
    return parseExpression();
  }

  // ------------------------------- Bibliothèque de fonctions -------------------------------
  const FUNCTIONS = {};
  function registerFunction(name, fn) { FUNCTIONS[name.toUpperCase()] = fn; }

  const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(v); return isNaN(n) ? 0 : n; };
  const flat = (args) => args.flat(Infinity).filter((v) => v !== '' && v !== null && v !== undefined);

  registerFunction('SUM', (args) => flat(args).reduce((a, v) => a + num(v), 0));
  registerFunction('AVERAGE', (args) => { const a = flat(args).map(num); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; });
  registerFunction('MIN', (args) => { const a = flat(args).map(num); return a.length ? Math.min(...a) : 0; });
  registerFunction('MAX', (args) => { const a = flat(args).map(num); return a.length ? Math.max(...a) : 0; });
  registerFunction('COUNT', (args) => flat(args).filter((v) => typeof v === 'number' || (!isNaN(parseFloat(v)) && v !== '')).length);
  registerFunction('COUNTA', (args) => flat(args).length);
  registerFunction('COUNTIF', (args) => {
    const range = args[0]; const crit = args[1];
    return flat([range]).filter((v) => matchCriteria(v, crit)).length;
  });
  registerFunction('SUMIF', (args) => {
    const range = flat([args[0]]); const crit = args[1]; const sumRange = args[2] ? flat([args[2]]) : range;
    let total = 0;
    range.forEach((v, i) => { if (matchCriteria(v, crit)) total += num(sumRange[i]); });
    return total;
  });
  function matchCriteria(value, crit) {
    if (typeof crit === 'number') return num(value) === crit;
    const s = String(crit);
    const m = s.match(/^(<=|>=|<>|<|>|=)(.+)$/);
    if (m) {
      const op = m[1], target = num(m[2]);
      const v = num(value);
      switch (op) {
        case '<=': return v <= target; case '>=': return v >= target;
        case '<>': return v !== target; case '<': return v < target;
        case '>': return v > target; case '=': return v === target;
      }
    }
    return String(value).toLowerCase() === s.toLowerCase();
  }
  registerFunction('IF', (args) => (truthy(args[0]) ? args[1] : args[2] !== undefined ? args[2] : false));
  registerFunction('AND', (args) => flat(args).every(truthy));
  registerFunction('OR', (args) => flat(args).some(truthy));
  registerFunction('NOT', (args) => !truthy(args[0]));
  function truthy(v) { if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; return !!v && String(v).toUpperCase() !== 'FALSE'; }
  registerFunction('CONCATENATE', (args) => flat(args).join(''));
  registerFunction('CONCAT', (args) => flat(args).join(''));
  registerFunction('LEN', (args) => String(args[0] ?? '').length);
  registerFunction('UPPER', (args) => String(args[0] ?? '').toUpperCase());
  registerFunction('LOWER', (args) => String(args[0] ?? '').toLowerCase());
  registerFunction('TRIM', (args) => String(args[0] ?? '').trim());
  registerFunction('LEFT', (args) => String(args[0] ?? '').slice(0, args[1] ? num(args[1]) : 1));
  registerFunction('RIGHT', (args) => { const s = String(args[0] ?? ''); const n = args[1] ? num(args[1]) : 1; return s.slice(s.length - n); });
  registerFunction('MID', (args) => String(args[0] ?? '').slice(num(args[1]) - 1, num(args[1]) - 1 + num(args[2])));
  registerFunction('ROUND', (args) => { const f = Math.pow(10, num(args[1] ?? 0)); return Math.round(num(args[0]) * f) / f; });
  registerFunction('ROUNDUP', (args) => { const f = Math.pow(10, num(args[1] ?? 0)); return Math.ceil(num(args[0]) * f) / f; });
  registerFunction('ROUNDDOWN', (args) => { const f = Math.pow(10, num(args[1] ?? 0)); return Math.floor(num(args[0]) * f) / f; });
  registerFunction('ABS', (args) => Math.abs(num(args[0])));
  registerFunction('SQRT', (args) => Math.sqrt(num(args[0])));
  registerFunction('POWER', (args) => Math.pow(num(args[0]), num(args[1])));
  registerFunction('MOD', (args) => num(args[0]) % num(args[1]));
  registerFunction('INT', (args) => Math.floor(num(args[0])));
  registerFunction('PI', () => Math.PI);
  registerFunction('TODAY', () => new Date().toISOString().slice(0, 10));
  registerFunction('NOW', () => new Date().toISOString());
  registerFunction('IFERROR', (args) => (args[0] instanceof Error ? args[1] : args[0]));
  registerFunction('ISBLANK', (args) => args[0] === '' || args[0] === undefined || args[0] === null);
  registerFunction('ISNUMBER', (args) => typeof args[0] === 'number');
  registerFunction('VLOOKUP', (args, ctx) => {
    const [needle, tableRange, colOffset] = args;
    const rangeVal = ctx.rawRange(ctx.lastRangeRef);
    if (!rangeVal) return new Error('#N/A');
    for (const row of rangeVal) {
      if (String(row[0]).toLowerCase() === String(needle).toLowerCase()) {
        return row[num(colOffset) - 1];
      }
    }
    return new Error('#N/A');
  });

  // ------------------------------- Évaluateur -------------------------------
  class EvalContext {
    constructor(getCellValue, getRangeValues) {
      this.getCellValue = getCellValue;
      this.getRangeValues = getRangeValues;
      this.lastRangeRef = null;
    }
    rawRange(ref) { return ref ? this.getRangeValues(ref, true) : null; }
  }

  function evaluateAst(node, ctx) {
    switch (node.type) {
      case 'number': return node.value;
      case 'string': return node.value;
      case 'neg': return -num(evaluateAst(node.expr, ctx));
      case 'cell': return ctx.getCellValue(node.value);
      case 'range': ctx.lastRangeRef = node.value; return ctx.getRangeValues(node.value);
      case 'name': {
        if (node.value === 'TRUE') return true;
        if (node.value === 'FALSE') return false;
        return ctx.getCellValue(node.value);
      }
      case 'call': {
        const fn = FUNCTIONS[node.name];
        const args = node.args.map((a) => evaluateAst(a, ctx));
        if (!fn) return new Error('#NOM?');
        try { return fn(args, ctx); } catch { return new Error('#VALEUR!'); }
      }
      case 'binop': {
        const l = evaluateAst(node.left, ctx);
        const r = evaluateAst(node.right, ctx);
        if (l instanceof Error) return l;
        if (r instanceof Error) return r;
        switch (node.op) {
          case '+': return num(l) + num(r);
          case '-': return num(l) - num(r);
          case '*': return num(l) * num(r);
          case '/': return num(r) === 0 ? new Error('#DIV/0!') : num(l) / num(r);
          case '^': return Math.pow(num(l), num(r));
          case '&': return String(l ?? '') + String(r ?? '');
          case '=': return l === r || num(l) === num(r) && String(l) === String(r) ? l == r : l === r;
          case '<': return num(l) < num(r);
          case '>': return num(l) > num(r);
          case '<=': return num(l) <= num(r);
          case '>=': return num(l) >= num(r);
          case '<>': return l !== r;
        }
        return 0;
      }
      default: return 0;
    }
  }

  function evaluate(formula, ctx) {
    try {
      const tokens = tokenize(formula.slice(1));
      const ast = parse(tokens);
      return evaluateAst(ast, ctx);
    } catch (e) {
      return new Error('#ERREUR!');
    }
  }

  global.FormulaEngine = {
    evaluate,
    tokenize,
    parse,
    registerFunction,
    colIndex,
    colLetter,
    CELL_RE,
    EvalContext,
    functionNames: () => Object.keys(FUNCTIONS).sort()
  };
})(window);
