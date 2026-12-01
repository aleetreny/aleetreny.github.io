// Linear Marshallian supply-and-demand market with a trade-intermediation wedge
// modelled after Frulogy (Axarquía, Málaga organic avocados direct to Europe in 48 h).
//
// Units:
//   Quantity Q ∈ [0, 100] tonnes / week
//   Price    P ∈ [0, 10]  €/kg
//
// Inverse demand: P_d(Q) = (BASE_AD + demandShift) - B_D * Q
// Inverse supply: P_s(Q) = (BASE_AS + supplyShift) + B_S * Q
// Intermediation wedge τ: consumer pays P_c = P_s(Q) + τ, farmer receives P_f = P_s(Q).

export type ChannelMode = 'middlemen' | 'frulogy';
export type ShockId = 'normal' | 'drought' | 'harvest' | 'boom';

export const BASE_AD = 9.0; // €/kg demand choke price
export const BASE_AS = 1.0; // €/kg farm reservation price
export const B_D = 0.08;    // €/kg per tonne
export const B_S = 0.08;    // €/kg per tonne
export const Q_MAX = 100;
export const P_MAX = 10;

export const WEDGE: Record<ChannelMode, number> = {
  middlemen: 2.4, // wholesalers + cold chain + retail markup (€/kg)
  frulogy: 0.4,   // direct 48 h farm-to-table parcel logistics (€/kg)
};

export const SHOCKS: Record<ShockId, { demandShift: number; supplyShift: number }> = {
  normal: { demandShift: 0, supplyShift: 0 },
  drought: { demandShift: 0, supplyShift: 1.8 },   // Axarquía drought raises marginal cost
  harvest: { demandShift: 0, supplyShift: -1.1 },  // bumper crop shifts supply down
  boom: { demandShift: 1.6, supplyShift: 0 },      // European guacamole surge shifts demand up
};

export type MarketState = {
  demandShift: number; // [-2.4, 2.4] €/kg
  supplyShift: number; // [-1.6, 2.6] €/kg
  mode: ChannelMode;
};

export type MarketEquilibrium = {
  ad: number;
  as: number;
  tau: number;
  /** Frictionless (τ = 0) quantity and price */
  qFree: number;
  pFree: number;
  /** Actual traded quantity (tonnes/week) */
  qStar: number;
  /** Consumer checkout price (€/kg) */
  pConsumer: number;
  /** Farm-gate price received by grower (€/kg) */
  pFarmer: number;
  /** Weekly economic surplus & deadweight loss (k€/week) */
  consumerSurplus: number;
  producerSurplus: number;
  middlemanRent: number;
  deadweightLoss: number;
  /** Share of checkout price going straight to the farmer (0..1) */
  farmerShare: number;
  /** Farmer surplus gain vs middlemen channel at identical curves (%) */
  farmerSurplusGainPct: number;
};

export function clampDemandShift(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-2.4, Math.min(2.4, v));
}

export function clampSupplyShift(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-1.6, Math.min(2.6, v));
}

export function demandPrice(ad: number, q: number): number {
  return ad - B_D * q;
}

export function supplyPrice(as: number, q: number): number {
  return as + B_S * q;
}

export function solveMarket(state: MarketState): MarketEquilibrium {
  const ad = BASE_AD + clampDemandShift(state.demandShift);
  const as = BASE_AS + clampSupplyShift(state.supplyShift);
  const tau = WEDGE[state.mode];

  const qFree = Math.max(0, Math.min(Q_MAX, (ad - as) / (B_D + B_S)));
  const pFree = Math.max(0, Math.min(P_MAX, demandPrice(ad, qFree)));

  const qStar = Math.max(0, Math.min(Q_MAX, (ad - as - tau) / (B_D + B_S)));
  const pConsumer = qStar > 0 ? demandPrice(ad, qStar) : Math.max(0, ad);
  const pFarmer = qStar > 0 ? supplyPrice(as, qStar) : Math.max(0, as);

  // Surplus in k€ (1 tonne = 1000 kg, so €/kg * tonnes = k€)
  const consumerSurplus = 0.5 * Math.max(0, ad - pConsumer) * qStar;
  const producerSurplus = 0.5 * Math.max(0, pFarmer - as) * qStar;
  const middlemanRent = Math.max(0, pConsumer - pFarmer) * qStar;
  const deadweightLoss = 0.5 * Math.max(0, qFree - qStar) * Math.max(0, pConsumer - pFarmer);

  const farmerShare = pConsumer > 1e-6 ? Math.max(0, Math.min(1, pFarmer / pConsumer)) : 0;

  // Compare producer surplus against the traditional middlemen benchmark
  const qMid = Math.max(0, Math.min(Q_MAX, (ad - as - WEDGE.middlemen) / (B_D + B_S)));
  const psMid = 0.5 * B_S * qMid * qMid;
  const farmerSurplusGainPct = psMid > 1e-6 ? ((producerSurplus - psMid) / psMid) * 100 : 0;

  return {
    ad,
    as,
    tau,
    qFree,
    pFree,
    qStar,
    pConsumer,
    pFarmer,
    consumerSurplus,
    producerSurplus,
    middlemanRent,
    deadweightLoss,
    farmerShare,
    farmerSurplusGainPct,
  };
}
