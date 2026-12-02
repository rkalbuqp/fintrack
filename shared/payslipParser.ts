import { MONTH_NAMES, makeMonthKey } from './format.ts';
import type { MonthKey, PayslipInput, PayslipItem } from './types.ts';

/**
 * Lê o texto de um demonstrativo de pagamento (colado de um PDF) e monta o
 * holerite. Funciona com o texto "com layout" (colunas lado a lado) e com o
 * texto corrido que os leitores de PDF geram ao copiar.
 *
 * Por privacidade, CPF, matrícula, CTPS e dados bancários são ignorados.
 */

export interface ParsedPayslip {
  draft: PayslipInput;
  warnings: string[];
  /** Valores lidos dos totais do documento, para conferência. */
  documentTotals: { earnings: number | null; deductions: number | null; net: number | null };
}

const MONEY = String.raw`\d{1,3}(?:\.\d{3})*,\d{2}`;
const MONEY_RE = new RegExp(`^${MONEY}$`);
const toNumber = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));

const DEDUCTION_HINTS = [
  'INSS', 'IRRF', 'IR ', 'COPARTICIPACAO', 'CO-PARTICIPACAO', 'ASSISTENCIA', 'ASSIST', 'DESC', 'PENSAO', 'FALTA',
  'ADIANTAMENTO', 'ADTO', 'CONTRIB', 'SINDICAL', 'EMPRESTIMO', 'CONSIGNADO', 'PLANO', 'SEGURO', 'VALE TRANSP', 'VT ',
  'ODONTO', 'MENSALIDADE', 'ATRASO', 'DSR S/ FALTA',
];
const TOTAL_WORDS = ['TOTAL', 'LIQUIDO', 'LÍQUIDO', 'BASE', 'SAL. CONTR', 'FGTS', 'SALÁRIO BASE', 'SALARIO BASE'];

const MONTHS_UPPER = MONTH_NAMES.map((m) => m.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));

