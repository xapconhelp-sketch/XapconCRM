import type { EstimateTrade } from "../types";

export const estimateTradeLabels: Record<EstimateTrade, string> = {
  framing: "Framing",
  roofing: "Roofing",
  siding: "Siding",
  soffit: "Soffit",
  fascia: "Fascia",
  gutters: "Gutters",
  kitchen: "Restauración Cocina",
  bathroom: "Restauración Baño",
  fencing: "Fencing",
  deck: "Deck",
};

export const estimateTrades = Object.keys(estimateTradeLabels) as EstimateTrade[];
