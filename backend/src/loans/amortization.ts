import { Prisma } from '@prisma/client';

const D = Prisma.Decimal;
type Decimal = Prisma.Decimal;

export interface AmortizationLine {
  sequence: number;
  principalDue: Decimal;
  interestDue: Decimal;
  totalDue: Decimal;
  balanceAfter: Decimal;
}

export interface AmortizationResult {
  monthlyPayment: Decimal;
  totalInterest: Decimal;
  totalRepayment: Decimal;
  schedule: AmortizationLine[];
}

const round2 = (d: Decimal): Decimal => d.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/**
 * Génère un tableau d'amortissement à mensualités constantes (annuité).
 *
 * @param principal     capital emprunté
 * @param annualRatePct taux annuel en pourcentage (ex: 5 pour 5 %)
 * @param termMonths    durée en mois
 *
 * La dernière échéance absorbe l'arrondi pour garantir un solde final exactement nul.
 */
export function buildAmortizationSchedule(
  principal: number | string | Decimal,
  annualRatePct: number | string | Decimal,
  termMonths: number,
): AmortizationResult {
  const P = new D(principal);
  const annual = new D(annualRatePct);
  const n = termMonths;
  const monthlyRate = annual.div(100).div(12); // r

  let payment: Decimal;
  if (monthlyRate.isZero()) {
    payment = round2(P.div(n));
  } else {
    // P * r / (1 - (1+r)^-n)
    const onePlusR = monthlyRate.add(1);
    const factor = new D(1).sub(new D(1).div(onePlusR.pow(n)));
    payment = round2(P.mul(monthlyRate).div(factor));
  }

  const schedule: AmortizationLine[] = [];
  let balance = P;
  let totalInterest = new D(0);

  for (let seq = 1; seq <= n; seq++) {
    const interestDue = round2(balance.mul(monthlyRate));
    let principalDue = round2(payment.sub(interestDue));
    let totalDue = payment;

    if (seq === n) {
      // Dernière échéance : on solde exactement le capital restant.
      principalDue = balance;
      totalDue = round2(principalDue.add(interestDue));
    }

    balance = round2(balance.sub(principalDue));
    if (balance.isNegative()) balance = new D(0);

    totalInterest = totalInterest.add(interestDue);
    schedule.push({
      sequence: seq,
      principalDue,
      interestDue,
      totalDue,
      balanceAfter: balance,
    });
  }

  const totalRepayment = round2(P.add(totalInterest));
  return {
    monthlyPayment: payment,
    totalInterest: round2(totalInterest),
    totalRepayment,
    schedule,
  };
}