function stripAccents(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function isDeduction(description: string): boolean {
  const d = ` ${stripAccents(description.toUpperCase())} `;
  return DEDUCTION_HINTS.some((h) => d.includes(h.endsWith(' ') ? h : h));
}

/** Converte "NOVEMBRO/2026" (ou "11/2026") em "2026-11". */
function parseCompetence(text: string): MonthKey | null {
  const plain = stripAccents(text.toUpperCase());
  const named = plain.match(new RegExp(`\\b(${MONTHS_UPPER.join('|')})\\s*/\\s*(\\d{4})\\b`));
  if (named) return makeMonthKey(Number(named[2]), MONTHS_UPPER.indexOf(named[1]));
  const numeric = plain.match(/REFER[EÊ]NCIA[^\d]{0,40}(\d{2})\/(\d{4})/);
  if (numeric) return makeMonthKey(Number(numeric[2]), Number(numeric[1]) - 1);
  return null;
}

/** Valor monetário que aparece logo depois de um rótulo (em até `window` tokens). */
function moneyAfter(tokens: string[], labelRe: RegExp, window = 12): number | null {
  for (let i = 0; i < tokens.length; i += 1) {
    if (!labelRe.test(tokens[i])) continue;
    for (let j = i + 1; j < Math.min(tokens.length, i + 1 + window); j += 1) {
      if (MONEY_RE.test(tokens[j])) return toNumber(tokens[j]);
    }
  }
  return null;
}

export function parsePayslipText(raw: string): ParsedPayslip {
  const warnings: string[] = [];
  const text = raw.replace(/\r/g, '').replace(/ /g, ' ');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  // Rótulos e valores podem estar na mesma linha (layout) ou em linhas separadas (texto corrido).
  const segments = text
    .split('\n')
    .flatMap((l) => l.split(/\s{2,}/))
    .map((t) => t.trim())
    .filter(Boolean);

  /* ---------- empresa, cargo, competência, pagamento ---------- */
  const employerLine =
    lines.find((l) => /\b(S\/A|S\.A\.?|LTDA|EIRELI|ME|EPP)\b/i.test(l) && !/CNPJ|LOTA/i.test(l) && l.length < 80) ?? '';
  const employer = employerLine.replace(/\s{2,}.*/, '').trim();
  if (!employer) warnings.push('Empresa não encontrada — preencha manualmente.');

  // Cargo: "8083 - DESENVOLVEDOR I". Prefere o que vem depois do rótulo "Cargo" e ignora endereço ("Nº 6700 - BAIRRO").
  const cargoLabel = text.search(/\bCargo\b/i);
  const roleCandidates = [...text.matchAll(/(N[º°o]\s*)?\b(\d{3,5}\s*-\s*[A-ZÀ-Ú][A-ZÀ-Ú .]*?[A-ZÀ-Ú])\s*$/gm)]
    .filter((m) => !m[1])
    .map((m) => ({ value: m[2], idx: m.index ?? 0 }));
  const roleHit = roleCandidates.find((c) => cargoLabel >= 0 && c.idx > cargoLabel) ?? roleCandidates[0];
  const role = roleHit ? roleHit.value.replace(/\s+/g, ' ').replace(/\s*-\s*/, '-').trim() : '';

  const competence = parseCompetence(text);
  if (!competence) warnings.push('Competência (referência) não encontrada.');

  // Data de pagamento: a 1ª data do texto que não é anterior à competência (a admissão costuma ser).
  const dates = [...text.matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g)].map((m) => ({ iso: `${m[3]}-${m[2]}-${m[1]}`, idx: m.index ?? 0 }));
  const explicit = text.match(/Pagamento\s+Dispon[ií]vel\s+em\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  let paymentDate = explicit ? `${explicit[3]}-${explicit[2]}-${explicit[1]}` : '';
  if (!paymentDate && competence) paymentDate = dates.find((d) => d.iso.slice(0, 7) >= competence)?.iso ?? '';
  if (!paymentDate) {
    paymentDate = competence ? `${competence}-28` : '';
    warnings.push('Data de pagamento não encontrada — confira.');
  }

  /* ---------- rubricas ---------- */
  const flat = text.replace(/\s+/g, ' ');
  const itemRe = new RegExp(
    String.raw`(?:^|\s)(\d{1,5})\s+([A-ZÀ-Ú][A-ZÀ-Ú0-9 .\/()%-]*?[A-ZÀ-Ú0-9.)%])\s+(?:(\d{1,3}(?:,\d{1,2})?)\s+)?(${MONEY})(?=\s|$)`,
    'g',
  );
  const items: PayslipItem[] = [];
  const seen = new Set<string>();
  for (const m of flat.matchAll(itemRe)) {
    const [, code, descRaw, qty, value] = m;
    const description = descRaw.replace(/\s+/g, ' ').trim();
    const upper = stripAccents(description.toUpperCase());
    if (TOTAL_WORDS.some((w) => upper.startsWith(stripAccents(w)))) continue;
    if (description.length < 3) continue;
    const key = `${code}|${description}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      code,
      description,
      type: isDeduction(description) ? 'deduction' : 'earning',
      amount: toNumber(value),
      quantity: qty ? toNumber(qty) : null,
    });
  }

  /* ---------- totais e bases ---------- */
  const totalEarnings = moneyAfter(segments, /^TOTAL DE PROVENTOS$/i, 3);
  const totalDeductions = moneyAfter(segments, /^TOTAL DE DESCONTOS$/i);
  const net = moneyAfter(segments, /^L[IÍ]QUIDO A RECEBER$/i);

  // Bases: valores que vêm depois do último rótulo ("Base Cálc. IRRF").
  let baseSalary: number | null = null;
  let fgtsBase = 0;
  let fgtsMonth = 0;
  let irrfBase = 0;
  const irrfIdx = segments.findIndex((t) => /^Base C[aá]lc\.?\s*IRRF$/i.test(t));
  if (irrfIdx >= 0) {
    const values: number[] = [];
    for (let j = irrfIdx + 1; j < segments.length && MONEY_RE.test(segments[j]); j += 1) values.push(toNumber(segments[j]));
    if (values.length >= 3) {
      [fgtsBase, fgtsMonth, irrfBase] = values.slice(-3);
      if (values.length >= 4) baseSalary = values[0];
    }
  }
  if (!irrfBase) warnings.push('Bases de FGTS/IRRF não encontradas — preencha se quiser.');

  // Salário: usa a rubrica de salário, ou reconstrói pelo total de proventos / líquido + descontos.
  const salaryItem = items.find((i) => i.type === 'earning' && /SAL[AÁ]RIO/i.test(i.description));
  const deductionsSum = items.filter((i) => i.type === 'deduction').reduce((a, i) => a + i.amount, 0);
  const reconstructed =
    totalEarnings ?? (net !== null && (totalDeductions ?? deductionsSum) ? Math.round((net + (totalDeductions ?? deductionsSum)) * 100) / 100 : null);
  if (!items.some((i) => i.type === 'earning') && reconstructed) {
    items.unshift({ code: '5', description: 'SALARIO', type: 'earning', amount: reconstructed, quantity: null });
  }
  baseSalary ??= salaryItem?.amount ?? reconstructed ?? 0;

  /* ---------- conferência ---------- */
  const earnings = items.filter((i) => i.type === 'earning').reduce((a, i) => a + i.amount, 0);
  const deductions = items.filter((i) => i.type === 'deduction').reduce((a, i) => a + i.amount, 0);
  const round = (n: number) => Math.round(n * 100) / 100;
  if (totalDeductions !== null && Math.abs(round(deductions) - totalDeductions) >= 0.01) {
    warnings.push(`Soma dos descontos lidos (${round(deductions).toFixed(2)}) difere do total do documento (${totalDeductions.toFixed(2)}).`);
  }
  if (net !== null && Math.abs(round(earnings - deductions) - net) >= 0.01) {
    warnings.push(`Líquido calculado (${round(earnings - deductions).toFixed(2)}) difere do documento (${net.toFixed(2)}).`);
  }
  if (items.length === 0) warnings.push('Nenhuma rubrica encontrada — confira se o texto foi colado inteiro.');

  return {
    draft: {
      owner: 'USER',
      employer: employer || 'Empresa',
      role,
      competence: competence ?? (paymentDate.slice(0, 7) as MonthKey),
      paymentDate,
      baseSalary: baseSalary ?? 0,
      fgtsBase,
      fgtsMonth,
      irrfBase,
      projectForward: true,
      notes: null,
      items,
    },
    warnings,
    documentTotals: { earnings: totalEarnings ?? reconstructed, deductions: totalDeductions, net },
  };
}
